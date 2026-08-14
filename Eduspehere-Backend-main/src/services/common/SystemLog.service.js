import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class SystemLogService {
  /**
   * Handle get system logs
   * @description Handle get system logs
   * @param {Number} limit - The limit of the system logs
   * @returns {Promise<Array>} The system logs
   */
  static async getSystemLogs(limit = 10) {
    try {
      const systemLogs = await prisma.systemlogs.findMany({
        select: {
          id: true,
          action: true,
          details: true,
          ipAddress: true,
          body: true,
          userType: true,
          created_at: true,

          user: {
            select: {
              user_role_id: true,
              user_full_name: true,
            },
          },
          student: {
            select: {
              student_id: true,
              student_full_name: true,
            },
          },
        },
        take: limit,
        orderBy: {
          created_at: 'desc',
        },
      });
      return systemLogs;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
