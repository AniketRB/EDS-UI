import { APIResponse } from '@/services/core/CustomResponse.js';
import { SchoolDirectoryService } from '@/services/v1/schoolDirectory.service.js';

const respond = async (res, operation, message) => {
  try {
    res.set('Cache-Control', 'private, no-store');
    return APIResponse.success(res, await operation(), message);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class SchoolDirectoryController {
  static async students(req, res) {
    return respond(
      res,
      () => SchoolDirectoryService.listStudents(req.query, req.user),
      'Student directory fetched successfully',
    );
  }

  static async faculty(req, res) {
    return respond(
      res,
      () => SchoolDirectoryService.listFaculty(req.query, req.user),
      'Faculty directory fetched successfully',
    );
  }
}
