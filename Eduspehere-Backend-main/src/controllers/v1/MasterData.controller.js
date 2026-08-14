import { MasterDataService } from '@/services/v1/masterData.service.js';
import { APIResponse } from '@/services/core/CustomResponse.js';

export class MasterDataController {
  static listResources(req, res) {
    return APIResponse.success(
      res,
      MasterDataService.listResources(),
      'Master data resources fetched successfully',
    );
  }

  static async list(req, res) {
    try {
      const data = await MasterDataService.list(req.params.resource, req.query);
      return APIResponse.success(res, data, 'Master data fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async get(req, res) {
    try {
      const data = await MasterDataService.get(req.params.resource, req.params.id);
      return APIResponse.success(res, data, 'Master data record fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async create(req, res) {
    try {
      const data = await MasterDataService.create(req.params.resource, req.body);
      return APIResponse.success(res, data, 'Master data record created successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async update(req, res) {
    try {
      const data = await MasterDataService.update(req.params.resource, req.params.id, req.body);
      return APIResponse.success(res, data, 'Master data record updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async remove(req, res) {
    try {
      const data = await MasterDataService.remove(req.params.resource, req.params.id);
      return APIResponse.success(res, data, 'Master data record removed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async assignRoleToUser(req, res) {
    try {
      const data = await MasterDataService.assignRoleToUser(req.params.userId, req.body.roleId);
      return APIResponse.success(res, data, 'Role assigned successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async removeRoleFromUser(req, res) {
    try {
      const data = await MasterDataService.removeRoleFromUser(req.params.userId, req.params.roleId);
      return APIResponse.success(res, data, 'Role removed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async assignPermissionToRole(req, res) {
    try {
      const data = await MasterDataService.assignPermissionToRole(
        req.params.roleId,
        req.body.permissionId,
      );
      return APIResponse.success(res, data, 'Permission assigned successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async removePermissionFromRole(req, res) {
    try {
      const data = await MasterDataService.removePermissionFromRole(
        req.params.roleId,
        req.params.permissionId,
      );
      return APIResponse.success(res, data, 'Permission removed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async upsertUserPermissionOverride(req, res) {
    try {
      const data = await MasterDataService.upsertUserPermissionOverride(
        req.params.userId,
        req.body.permissionId,
        req.body.allowed,
        req.body.reason,
      );
      return APIResponse.success(res, data, 'User permission override saved successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async removeUserPermissionOverride(req, res) {
    try {
      const data = await MasterDataService.removeUserPermissionOverride(
        req.params.userId,
        req.params.permissionId,
      );
      return APIResponse.success(res, data, 'User permission override removed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
