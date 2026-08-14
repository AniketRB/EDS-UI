import { APIResponse } from '@/services/core/CustomResponse.js';
import { FacultyMappingService } from '@/services/v1/users/FacultyMapping.service.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';

export class FacultyMappingController {
  static async getFacultyMapping(req, res, next) {
    try {
      const user = req.user;
      const isSuperAdmin = user.userTypeName === USER_TYPES.SUPER_ADMIN;
      const facultyMapping = await FacultyMappingService.getFacultyMapping(user, isSuperAdmin);
      return APIResponse.success(res, facultyMapping, 'Faculty mapping retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  // Assign faculty to subject
  static async assignFacultyToSubject(req, res) {
    try {
      const { subjectMappingId, facultyId } = req.body;
      const result = await FacultyMappingService.assignFacultyToSubject(
        subjectMappingId,
        facultyId,
      );

      return APIResponse.success(res, result, 'Faculty assigned to subject successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Remove faculty from subject
  static async removeFacultyFromSubject(req, res) {
    try {
      const { facultyId, subjectMappingId } = req.body;
      const result = await FacultyMappingService.removeFacultyFromSubject(
        facultyId,
        subjectMappingId,
      );

      return APIResponse.success(res, result, 'Faculty removed from subject successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }
}
