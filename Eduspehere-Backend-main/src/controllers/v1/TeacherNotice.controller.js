import { APIResponse } from '@/services/core/CustomResponse.js';
import { TeacherNoticeService } from '@/services/v1/teacherNotice.service.js';

export class TeacherNoticeController {
  static async listSent(req, res) {
    try {
      const data = await TeacherNoticeService.listSent(req.query, req.user);
      return APIResponse.success(res, data, 'Sent notices fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async create(req, res) {
    try {
      const data = await TeacherNoticeService.create(
        req.body.notice,
        req.user,
        req.get('Idempotency-Key'),
      );
      return APIResponse.success(res, data, 'Teacher notice sent successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
