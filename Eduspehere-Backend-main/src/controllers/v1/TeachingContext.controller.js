import { APIResponse } from '@/services/core/CustomResponse.js';
import { TeachingContextService } from '@/services/v1/teachingContext.service.js';

export class TeachingContextController {
  static async get(req, res) {
    try {
      const data = await TeachingContextService.get(req.user);
      return APIResponse.success(res, data, 'Teaching context fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async listStudents(req, res) {
    try {
      const data = await TeachingContextService.listStudents(
        req.params.classSectionId,
        req.query,
        req.user,
      );
      return APIResponse.success(res, data, 'Teaching class students fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
