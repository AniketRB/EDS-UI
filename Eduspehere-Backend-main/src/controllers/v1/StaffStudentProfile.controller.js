import { APIResponse } from '@/services/core/CustomResponse.js';
import { StaffStudentProfileService } from '@/services/v1/staffStudentProfile.service.js';

export class StaffStudentProfileController {
  static async get(req, res) {
    try {
      res.set('Cache-Control', 'private, no-store');
      const data = await StaffStudentProfileService.get(req.params.studentUserId, req.user);
      return APIResponse.success(res, data, 'Student profile fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async update(req, res) {
    try {
      res.set('Cache-Control', 'private, no-store');
      const data = await StaffStudentProfileService.update(
        req.params.studentUserId,
        req.body.profile,
        req.user,
      );
      return APIResponse.success(res, data, 'Student profile updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
