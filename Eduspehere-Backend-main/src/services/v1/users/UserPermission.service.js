import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
export class UserPermissionService {
  /**
   * @description Get all available permissions
   * @returns {Promise<Array>}
   */
  static async getAllAvailablePermissions() {
    try {
      const permissions = await prisma.permissionsinfo.findMany({
        orderBy: {
          permission_id: 'asc',
        },
      });
      return permissions;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Create a new permission
   * @param {Object} data - The data to create the permission
   * @param {string} data.permissionName - The name of the permission
   * @param {string} data.permissionDescription - The description of the permission
   * @param {string} data.permissionSlug - The slug of the permission
   * @returns {Promise<Object>}
   */
  static async createPermission(data) {
    try {
      const permission = await prisma.permissionsinfo.create({
        data: {
          permission_name: data.permissionName,
          permission_description: data.permissionDescription,
          permission_slug: data.permissionSlug,
        },
      });
      return permission;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Update a permission
   * @param {Object} data - The data to update the permission
   * @param {string} data.permissionId - The id of the permission
   * @param {string} data.permissionName - The name of the permission
   * @param {string} data.permissionDescription - The description of the permission
   * @param {string} data.permissionSlug - The slug of the permission
   * @returns {Promise<Object>}
   */
  static async updatePermission(data) {
    try {
      const permission = await prisma.permissionsinfo.update({
        where: { permission_id: data.permissionId },
        data: {
          permission_name: data.permissionName,
          permission_description: data.permissionDescription,
          permission_slug: data.permissionSlug,
        },
      });
      return permission;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  // -------------------------------------------------------
  // User Types
  // -------------------------------------------------------

  /**
   * Get all user types
   * @returns {Promise<UserTypeInfo[]>}
   */
  static async getAllUserTypes() {
    try {
      const userTypes = await prisma.usertypeinfo.findMany();
      return userTypes;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Create user type
   * @param {string} userTypeName
   * @returns {Promise<UserTypeInfo>}
   */
  static async createUserType(userTypeName) {
    try {
      const userType = await prisma.usertypeinfo.create({
        data: {
          user_type_name: userTypeName,
        },
      });

      return userType;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
