import { SystemLogService } from '@/services/common/SystemLog.service.js';
import { APIResponse } from '@/services/core/CustomResponse.js';

export class SystemLogController {
  /**
   * Handle get system logs
   * @description Handle get system logs
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Object} The response object
   */
  static async handleGetSystemLogs(req, res, next) {
    try {
      const { limit } = req.query;
      const systemLogs = await SystemLogService.getSystemLogs(parseInt(limit));
      return APIResponse.success(res, systemLogs, 'System logs retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}
