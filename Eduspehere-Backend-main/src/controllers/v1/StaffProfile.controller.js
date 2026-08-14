import { APIResponse } from '@/services/core/CustomResponse.js';
import { StaffProfileService } from '@/services/v1/staffProfile.service.js';

export class StaffProfileController {
  static async getTeacher(req, res) {
    try {
      res.set('Cache-Control', 'private, no-store');
      return APIResponse.success(
        res,
        await StaffProfileService.getTeacher(req.params.staffUserId, req.user),
        'Faculty profile fetched successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async getOwn(req, res) {
    try {
      return APIResponse.success(
        res,
        await StaffProfileService.getOwn(req.user),
        'Staff profile fetched successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async updateOwn(req, res) {
    try {
      return APIResponse.success(
        res,
        await StaffProfileService.updateOwn(req.body, req.user),
        'Staff profile updated successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
