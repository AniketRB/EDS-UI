import { APIResponse } from '@/services/core/CustomResponse.js';
import { AnnouncementService } from '@/services/v1/announcement.service.js';

export class AnnouncementController {
  static async list(req, res) {
    try {
      const data = await AnnouncementService.list(req.query, req.user);
      return APIResponse.success(res, data, 'Announcements fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async create(req, res) {
    try {
      const data = await AnnouncementService.create(
        req.body.announcement,
        req.user,
        req.get('Idempotency-Key'),
      );
      return APIResponse.success(res, data, 'Announcement published successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
