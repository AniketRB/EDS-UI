import { UserPermissionService } from '@/services/v1/users/UserPermission.service.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';
import { RedisService } from '@/services/core/Redis.service.js';

export class UserPermissionController {
  /**
   * @description Get all available permissions
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async getAllAvailablePermissions(req, res) {
    try {
      const cacheKey = CACHE_KEYS.STATIC_DATA.PERMISSIONS;
      const cachedPermissions = await RedisService.get(cacheKey);

      if (cachedPermissions) {
        return APIResponse.success(res, cachedPermissions, 'User permissions fetched successfully');
      }

      const userPermissions = await UserPermissionService.getAllAvailablePermissions();

      await RedisService.set(cacheKey, userPermissions);

      return APIResponse.success(res, userPermissions, 'User permissions fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * @description Create a new permission
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async createPermission(req, res) {
    try {
      const { permissionName, permissionDescription, permissionSlug } = req.body;

      const newPermission = await UserPermissionService.createPermission({
        permissionName,
        permissionDescription,
        permissionSlug,
      });

      await RedisService.del(CACHE_KEYS.STATIC_DATA.PERMISSIONS);

      return APIResponse.success(res, newPermission, 'Permission created successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * @description Update a permission
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async updatePermission(req, res) {
    try {
      const { permissionId, permissionName, permissionDescription, permissionSlug } = req.body;

      const updatedPermission = await UserPermissionService.updatePermission({
        permissionId,
        permissionName,
        permissionDescription,
        permissionSlug,
      });

      await RedisService.del(CACHE_KEYS.STATIC_DATA.PERMISSIONS);

      return APIResponse.success(res, updatedPermission, 'Permission updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all user types
   * Route: /api/v1/common/user-types
   */
  static async getAllUserTypes(req, res) {
    try {
      const cacheKey = CACHE_KEYS.STATIC_DATA.USER_TYPES;
      const cachedUserTypes = await RedisService.get(cacheKey);

      if (cachedUserTypes) {
        return APIResponse.success(res, cachedUserTypes, 'User types fetched successfully');
      }

      const userTypes = await UserPermissionService.getAllUserTypes();

      await RedisService.set(cacheKey, userTypes);

      return APIResponse.success(res, userTypes, 'User types fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Create user type
   * Route: /api/v1/common/user-types
   */
  static async createUserType(req, res) {
    try {
      const { userTypeName } = req.body;

      const userType = await UserPermissionService.createUserType(userTypeName);

      await RedisService.del(CACHE_KEYS.STATIC_DATA.USER_TYPES);

      return APIResponse.success(res, userType, 'User type created successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}

export default UserPermissionController;
