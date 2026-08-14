import { APIResponse } from '@/services/core/CustomResponse.js';
import { StudentNotificationService } from '@/services/v1/students/StudentNotification.service.js';

export class StudentNotificationController {
  /**
   * Get direct notifications for student
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getDirectNotifications(req, res, next) {
    try {
      const { studentId } = req.student;
      const notifications = await StudentNotificationService.getDirectNotifications(studentId);
      return APIResponse.success(res, notifications, 'Direct notifications fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get broadcast notifications for student
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getBroadcastNotifications(req, res, next) {
    try {
      const { studentCourseId, studentBranchId, studentSemesterId } = req.student;

      const notifications = await StudentNotificationService.getBroadcastNotifications(
        studentCourseId,
        studentBranchId,
        studentSemesterId,
      );
      return APIResponse.success(
        res,
        notifications,
        'Broadcast notifications fetched successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get college level notifications for student
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getCollegeLevelNotifications(req, res, next) {
    try {
      const notifications = await StudentNotificationService.getCollegeLevelNotifications();
      return APIResponse.success(
        res,
        notifications,
        'College level notifications fetched successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get acknowledgement notifications for student
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getDirectAcknowledgementNotifications(req, res, next) {
    try {
      const { studentId } = req.student;

      const notifications =
        await StudentNotificationService.getDirectAcknowledgementNotifications(studentId);
      return APIResponse.success(res, notifications, 'Notifications fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get broadcast acknowledgement notifications for student
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getBroadcastAcknowledgementNotifications(req, res, next) {
    try {
      const { studentId, studentCourseId, studentBranchId, studentSemesterId } = req.student;

      const notifications =
        await StudentNotificationService.getBroadcastAcknowledgementNotifications(
          studentId,
          studentCourseId,
          studentBranchId,
          studentSemesterId,
        );
      return APIResponse.success(
        res,
        notifications,
        'Broadcast notifications fetched successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get college level acknowledgement notifications for student
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getCollegeLevelAcknowledgementNotifications(req, res, next) {
    try {
      const { studentId } = req.user;

      const notifications =
        await StudentNotificationService.getCollegeLevelAcknowledgementNotifications(studentId);
      return APIResponse.success(
        res,
        notifications,
        'College level notifications fetched successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get unified notification summary for the dashboard
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getNotificationSummary(req, res, next) {
    try {
      const { studentId, studentCourseId, studentBranchId, studentSemesterId } = req.student;
      const summary = await StudentNotificationService.getNotificationSummary(
        studentId,
        studentCourseId,
        studentBranchId,
        studentSemesterId,
      );
      return APIResponse.success(res, summary, 'Notification summary fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all notifications for student in a single request
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>}
   */
  static async getAllNotifications(req, res, next) {
    try {
      const { studentId, studentCourseId, studentBranchId, studentSemesterId } = req.student;
      const data = await StudentNotificationService.getAllNotifications(
        studentId,
        studentCourseId,
        studentBranchId,
        studentSemesterId,
      );
      return APIResponse.success(res, data, 'All notifications fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create acknowledgement response for student
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async createAcknowledgementResponse(req, res, next) {
    try {
      const { studentId } = req.student;
      const { optionId, notificationId } = req.body;

      const response = await StudentNotificationService.createAcknowledgementResponse(
        studentId,
        optionId,
        notificationId,
      );
      return APIResponse.success(res, response, 'Response created successfully');
    } catch (error) {
      next(error);
    }
  }
}
