import { DashboardService } from '@/services/v1/users/Dashboard.service.js';
import { sendContactSupport } from '@/services/core/notifier.service.js';
import { SupportTicketService } from '@/services/common/SupportTicket.service.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';
import { APIResponse } from '@/services/core/CustomResponse.js';

export class DashboardController {
  /**
   * @description Get dashboard stats
   * @route GET /api/v1/users/dashboard/stats
   * @access Private
   */
  static async getStats(req, res, next) {
    try {
      const user = req.user;

      const isSuperAdmin = user.userTypeName === USER_TYPES.SUPER_ADMIN;
      const stats = await DashboardService.getStats(user, isSuperAdmin);
      return APIResponse.success(res, stats, 'done');
    } catch (error) {
      next(error);
    }
  }

  /**
   * @description Get recent students
   * @route GET /api/v1/users/dashboard/recent-students
   * @access Private
   */
  static async getRecentStudents(req, res, next) {
    try {
      const user = req.user;

      const isSuperAdmin = user.userTypeName === USER_TYPES.SUPER_ADMIN;
      const stats = await DashboardService.getRecentStudents(user, isSuperAdmin);
      return APIResponse.success(res, stats, 'done');
    } catch (error) {
      next(error);
    }
  }

  /**
   * @description Get recent quizzes
   * @route GET /api/v1/users/dashboard/recent-quizzes
   * @access Private
   */
  static async getRecentQuizzes(req, res, next) {
    try {
      const user = req.user;

      const isSuperAdmin = user.userTypeName === USER_TYPES.SUPER_ADMIN;
      const quizzes = await DashboardService.getRecentQuizzes(user, isSuperAdmin);
      return APIResponse.success(res, quizzes, 'Recent quizzes retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * @description Get academic performance
   * @route GET /api/v1/users/dashboard/academic-performance
   * @access Private
   */
  static async getAcademicPerformance(req, res, next) {
    try {
      const user = req.user;

      const isSuperAdmin = user.userTypeName === USER_TYPES.SUPER_ADMIN;
      const performance = await DashboardService.getAcademicPerformance(user, isSuperAdmin);
      return APIResponse.success(res, performance, 'Academic performance retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * @description Get recent notifications
   * @route GET /api/v1/users/dashboard/recent-notifications
   * @access Private
   */
  static async getRecentNotifications(req, res, next) {
    try {
      const user = req.user;

      const isSuperAdmin = user.userTypeName === USER_TYPES.SUPER_ADMIN;
      const notifications = await DashboardService.getRecentNotifications(user, isSuperAdmin);
      return APIResponse.success(res, notifications, 'Recent notifications retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * @description Contact support
   * @route POST /api/v1/users/dashboard/contact-support
   * @access Private
   */
  static async contactSupport(req, res, next) {
    try {
      const user = req.user;

      const { fullName, email, phoneNumber, category, severity, subject, description } = req.body;

      await sendContactSupport({
        id: user.id,
        fullName,
        email,
        phoneNumber,
        category,
        severity,
        subject,
        description,
        isStudent: user.userType === USER_TYPES.STUDENT,
      });

      const result = await SupportTicketService.createSupportTicket({
        id: user.id,
        fullName,
        email,
        phoneNumber,
        category,
        severity,
        subject,
        description,
        isStudent: user.userType === USER_TYPES.STUDENT,
      });

      return APIResponse.success(res, result, 'Contact support message sent successfully');
    } catch (error) {
      next(error);
    }
  }
}
