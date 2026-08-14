import { APIResponse } from '@/services/core/CustomResponse.js';
import { NotificationInboxService } from '@/services/v1/notificationInbox.service.js';

export class NotificationInboxController {
  static async list(req, res) {
    try {
      const data = await NotificationInboxService.list(req.query, req.user);
      return APIResponse.success(res, data, 'Notifications fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async markRead(req, res) {
    try {
      const data = await NotificationInboxService.markRead(req.params.recipientId, req.user);
      return APIResponse.success(res, data, 'Notification marked as read');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async markAllRead(req, res) {
    try {
      const data = await NotificationInboxService.markAllRead(req.user);
      return APIResponse.success(res, data, 'Notifications marked as read');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async acknowledge(req, res) {
    try {
      const data = await NotificationInboxService.acknowledge(req.params.recipientId, req.user);
      return APIResponse.success(res, data, 'Notification acknowledged');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
