import { APIResponse } from '@/services/core/CustomResponse.js';
import { RBACService } from '@/services/v1/RBAC.service.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class RBACAdminController {
  // ------------------------------------------------------------------
  // Role-level permissions
  // ------------------------------------------------------------------

  /**
   * GET /api/v1/user/rbac/role-permissions/:userTypeId
   * Returns all permissions currently granted to a role (user type).
   */
  static async getRolePermissions(req, res) {
    try {
      const userTypeId = parseInt(req.params.userTypeId, 10);
      const cacheKey = CACHE_KEYS.RBAC.ROLE_PERMISSIONS(userTypeId);

      const cached = await RedisService.get(cacheKey);
      if (cached) return APIResponse.success(res, cached, 'Role permissions fetched');

      const data = await RBACService.getRolePermissions(userTypeId);
      await RedisService.set(cacheKey, data);

      return APIResponse.success(res, data, 'Role permissions fetched');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  /**
   * GET /api/v1/user/rbac/users
   * Returns all users based on the requesting user's permissions.
   */
  static async getUsers(req, res) {
    try {
      const user = req.user;
      const isSuperAdmin = user.isSuperAdmin;
      const data = await RBACService.getUsers(user, isSuperAdmin);
      return APIResponse.success(res, data, 'Users fetched');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  /**
   * GET /api/v1/user/rbac/role-permissions/user-types
   * Returns all user types, each with their granted permissions.
   */
  static async getRolePermissionsByUserTypes(req, res) {
    try {
      const cacheKey = CACHE_KEYS.RBAC.ROLE_PERMISSIONS_ALL_USER_TYPES;

      const cached = await RedisService.get(cacheKey);
      if (cached) return APIResponse.success(res, cached, 'Role permissions by user types fetched');

      const data = await RBACService.getRolePermissionsByUserTypes();
      await RedisService.set(cacheKey, data);

      return APIResponse.success(res, data, 'Role permissions by user types fetched');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  /**
   * POST /api/v1/user/rbac/role-permissions/bulk
   * Body: { userTypeId, permissionIds: number[], action: 'grant' | 'revoke' }
   */
  static async bulkRolePermission(req, res) {
    try {
      const { userTypeId, permissionIds, action } = req.body;
      console.log(req.body);

      await RBACService.bulkRolePermission(userTypeId, permissionIds, action);

      await Promise.all([
        RedisService.del(CACHE_KEYS.RBAC.ROLE_PERMISSIONS(userTypeId)),
        RedisService.del(CACHE_KEYS.RBAC.ROLE_PERMISSIONS_ALL_USER_TYPES),
      ]);

      return APIResponse.success(res, null, `Permissions ${action}ed in bulk`);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  /**
   * POST /api/v1/user/rbac/role-permissions
   * Body: { userTypeId, permissionId }
   * Grants a permission to a role.
   */
  static async grantRolePermission(req, res) {
    try {
      const { userTypeId, permissionId } = req.body;
      const data = await RBACService.grantRolePermission(userTypeId, permissionId);

      await Promise.all([
        RedisService.del(CACHE_KEYS.RBAC.ROLE_PERMISSIONS(userTypeId)),
        RedisService.del(CACHE_KEYS.RBAC.ROLE_PERMISSIONS_ALL_USER_TYPES),
      ]);

      return APIResponse.success(res, data, 'Permission granted to role');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  /**
   * DELETE /api/v1/user/rbac/role-permissions
   * Body: { userTypeId, permissionId }
   * Removes a permission from a role.
   */
  static async revokeRolePermission(req, res) {
    try {
      const { userTypeId, permissionId } = req.body;
      await RBACService.revokeRolePermission(userTypeId, permissionId);

      await Promise.all([
        RedisService.del(CACHE_KEYS.RBAC.ROLE_PERMISSIONS(userTypeId)),
        RedisService.del(CACHE_KEYS.RBAC.ROLE_PERMISSIONS_ALL_USER_TYPES),
      ]);

      return APIResponse.success(res, null, 'Permission revoked from role');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // ------------------------------------------------------------------
  // Per-user overrides
  // ------------------------------------------------------------------

  /**
   * GET /api/v1/user/rbac/user-overrides/:userRoleId
   * Returns all per-user permission overrides for a specific user.
   */
  static async getUserOverrides(req, res) {
    try {
      const userRoleId = parseInt(req.params.userRoleId, 10);
      const cacheKey = CACHE_KEYS.RBAC.USER_OVERRIDES(userRoleId);

      const cached = await RedisService.get(cacheKey);
      if (cached) return APIResponse.success(res, cached, 'User overrides fetched');

      const data = await RBACService.getUserOverrides(userRoleId);
      await RedisService.set(cacheKey, data);

      return APIResponse.success(res, data, 'User overrides fetched');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  /**
   * POST /api/v1/user/rbac/user-overrides
   * Body: { userRoleId, permissionId, isGranted }
   * Upserts a per-user override. isGranted=true → explicit grant, isGranted=false → explicit revoke.
   */
  static async setUserOverride(req, res) {
    try {
      const { userRoleId, permissionId, isGranted } = req.body;
      const data = await RBACService.setUserOverride(userRoleId, permissionId, isGranted);

      await RedisService.del(CACHE_KEYS.RBAC.USER_OVERRIDES(userRoleId));

      return APIResponse.success(res, data, 'User permission override set');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  /**
   * DELETE /api/v1/user/rbac/user-overrides
   * Body: { userRoleId, permissionId }
   * Removes a per-user override (user falls back to role-level permission).
   */
  static async removeUserOverride(req, res) {
    try {
      const { userRoleId, permissionId } = req.body;
      await RBACService.removeUserOverride(userRoleId, permissionId);

      await RedisService.del(CACHE_KEYS.RBAC.USER_OVERRIDES(userRoleId));

      return APIResponse.success(res, null, 'User permission override removed');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }
}
