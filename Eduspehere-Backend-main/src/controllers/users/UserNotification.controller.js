import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import {
  CACHE_KEYS,
  NOTIFICATION_URLS,
  PRIORITY_TYPES,
  PUSH_NOTIFICATION_TYPES,
} from '@/utils/constants/app.constant.js';
import { pushNotificationJob } from '@/queues/jobs/queue.job.js';
import { sendErrorTelegramMessage } from '@/services/core/notifier.service.js';

export class UserNotificationController {
  /**
   * Get dashboard
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getDashboard(req, res, next) {
    try {
      const { userId, isSuperAdmin } = req.user;

      const notifications = await UserNotificationService.getDashboard(userId, isSuperAdmin);
      return APIResponse.success(res, notifications, 'Dashboard fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  // ------------------------------------------------------------
  // Student Specific Notifications
  // ------------------------------------------------------------

  /**
   * Get all student specific notifications posted by user
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getAllStudentSpecificNotificationPostedByUser(req, res, next) {
    try {
      const { userId, isSuperAdmin } = req.user;

      const notifications =
        await UserNotificationService.getAllStudentSpecificNotificationPostedByUser(
          userId,
          isSuperAdmin,
        );

      return APIResponse.success(res, notifications, 'Notification fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create a student specific notification
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async createStudentSpecificNotification(req, res, next) {
    try {
      const { userId } = req.user;
      const { notificationTitle, notificationBody, studentIds, attachments } = req.body;

      const notification = await UserNotificationService.createStudentSpecificNotification({
        userId,
        notificationTitle,
        notificationBody,
        studentIds,
        attachments,
      });

      const notificationMessage = {
        title: notificationTitle,
        body: notificationBody,
        data: {
          url: NOTIFICATION_URLS.DIRECT_INBOX,
        },
      };

      try {
        const tokens = notification?.studentnotificationmappinginfo
          ?.map((student) => student?.studentinfo?.subscription_token)
          ?.filter((token) => token); // Filter out null/undefined tokens

        if (tokens?.length > 0) {
          await pushNotificationJob({
            message: notificationMessage,
            tokens: tokens,
            type: PUSH_NOTIFICATION_TYPES.BROADCAST,
            priority: PRIORITY_TYPES.NORMAL,
          });
        }
      } catch (error) {
        await sendErrorTelegramMessage(error);
      }

      return APIResponse.success(res, notification, 'Notification sent successfully');
    } catch (error) {
      next(error);
    }
  }

  // ------------------------------------------------------------
  // Broadcast Notifications
  // ------------------------------------------------------------

  /**
   * Get all broadcast notifications
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getAllBroadcastNotifications(req, res, next) {
    try {
      const { userId, isSuperAdmin } = req.user;
      const notifications = await UserNotificationService.getAllBroadcastNotifications(
        userId,
        isSuperAdmin,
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
   * Create a broadcast notification
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async createBroadcastNotification(req, res, next) {
    try {
      const { userId } = req.user;

      const {
        notificationTitle,
        notificationBody,
        groupIds,
        attachments: notificationAttachments,
        isCollegeLevel,
      } = req.body;

      if (!isCollegeLevel) {
        if (!groupIds || groupIds.length === 0) {
          return APIResponse.error(res, 'You must select at least one group', 400);
        }

        // Verify all the groups are unique {courseId, branchId, semesterId}
        const mergedIds = groupIds.map((id) => `${id.courseId}-${id.branchId}-${id.semesterId}`);
        const uniqueMergedIds = [...new Set(mergedIds)];
        if (uniqueMergedIds.length !== mergedIds.length) {
          return APIResponse.error(res, 'You must select unique groups', 400);
        }
      }

      const notification = await UserNotificationService.createBroadcastNotification({
        userId,
        notificationTitle,
        notificationBody,
        groupIds,
        notificationAttachments,
        isCollegeLevel,
      });

      const notificationMessage = {
        title: notificationTitle,
        body: notificationBody,
        data: {
          url: NOTIFICATION_URLS.ANNOUNCEMENTS,
        },
      };

      const fcmTokens = !isCollegeLevel
        ? await UserNotificationService.getStudentFcmTokenByGroup(groupIds)
        : await UserNotificationService.getMultiStudentFcmToken([], true);

      const tokens = fcmTokens.map((token) => token.subscription_token);

      if (tokens?.length > 0) {
        await pushNotificationJob({
          message: notificationMessage,
          tokens: tokens,
          type: PUSH_NOTIFICATION_TYPES.BROADCAST,
          priority: PRIORITY_TYPES.HIGH,
        });
      }

      return APIResponse.success(res, notification, 'Broadcast notification sent successfully');
    } catch (error) {
      next(error);
    }
  }

  // ------------------------------------------------------------
  // Reminder Notifications
  // ------------------------------------------------------------

  /**
   * Resend an existing student-specific or broadcast notification to its original audience.
   * No new DB record is created.
   * Route: POST /api/v1/user/notifications/:id/remind
   */
  static async remindNotification(req, res, next) {
    try {
      const { id: notificationId } = req.params;
      const { userId, isSuperAdmin } = req.user;

      const { notification, tokens } = await UserNotificationService.getNotificationForReminder(
        notificationId,
        userId,
        isSuperAdmin,
      );

      if (tokens.length === 0) {
        return APIResponse.success(
          res,
          { notificationId, tokenCount: 0 },
          'No active recipients found, reminder not sent',
        );
      }

      await pushNotificationJob({
        message: {
          title: notification.notification_title,
          body: notification.notification_body,
          data: {
            url: notification.is_broadcast
              ? NOTIFICATION_URLS.ANNOUNCEMENTS
              : NOTIFICATION_URLS.DIRECT_INBOX,
          },
        },
        tokens,
        type: PUSH_NOTIFICATION_TYPES.BROADCAST,
        priority: PRIORITY_TYPES.HIGH,
      });

      return APIResponse.success(
        res,
        { notificationId, tokenCount: tokens.length },
        'Reminder sent successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Resend an existing acknowledgement notification to its original audience.
   * No new DB record is created.
   * Route: POST /api/v1/user/notifications/acknowledgement-notifications/:id/remind
   */
  static async remindAcknowledgementNotification(req, res, next) {
    try {
      const { id: notificationId } = req.params;
      const { userId, isSuperAdmin } = req.user;

      const { notification, tokens } =
        await UserNotificationService.getAcknowledgementNotificationForReminder(
          notificationId,
          userId,
          isSuperAdmin,
        );

      if (tokens.length === 0) {
        return APIResponse.success(
          res,
          { notificationId, tokenCount: 0 },
          'No active recipients found, reminder not sent',
        );
      }

      await pushNotificationJob({
        message: {
          title: notification.notification_title,
          body: notification.notification_description,
          data: { url: NOTIFICATION_URLS.ACKNOWLEDGMENTS },
        },
        tokens,
        type: PUSH_NOTIFICATION_TYPES.BROADCAST,
        priority: PRIORITY_TYPES.HIGH,
      });

      return APIResponse.success(
        res,
        { notificationId, tokenCount: tokens.length },
        'Acknowledgement reminder sent successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  // ------------------------------------------------------------
  // Acknowledgement Notifications
  // ------------------------------------------------------------

  /**
   * Get all acknowledgement notifications
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getAcknowledgementNotifications(req, res, next) {
    try {
      const { userId, isSuperAdmin } = req.user;
      const notifications = await UserNotificationService.getAcknowledgementNotifications(
        userId,
        isSuperAdmin,
      );

      const response = notifications.map((notification) => {
        const options = notification.notificationacknowledgementoptionsinfo.map((option) => {
          return {
            option_id: option.option_id,
            option_text: option.option_text,
            responseCount: option._count.studentnotificationresponsesackinfo,
          };
        });
        delete notification.notificationacknowledgementoptionsinfo;

        return {
          ...notification,
          options,
        };
      });

      return APIResponse.success(
        res,
        response,
        'Acknowledgement notifications fetched successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all acknowledgement notifications responses
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async getAcknowledgementNotificationsResponses(req, res, next) {
    try {
      const { id, page = 1, limit = 10 } = req.params;

      let result = [];

      const cachedResponses = await RedisService.get(
        CACHE_KEYS.USER_NOTIFICATION.ACKNOWLEDGEMENT_NOTIFICATIONS_RESPONSES(id, page, limit),
      );

      if (cachedResponses) {
        result = cachedResponses;
      } else {
        const responses = await UserNotificationService.getAcknowledgementNotificationsResponses(
          id,
          page,
          limit,
        );
        result = responses;

        await RedisService.set(
          CACHE_KEYS.USER_NOTIFICATION.ACKNOWLEDGEMENT_NOTIFICATIONS_RESPONSES(id, page, limit),
          result,
        );
      }

      return APIResponse.success(
        res,
        result,
        'Acknowledgement notifications responses fetched successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create a direct acknowledgement notification
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async createDirectAcknowledgementNotification(req, res, next) {
    try {
      const { userId } = req.user;
      const { notificationTitle, notificationBody, options, studentIds, attachments } = req.body;

      if (options.length < 2) {
        return APIResponse.error(res, 'You must provide at least two options', 400);
      }

      const optionSet = new Set(options);
      if (optionSet.size !== options.length) {
        return APIResponse.error(res, 'You must provide unique options', 400);
      }

      const notification = await UserNotificationService.createDirectAcknowledgementNotification({
        userId,
        notificationTitle,
        notificationBody,
        options,
        studentIds,
        notificationAttachments: attachments,
      });

      // ----------------------------------------------------------
      // Send notification to students
      // ----------------------------------------------------------
      const notificationMessage = {
        title: notificationTitle,
        body: notificationBody,
        data: {
          url: NOTIFICATION_URLS.ACKNOWLEDGMENTS,
        },
      };

      try {
        const fcmTokens = await UserNotificationService.getMultiStudentFcmToken(studentIds);

        const tokens = fcmTokens.map((token) => token.subscription_token);

        if (tokens?.length > 0) {
          await pushNotificationJob({
            message: notificationMessage,
            tokens: tokens,
            type: PUSH_NOTIFICATION_TYPES.BROADCAST,
            priority: PRIORITY_TYPES.HIGH,
          });
        }
      } catch (error) {
        await sendErrorTelegramMessage(error);
      }

      return APIResponse.success(
        res,
        notification,
        'Direct acknowledgement notification sent successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create a broadcast acknowledgement notification
   * @param {Request} req - The request object
   * @param {Response} res - The response object
   * @returns {Promise<void>} A promise that resolves to void
   */
  static async createBroadcastAcknowledgementNotification(req, res, next) {
    try {
      const { userId } = req.user;
      const {
        notificationTitle,
        notificationBody,
        options,
        isCollegeLevel,
        groupIds,
        attachments,
      } = req.body;

      if (options.length < 2) {
        return APIResponse.error(res, 'You must provide at least two options', 400);
      }

      const optionSet = new Set(options.map((option) => option.toLowerCase().trim()));
      if (optionSet.size !== options.length) {
        return APIResponse.error(res, 'You must provide unique options', 400);
      }

      if (!isCollegeLevel) {
        if (!groupIds || groupIds.length === 0) {
          return APIResponse.error(res, 'You must select at least one group', 400);
        }

        // Verify all the groups are unique {courseId, branchId, semesterId}
        const mergedIds = groupIds.map((id) => `${id.courseId}-${id.branchId}-${id.semesterId}`);
        const uniqueMergedIds = [...new Set(mergedIds)];
        if (uniqueMergedIds.length !== mergedIds.length) {
          return APIResponse.error(res, 'You must select unique groups', 400);
        }
      }

      const notification = await UserNotificationService.createBroadcastAcknowledgementNotification(
        {
          userId,
          notificationTitle,
          notificationBody,
          options,
          isCollegeLevel,
          groupIds,
          notificationAttachments: attachments,
        },
      );

      // ----------------------------------------------------------
      // Send notification to students
      // ----------------------------------------------------------
      const notificationMessage = {
        title: notificationTitle,
        body: notificationBody,
        data: {
          url: NOTIFICATION_URLS.ACKNOWLEDGMENTS,
        },
      };

      const fcmTokens = !isCollegeLevel
        ? await UserNotificationService.getStudentFcmTokenByGroup(groupIds)
        : await UserNotificationService.getMultiStudentFcmToken([], true);

      const tokens = fcmTokens.map((token) => token.subscription_token);

      if (tokens?.length > 0) {
        await pushNotificationJob({
          message: notificationMessage,
          tokens: tokens,
          type: PUSH_NOTIFICATION_TYPES.BROADCAST,
          priority: PRIORITY_TYPES.HIGH,
        });
      }

      return APIResponse.success(
        res,
        notification,
        'Broadcast acknowledgement notification sent successfully',
      );
    } catch (error) {
      next(error);
    }
  }
}
