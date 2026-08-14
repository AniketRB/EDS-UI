import { prisma } from '@/config/app.config.js';
import config from '@/config/app.config.js';
import redis from '@/config/cache.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class RBACService {
  static async getUsers(user, isSuperAdmin) {
    try {
      const users = await prisma.userrolesinfo.findMany({
        where: {
          ...(!isSuperAdmin
            ? {
                ...(user.courseId !== 0 && { course_id: user.courseId }),
                ...(user.branchId !== 0 && { branch_id: user.branchId }),
              }
            : {}),
        },
        select: {
          user_role_id: true,
          user_full_name: true,
          user_name: true,
          user_type_id: true,
          _count: {
            select: { userpermissionoverrideinfo: true },
          },
        },
        orderBy: {
          user_role_id: 'asc',
        },
      });

      return users;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------------
  // Core: compute effective permissions for a system user
  // Algorithm:
  //   effective = (role_perms ∪ user_grants) − user_revokes
  // ------------------------------------------------------------------

  static async computeEffectivePermissions(userRoleId, userTypeId) {
    const cacheKey = CACHE_KEYS.RBAC.EFFECTIVE_PERMISSIONS(userRoleId);

    const cached = await RedisService.get(cacheKey);
    if (cached) return cached;

    // Fetch role-level permissions (slugs only; skip nulls)
    const rolePerms = await prisma.rolepermissioninfo.findMany({
      where: { user_type_id: userTypeId },
      select: { permissionsinfo: { select: { permission_slug: true } } },
    });

    // Fetch per-user overrides
    const overrides = await prisma.userpermissionoverrideinfo.findMany({
      where: { user_role_id: userRoleId },
      select: {
        is_granted: true,
        permissionsinfo: { select: { permission_slug: true } },
      },
    });

    const effective = new Set(
      rolePerms.map((r) => r.permissionsinfo.permission_slug).filter(Boolean),
    );

    for (const override of overrides) {
      const slug = override.permissionsinfo.permission_slug;
      if (!slug) continue;
      if (override.is_granted) {
        effective.add(slug);
      } else {
        effective.delete(slug);
      }
    }

    const result = [...effective];
    await RedisService.set(cacheKey, result, config.REDIS.TTL.HOUR_1);
    return result;
  }

  // ------------------------------------------------------------------
  // Cache invalidation helpers
  // ------------------------------------------------------------------

  static async invalidateUserCache(userRoleId) {
    await RedisService.del(CACHE_KEYS.RBAC.EFFECTIVE_PERMISSIONS(userRoleId));
  }

  // Recompute and persist effective permissions for all users of a given role.
  //
  // Reads in 3 queries (users+current perms, role perms, all overrides batched),
  // groups users by their new effective set, skips users whose set didn't change,
  // and issues one updateMany per distinct group — typically 1 group for the
  // "no overrides" majority. Per-user effective-perms cache is invalidated in a
  // single pipelined DEL; next caller warms it via computeEffectivePermissions.
  static async _syncRoleUsers(userTypeId) {
    const [users, rolePerms] = await Promise.all([
      prisma.userrolesinfo.findMany({
        where: { user_type_id: userTypeId },
        select: { user_role_id: true, permissions: true },
      }),
      prisma.rolepermissioninfo.findMany({
        where: { user_type_id: userTypeId },
        select: { permissionsinfo: { select: { permission_slug: true } } },
      }),
    ]);

    if (users.length === 0) return;

    const roleSlugs = rolePerms.map((r) => r.permissionsinfo?.permission_slug).filter(Boolean);

    const userIds = users.map((u) => u.user_role_id);

    const overrides = await prisma.userpermissionoverrideinfo.findMany({
      where: { user_role_id: { in: userIds } },
      select: {
        user_role_id: true,
        is_granted: true,
        permissionsinfo: { select: { permission_slug: true } },
      },
    });

    const overridesByUser = new Map();
    for (const o of overrides) {
      const list = overridesByUser.get(o.user_role_id);
      if (list) list.push(o);
      else overridesByUser.set(o.user_role_id, [o]);
    }

    // Group users by their new effective permission-set; skip unchanged users.
    const groups = new Map(); // key: JSON of sorted slugs → { permissions, userIds }

    for (const user of users) {
      const effective = new Set(roleSlugs);
      for (const ov of overridesByUser.get(user.user_role_id) || []) {
        const slug = ov.permissionsinfo?.permission_slug;
        if (!slug) continue;
        if (ov.is_granted) effective.add(slug);
        else effective.delete(slug);
      }

      const newPerms = [...effective].sort();
      const oldPerms = Array.isArray(user.permissions) ? [...user.permissions].sort() : [];

      const unchanged =
        newPerms.length === oldPerms.length && newPerms.every((p, i) => p === oldPerms[i]);
      if (unchanged) continue;

      const key = JSON.stringify(newPerms);
      const group = groups.get(key);
      if (group) group.userIds.push(user.user_role_id);
      else groups.set(key, { permissions: newPerms, userIds: [user.user_role_id] });
    }

    if (groups.size > 0) {
      await Promise.all(
        Array.from(groups.values()).map(({ permissions, userIds: ids }) =>
          prisma.userrolesinfo.updateMany({
            where: { user_role_id: { in: ids } },
            data: { permissions },
          }),
        ),
      );
    }

    // Single pipelined DEL for all per-user effective-perms cache keys.
    const cacheKeys = userIds.map((id) => CACHE_KEYS.RBAC.EFFECTIVE_PERMISSIONS(id));
    if (cacheKeys.length) await redis.del(...cacheKeys);
  }

  // ------------------------------------------------------------------
  // Role-level permission management
  // ------------------------------------------------------------------

  static async getRolePermissions(userTypeId) {
    return prisma.rolepermissioninfo.findMany({
      where: { user_type_id: userTypeId },
      include: { permissionsinfo: true },
    });
  }

  static async getRolePermissionsByUserTypes() {
    return prisma.usertypeinfo.findMany({
      include: {
        rolepermissioninfo: {
          include: { permissionsinfo: true },
        },
      },
    });
  }

  static async bulkRolePermission(userTypeId, permissionIds, action) {
    try {
      if (action === 'grant') {
        await prisma.rolepermissioninfo.createMany({
          data: permissionIds.map((pid) => ({ user_type_id: userTypeId, permission_id: pid })),
          skipDuplicates: true,
        });
      } else {
        await prisma.rolepermissioninfo.deleteMany({
          where: { user_type_id: userTypeId, permission_id: { in: permissionIds } },
        });
      }
      await RBACService._syncRoleUsers(userTypeId);
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  static async grantRolePermission(userTypeId, permissionId) {
    try {
      const result = await prisma.rolepermissioninfo.upsert({
        where: {
          user_type_id_permission_id: { user_type_id: userTypeId, permission_id: permissionId },
        },
        create: { user_type_id: userTypeId, permission_id: permissionId },
        update: {},
      });
      await RBACService._syncRoleUsers(userTypeId);
      return result;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  static async revokeRolePermission(userTypeId, permissionId) {
    try {
      const result = await prisma.rolepermissioninfo.delete({
        where: {
          user_type_id_permission_id: { user_type_id: userTypeId, permission_id: permissionId },
        },
      });
      await RBACService._syncRoleUsers(userTypeId);
      return result;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------------
  // Per-user override management
  // ------------------------------------------------------------------

  static async getUserOverrides(userRoleId) {
    return prisma.userpermissionoverrideinfo.findMany({
      where: { user_role_id: userRoleId },
      include: { permissionsinfo: true },
    });
  }

  /**
   * Set (upsert) a per-user override.
   * @param {number} userRoleId
   * @param {number} permissionId
   * @param {boolean} isGranted - true = explicit grant, false = explicit revoke
   */
  static async setUserOverride(userRoleId, permissionId, isGranted) {
    try {
      const user = await prisma.userrolesinfo.findUnique({
        where: { user_role_id: userRoleId },
        select: { user_type_id: true },
      });
      const result = await prisma.userpermissionoverrideinfo.upsert({
        where: {
          user_role_id_permission_id: { user_role_id: userRoleId, permission_id: permissionId },
        },
        create: { user_role_id: userRoleId, permission_id: permissionId, is_granted: isGranted },
        update: { is_granted: isGranted },
      });
      await RBACService.invalidateUserCache(userRoleId);
      await RBACService.syncPermissionsToUser(userRoleId, user.user_type_id);
      return result;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  static async removeUserOverride(userRoleId, permissionId) {
    try {
      const user = await prisma.userrolesinfo.findUnique({
        where: { user_role_id: userRoleId },
        select: { user_type_id: true },
      });
      const result = await prisma.userpermissionoverrideinfo.delete({
        where: {
          user_role_id_permission_id: { user_role_id: userRoleId, permission_id: permissionId },
        },
      });
      await RBACService.invalidateUserCache(userRoleId);
      await RBACService.syncPermissionsToUser(userRoleId, user.user_type_id);
      return result;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------------
  // Sync helper: persist computed permissions back to userrolesinfo
  // (keeps the denormalized field in sync for JWT payload use)
  // ------------------------------------------------------------------
  static async syncPermissionsToUser(userRoleId, userTypeId) {
    const permissions = await RBACService.computeEffectivePermissions(userRoleId, userTypeId);
    await prisma.userrolesinfo.update({
      where: { user_role_id: userRoleId },
      data: { permissions },
    });
    return permissions;
  }
}
