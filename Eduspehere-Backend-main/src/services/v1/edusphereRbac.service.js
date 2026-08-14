import { prisma } from '@/config/app.config.js';
import { buildEffectivePermissions } from '@/domain/identity/effectivePermissions.js';
import {
  assertNoSelfAccessMutation,
  assertPermissionsCanBeGranted,
  assertPermissionsCompatibleWithUserKind,
  assertRoleCanBeAssigned,
  assertTenantRoleMutationAllowed,
  assertTenantTargetAllowed,
  createCustomRoleSlug,
  isTenantRbacAccess,
  normalizeCustomRoleName,
} from '@/domain/identity/rbacPolicy.js';
import { authorizeSchoolAccess } from '@/domain/tenant/schoolAccess.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const permissionSelect = {
  id: true,
  schoolId: true,
  slug: true,
  name: true,
  module: true,
  description: true,
};

const roleDetailSelect = {
  id: true,
  schoolId: true,
  slug: true,
  name: true,
  description: true,
  isSystem: true,
  createdAt: true,
  updatedAt: true,
  permissions: {
    select: {
      permission: { select: permissionSelect },
    },
  },
};

const canonicalActorSelect = {
  id: true,
  schoolId: true,
  kind: true,
  roles: {
    include: {
      role: {
        include: {
          permissions: { include: { permission: true } },
        },
      },
    },
  },
  permissionOverrides: { include: { permission: true } },
};

const toSafePermission = ({ schoolId: _schoolId, ...permission }) => permission;

const toSafeRole = ({ schoolId: _schoolId, permissions, ...role }) => ({
  ...role,
  permissions: permissions
    .map(({ permission }) => toSafePermission(permission))
    .sort((left, right) =>
      `${left.module}:${left.slug}`.localeCompare(`${right.module}:${right.slug}`),
    ),
});

const sourceForAccess = (tenantAccess) =>
  tenantAccess ? 'school-tenant-rbac' : 'system-admin-school-rbac';

const isConstraintError = (error) =>
  ['P2002', 'P2004'].includes(error?.code) ||
  /constraint|duplicate|overlap/i.test(String(error?.message ?? ''));

const translateConstraintError = (error, message) => {
  if (isConstraintError(error)) throw new CustomError(message, 409);
  throw error;
};

const lockMutation = (tx, key) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;

const assertSchoolCanBeManaged = async (schoolId, mutation) => {
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { id: true, status: true },
  });
  if (!school) throw new CustomError('School not found', 404);
  if (mutation && school.status === 'ARCHIVED') {
    throw new CustomError('Archived schools cannot be changed', 409);
  }
};

const resolveRbacAccess = async ({ schoolId, actor, accessMode, permission, mutation = false }) => {
  const access = authorizeSchoolAccess({
    actor,
    requestedSchoolId: schoolId,
    mode: accessMode,
  });
  await assertSchoolCanBeManaged(access.schoolId, mutation);
  const tenantAccess = isTenantRbacAccess(accessMode);
  if (!tenantAccess) {
    const canonicalActor = await prisma.user.findFirst({
      where: { id: access.actorUserId, schoolId: null, kind: 'SYSTEM_ADMIN' },
      select: canonicalActorSelect,
    });
    if (!canonicalActor) throw new CustomError('SystemAdmin access is required', 403);
    const platformPermissions = buildEffectivePermissions(canonicalActor);
    if (!platformPermissions.includes('school:manage')) {
      throw new CustomError('SystemAdmin school management authority is required', 403);
    }
    // `school:manage` is the canonical platform umbrella for administering the
    // selected school's own permission catalogue; cross-school IDs are still rejected.
    const grantablePermissions = mutation
      ? await prisma.permission.findMany({
          where: { schoolId: access.schoolId },
          select: { slug: true },
        })
      : [];
    return {
      ...access,
      tenantAccess: false,
      canonicalActor,
      effectivePermissionSlugs: new Set(
        grantablePermissions.map((grantablePermission) => grantablePermission.slug),
      ),
      auditSource: sourceForAccess(false),
    };
  }

  const canonicalActor = await prisma.user.findFirst({
    where: { id: access.actorUserId, schoolId: access.schoolId },
    select: canonicalActorSelect,
  });
  if (!canonicalActor) throw new CustomError('School tenant context is unavailable', 403);
  const effectivePermissions = buildEffectivePermissions(canonicalActor);
  if (!effectivePermissions.includes(permission)) {
    throw new CustomError('You do not have permission to manage school access', 403);
  }
  return {
    ...access,
    tenantAccess: true,
    canonicalActor,
    effectivePermissionSlugs: new Set(effectivePermissions),
    auditSource: sourceForAccess(true),
  };
};

const getSameSchoolPermissions = async (client, schoolId, permissionIds) => {
  if (permissionIds.length === 0) return [];
  const permissions = await client.permission.findMany({
    where: { schoolId, id: { in: permissionIds } },
    select: permissionSelect,
  });
  if (permissions.length !== permissionIds.length) {
    throw new CustomError('Every permission must belong to the selected school', 400);
  }
  return permissions;
};

const getSameSchoolPermission = async (client, schoolId, permissionId) => {
  const permission = await client.permission.findFirst({
    where: { id: permissionId, schoolId },
    select: permissionSelect,
  });
  if (!permission) throw new CustomError('Permission not found in the selected school', 404);
  return permission;
};

const getSameSchoolRole = async (client, schoolId, roleId) => {
  const role = await client.role.findFirst({
    where: { id: roleId, schoolId },
    select: roleDetailSelect,
  });
  if (!role) throw new CustomError('Role not found in the selected school', 404);
  return role;
};

const getSameSchoolUser = async (client, schoolId, userId) => {
  const user = await client.user.findFirst({
    where: { id: userId, schoolId },
    select: { id: true, schoolId: true, fullName: true, email: true, kind: true, status: true },
  });
  if (!user) throw new CustomError('User not found in the selected school', 404);
  return user;
};

const assertActorGrantSet = (access, permissions) =>
  assertPermissionsCanBeGranted(permissions, access.effectivePermissionSlugs);

const safeAssignment = (assignment) => ({
  id: assignment.id,
  userId: assignment.userId,
  role: {
    id: assignment.role.id,
    slug: assignment.role.slug,
    name: assignment.role.name,
    isSystem: assignment.role.isSystem,
  },
  startsAt: assignment.startsAt,
  endsAt: assignment.endsAt,
});

const safeOverride = (override) => ({
  id: override.id,
  userId: override.userId,
  permission: toSafePermission(override.permission),
  allowed: override.allowed,
  reason: override.reason,
  createdAt: override.createdAt,
});

export class RbacService {
  static async listRoles({ schoolId, actor, accessMode, query }) {
    const access = await resolveRbacAccess({
      schoolId,
      actor,
      accessMode,
      permission: 'roles:read',
    });
    const where = {
      schoolId: access.schoolId,
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [roles, total] = await prisma.$transaction([
      prisma.role.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }, { id: 'asc' }],
        select: roleDetailSelect,
      }),
      prisma.role.count({ where }),
    ]);
    return {
      items: roles.map(toSafeRole),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
        hasNext: skip + roles.length < total,
        hasPrevious: query.page > 1,
      },
    };
  }

  static async getRole({ schoolId, roleId, actor, accessMode }) {
    const access = await resolveRbacAccess({
      schoolId,
      actor,
      accessMode,
      permission: 'roles:read',
    });
    return toSafeRole(await getSameSchoolRole(prisma, access.schoolId, roleId));
  }

  static async listPermissions({ schoolId, actor, accessMode, query }) {
    const access = await resolveRbacAccess({
      schoolId,
      actor,
      accessMode,
      permission: 'roles:read',
    });
    const where = {
      schoolId: access.schoolId,
      ...(query.module ? { module: query.module } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [permissions, total] = await prisma.$transaction([
      prisma.permission.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ module: 'asc' }, { slug: 'asc' }, { id: 'asc' }],
        select: permissionSelect,
      }),
      prisma.permission.count({ where }),
    ]);
    return {
      items: permissions.map(toSafePermission),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
        hasNext: skip + permissions.length < total,
        hasPrevious: query.page > 1,
      },
    };
  }

  static async getPermission({ schoolId, permissionId, actor, accessMode }) {
    const access = await resolveRbacAccess({
      schoolId,
      actor,
      accessMode,
      permission: 'roles:read',
    });
    return toSafePermission(await getSameSchoolPermission(prisma, access.schoolId, permissionId));
  }

  static async getUserAccess({ schoolId, userId, actor, accessMode }) {
    const access = await resolveRbacAccess({
      schoolId,
      actor,
      accessMode,
      permission: 'roles:read',
    });
    const user = await prisma.user.findFirst({
      where: { id: userId, schoolId: access.schoolId },
      select: {
        id: true,
        schoolId: true,
        fullName: true,
        email: true,
        kind: true,
        status: true,
        roles: {
          include: {
            role: {
              include: {
                permissions: { include: { permission: true } },
              },
            },
          },
        },
        permissionOverrides: {
          include: { permission: { select: permissionSelect } },
        },
      },
    });
    if (!user) throw new CustomError('User not found in the selected school', 404);
    return {
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        kind: user.kind,
        status: user.status,
      },
      roleAssignments: user.roles
        .map((assignment) =>
          safeAssignment({
            ...assignment,
            role: assignment.role,
          }),
        )
        .sort((left, right) => new Date(right.startsAt) - new Date(left.startsAt)),
      permissionOverrides: user.permissionOverrides
        .map(safeOverride)
        .sort((left, right) => left.permission.slug.localeCompare(right.permission.slug)),
      effectivePermissions: buildEffectivePermissions(user),
    };
  }

  static async createCustomRole({ schoolId, role: input, actor, accessMode }) {
    const access = await resolveRbacAccess({
      schoolId,
      actor,
      accessMode,
      permission: 'roles:manage',
      mutation: true,
    });
    const name = normalizeCustomRoleName(input.name);
    const slug = createCustomRoleSlug(name);

    try {
      const created = await prisma.$transaction(async (tx) => {
        const permissions = await getSameSchoolPermissions(
          tx,
          access.schoolId,
          input.permissionIds,
        );
        assertActorGrantSet(access, permissions);
        const role = await tx.role.create({
          data: {
            schoolId: access.schoolId,
            slug,
            name,
            description: input.description ?? null,
            isSystem: false,
            permissions: {
              create: permissions.map((permission) => ({ permissionId: permission.id })),
            },
          },
          select: roleDetailSelect,
        });
        await tx.auditLog.create({
          data: {
            schoolId: access.schoolId,
            actorUserId: access.actorUserId,
            action: 'CREATE',
            entityType: 'Role',
            entityId: role.id,
            after: {
              id: role.id,
              slug: role.slug,
              name: role.name,
              isSystem: false,
              permissionSlugs: permissions.map((permission) => permission.slug).sort(),
            },
            metadata: { source: access.auditSource },
          },
        });
        return role;
      });
      return toSafeRole(created);
    } catch (error) {
      return translateConstraintError(error, 'A role with this name already exists in the school');
    }
  }

  static async replaceRolePermissions({ schoolId, roleId, permissionIds, actor, accessMode }) {
    const access = await resolveRbacAccess({
      schoolId,
      actor,
      accessMode,
      permission: 'roles:manage',
      mutation: true,
    });

    return prisma.$transaction(async (tx) => {
      await lockMutation(tx, `rbac-role:${roleId}`);
      const role = await getSameSchoolRole(tx, access.schoolId, roleId);
      if (access.tenantAccess) {
        assertTenantRoleMutationAllowed(access.canonicalActor.kind, role);
      }
      const permissions = await getSameSchoolPermissions(tx, access.schoolId, permissionIds);
      assertActorGrantSet(access, permissions);
      const assignedKinds = await tx.userRole.findMany({
        where: {
          roleId,
          OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
        },
        distinct: ['userId'],
        select: { user: { select: { kind: true } } },
      });
      assignedKinds.forEach(({ user }) =>
        assertPermissionsCompatibleWithUserKind(permissions, user.kind),
      );
      const beforePermissionSlugs = role.permissions
        .map(({ permission }) => permission.slug)
        .sort();
      const afterPermissionSlugs = permissions.map((permission) => permission.slug).sort();
      if (JSON.stringify(beforePermissionSlugs) === JSON.stringify(afterPermissionSlugs)) {
        return toSafeRole(role);
      }

      if (permissionIds.length === 0) {
        await tx.rolePermission.deleteMany({ where: { roleId } });
      } else {
        await tx.rolePermission.deleteMany({
          where: { roleId, permissionId: { notIn: permissionIds } },
        });
      }
      const existingPermissionIds = new Set(
        role.permissions.map(({ permission }) => permission.id),
      );
      const added = permissionIds
        .filter((permissionId) => !existingPermissionIds.has(permissionId))
        .map((permissionId) => ({ roleId, permissionId }));
      if (added.length > 0)
        await tx.rolePermission.createMany({ data: added, skipDuplicates: true });
      await tx.role.update({ where: { id: roleId }, data: { updatedAt: new Date() } });
      await tx.auditLog.create({
        data: {
          schoolId: access.schoolId,
          actorUserId: access.actorUserId,
          action: 'UPDATE',
          entityType: 'RolePermissionSet',
          entityId: roleId,
          before: { roleSlug: role.slug, permissionSlugs: beforePermissionSlugs },
          after: { roleSlug: role.slug, permissionSlugs: afterPermissionSlugs },
          metadata: { source: access.auditSource },
        },
      });
      return toSafeRole(await getSameSchoolRole(tx, access.schoolId, roleId));
    });
  }

  static async assignUserRole({ schoolId, userId, assignment: input, actor, accessMode }) {
    const access = await resolveRbacAccess({
      schoolId,
      actor,
      accessMode,
      permission: 'roles:manage',
      mutation: true,
    });
    const startsAt = input.startsAt ? new Date(input.startsAt) : new Date();
    const endsAt = input.endsAt ? new Date(input.endsAt) : null;
    if (endsAt && endsAt <= startsAt) {
      throw new CustomError('endsAt must be after startsAt', 400);
    }

    try {
      return await prisma.$transaction(async (tx) => {
        await lockMutation(tx, `rbac-assignment:${userId}:${input.roleId}`);
        const [targetUser, role] = await Promise.all([
          getSameSchoolUser(tx, access.schoolId, userId),
          getSameSchoolRole(tx, access.schoolId, input.roleId),
        ]);
        assertNoSelfAccessMutation(access.actorUserId, targetUser.id);
        if (access.tenantAccess) assertTenantTargetAllowed(targetUser);
        assertRoleCanBeAssigned(role, targetUser, access.tenantAccess);
        const rolePermissions = role.permissions.map(({ permission }) => permission);
        assertActorGrantSet(access, rolePermissions);
        assertPermissionsCompatibleWithUserKind(rolePermissions, targetUser.kind);

        const overlap = await tx.userRole.findFirst({
          where: {
            userId: targetUser.id,
            roleId: role.id,
            ...(endsAt ? { startsAt: { lt: endsAt } } : {}),
            OR: [{ endsAt: null }, { endsAt: { gt: startsAt } }],
          },
          select: { id: true },
        });
        if (overlap) throw new CustomError('This role has an overlapping assignment window', 409);

        const assignment = await tx.userRole.create({
          data: {
            userId: targetUser.id,
            roleId: role.id,
            startsAt,
            endsAt,
          },
          include: {
            role: { select: { id: true, slug: true, name: true, isSystem: true } },
          },
        });
        await tx.auditLog.create({
          data: {
            schoolId: access.schoolId,
            actorUserId: access.actorUserId,
            action: 'CREATE',
            entityType: 'UserRoleAssignment',
            entityId: assignment.id,
            after: {
              userId: targetUser.id,
              roleId: role.id,
              roleSlug: role.slug,
              startsAt,
              endsAt,
            },
            metadata: { source: access.auditSource },
          },
        });
        return safeAssignment(assignment);
      });
    } catch (error) {
      return translateConstraintError(error, 'This role has an overlapping assignment window');
    }
  }

  static async setUserPermissionOverride({
    schoolId,
    userId,
    permissionId,
    override: input,
    actor,
    accessMode,
  }) {
    const access = await resolveRbacAccess({
      schoolId,
      actor,
      accessMode,
      permission: 'roles:manage',
      mutation: true,
    });

    return prisma.$transaction(async (tx) => {
      await lockMutation(tx, `rbac-override:${userId}:${permissionId}`);
      const [targetUser, permissions, existing] = await Promise.all([
        getSameSchoolUser(tx, access.schoolId, userId),
        getSameSchoolPermissions(tx, access.schoolId, [permissionId]),
        tx.userPermissionOverride.findUnique({
          where: { userId_permissionId: { userId, permissionId } },
        }),
      ]);
      const permission = permissions[0];
      assertNoSelfAccessMutation(access.actorUserId, targetUser.id);
      if (access.tenantAccess) assertTenantTargetAllowed(targetUser);
      if (input.allowed) assertActorGrantSet(access, [permission]);
      if (input.allowed) {
        assertPermissionsCompatibleWithUserKind([permission], targetUser.kind);
      }

      if (
        existing &&
        existing.allowed === input.allowed &&
        (existing.reason ?? null) === input.reason
      ) {
        return safeOverride({ ...existing, permission });
      }

      const override = await tx.userPermissionOverride.upsert({
        where: { userId_permissionId: { userId, permissionId } },
        create: {
          userId,
          permissionId,
          allowed: input.allowed,
          reason: input.reason,
        },
        update: { allowed: input.allowed, reason: input.reason },
        include: { permission: { select: permissionSelect } },
      });
      await tx.auditLog.create({
        data: {
          schoolId: access.schoolId,
          actorUserId: access.actorUserId,
          action: existing ? 'UPDATE' : 'CREATE',
          entityType: 'UserPermissionOverride',
          entityId: override.id,
          before: existing ? { permissionSlug: permission.slug, allowed: existing.allowed } : null,
          after: { permissionSlug: permission.slug, allowed: override.allowed },
          metadata: { source: access.auditSource },
        },
      });
      return safeOverride(override);
    });
  }
}
