import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class UserNotificationService {
  /**
   * Get fcm tokens of students
   * @param {number} studentId - The ID of the student
   * @returns {Promise<Array>} An array of fcm tokens
   */
  static async getStudentFcmToken(studentId) {
    try {
      const fcmTokens = await prisma.studentinfo.findUnique({
        where: {
          student_id: studentId,
          is_student_verified: true,
          is_student_alumni: false,
          subscription_token: {
            not: null,
          },
        },
        select: {
          subscription_token: true,
        },
      });

      return [fcmTokens];
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get fcm tokens of students
   * @param {number} studentIds - The ID of the student
   * @returns {Promise<Array>} An array of fcm tokens
   */
  static async getMultiStudentFcmToken(studentIds, isAll = false) {
    try {
      const where = isAll
        ? {}
        : {
            student_id: {
              in: studentIds,
            },
          };
      const fcmTokens = await prisma.studentinfo.findMany({
        where: {
          ...where,
          is_student_verified: true,
          is_student_alumni: false,
          subscription_token: {
            not: null,
          },
        },
        select: {
          student_id: true,
          subscription_token: true,
        },
      });

      return fcmTokens;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get fcm tokens of students
   * @param {number} groupIds - The ID of the group
   * @returns {Promise<Array>} An array of fcm tokens
   */
  static async getStudentFcmTokenByGroup(groupIds) {
    try {
      // Step 1: Normalize and merge groups
      let mergedFilters = [];

      for (const group of groupIds) {
        const normalized = {
          courseId: group.courseId ?? 0,
          branchId: group.branchId ?? 0,
          semesterId: group.semesterId ?? 0,
        };

        // If an existing filter already covers this (0 overrides), skip adding
        const isCovered = mergedFilters.some(
          (f) =>
            (f.courseId === 0 || f.courseId === normalized.courseId) &&
            (f.branchId === 0 || f.branchId === normalized.branchId) &&
            (f.semesterId === 0 || f.semesterId === normalized.semesterId),
        );

        if (!isCovered) {
          mergedFilters.push(normalized);
        }
      }

      // Step 2: Convert to Prisma OR conditions
      const orConditions = mergedFilters.map((group) => {
        const condition = {};
        if (group.courseId !== 0) condition.student_course_id = group.courseId;
        if (group.branchId !== 0) condition.branch_id = group.branchId;
        if (group.semesterId !== 0) condition.semester_id = group.semesterId;
        return condition;
      });

      // Step 3: Query DB
      const fcmTokens = await prisma.studentinfo.findMany({
        where: {
          OR: orConditions,
          is_student_verified: true,
          is_student_alumni: false,
          subscription_token: {
            not: null,
          },
        },
        select: {
          subscription_token: true,
        },
      });

      return fcmTokens;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get dashboard
   * @param {number} userId - The ID of the user
   * @param {boolean} isSuperAdmin - Whether the user is a super admin
   * @returns {Promise<Array>} An array of notifications
   */
  static async getDashboard(userId, isSuperAdmin) {
    try {
      const [
        studentNotifications,
        broadcastNotifications,
        notificationAckns,
        studentNotificationCount,
        broadcastNotificationCount,
        notificationAckCount,
      ] = await Promise.all([
        await prisma.notificationsinfo.findMany({
          where: {
            ...(!isSuperAdmin && { sender_user_role_id: userId }),
            is_broadcast: false,
          },
          select: {
            notification_id: true,
            notification_title: true,
            notification_body: true,
            notification_attachments: true,
            created_at: true,
            sender: {
              select: {
                user_role_id: true,
                user_full_name: true,
              },
            },
            _count: {
              select: {
                studentnotificationmappinginfo: true,
              },
            },
          },
          orderBy: {
            created_at: 'desc',
          },
          take: 5,
        }),
        await prisma.notificationsinfo.findMany({
          where: {
            ...(!isSuperAdmin && { sender_user_role_id: userId }),
            is_broadcast: true,
          },
          select: {
            notification_id: true,
            notification_title: true,
            notification_body: true,
            notification_attachments: true,
            created_at: true,
            sender: {
              select: {
                user_role_id: true,
                user_full_name: true,
              },
            },
            broadcastnotificationmappinginfo: {
              select: {
                course_id: true,
                branch_id: true,
                semester_id: true,
              },
            },
          },
          orderBy: {
            created_at: 'desc',
          },
          take: 5,
        }),
        await prisma.notificationacknowledgementinfo.findMany({
          where: {
            ...(!isSuperAdmin && { user_role_id: userId }),
          },
          select: {
            notification_id: true,
            notification_title: true,
            notification_description: true,
            notificationacknowledgementoptionsinfo: {
              select: {
                option_text: true,
              },
            },
            created_at: true,
            userrolesinfo: {
              select: {
                user_role_id: true,
                user_full_name: true,
              },
            },
          },
          orderBy: {
            created_at: 'desc',
          },
          take: 5,
        }),
        await prisma.notificationsinfo.count({
          where: {
            ...(!isSuperAdmin && { sender_user_role_id: userId }),
            is_broadcast: false,
          },
        }),
        await prisma.notificationsinfo.count({
          where: {
            ...(!isSuperAdmin && { sender_user_role_id: userId }),
            is_broadcast: true,
          },
        }),
        await prisma.notificationacknowledgementinfo.count({
          where: {
            ...(!isSuperAdmin && { user_role_id: userId }),
          },
        }),
      ]);

      const stats = {
        totalStudentNotifications: studentNotificationCount,
        totalBroadcastNotifications: broadcastNotificationCount,
        totalNotificationAckns: notificationAckCount,
      };
      return { studentNotifications, broadcastNotifications, notificationAckns, stats };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all student specific notifications posted by user
   * @param {number} userId - The ID of the user
   * @returns {Promise<Array>} An array of notifications
   */
  static async getAllStudentSpecificNotificationPostedByUser(userId, isSuperAdmin) {
    try {
      const notifications = await prisma.notificationsinfo.findMany({
        where: {
          ...(!isSuperAdmin && { sender_user_role_id: userId }),
          is_broadcast: false,
        },
        select: {
          notification_id: true,
          notification_title: true,
          notification_body: true,
          notification_attachments: true,
          created_at: true,
          sender: {
            select: {
              user_role_id: true,
              user_full_name: true,
            },
          },
          studentnotificationmappinginfo: {
            select: {
              studentinfo: {
                select: {
                  student_id: true,
                  student_full_name: true,
                },
              },
            },
          },
        },
        orderBy: {
          notification_id: 'desc',
        },
      });

      return notifications;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Create a student specific notification
   * @param {Object} notification - The notification object
   * @returns {Promise<Object>} The created notification
   */
  static async createStudentSpecificNotification(notificationData) {
    try {
      const { userId, notificationTitle, notificationBody, studentIds, attachments } =
        notificationData;
      const notification = await prisma.notificationsinfo.create({
        data: {
          sender_user_role_id: userId,
          notification_title: notificationTitle,
          notification_body: notificationBody,
          studentnotificationmappinginfo: {
            createMany: {
              data: studentIds.map((studentId) => ({
                student_id: studentId,
              })),
            },
          },
          notification_attachments: attachments,
        },
        select: {
          studentnotificationmappinginfo: {
            select: {
              studentinfo: {
                select: {
                  subscription_token: true,
                },
              },
            },
          },
        },
      });

      return notification;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all broadcast notifications
   * @returns {Promise<Array>} An array of notifications
   */
  static async getAllBroadcastNotifications(userId, isSuperAdmin) {
    try {
      const notifications = await prisma.notificationsinfo.findMany({
        where: {
          ...(!isSuperAdmin && { sender_user_role_id: userId }),
          is_broadcast: true,
        },
        select: {
          notification_id: true,
          notification_title: true,
          notification_body: true,
          is_college_level: true,
          notification_attachments: true,
          created_at: true,
          sender: {
            select: {
              user_role_id: true,
              user_full_name: true,
            },
          },
          broadcastnotificationmappinginfo: {
            select: {
              course_id: true,
              branch_id: true,
              semester_id: true,
            },
          },
        },
        orderBy: {
          notification_id: 'desc',
        },
      });

      return notifications;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Create a broadcast notification
   * @param {Object} notificationData - The notification data
   * @returns {Promise<Object>} The created notification
   */
  static async createBroadcastNotification(notificationData) {
    try {
      const {
        userId,
        notificationTitle,
        notificationBody,
        groupIds,
        notificationAttachments,
        isCollegeLevel,
      } = notificationData;

      const notification = await prisma.notificationsinfo.create({
        data: {
          sender: {
            connect: {
              user_role_id: userId,
            },
          },
          notification_title: notificationTitle,
          notification_body: notificationBody,
          is_broadcast: true,
          is_college_level: isCollegeLevel,
          notification_attachments: notificationAttachments,
          broadcastnotificationmappinginfo: !isCollegeLevel
            ? {
                create: groupIds.map((groupId) => ({
                  course_id: groupId.courseId,
                  branch_id: groupId.branchId,
                  semester_id: groupId.semesterId,
                })),
              }
            : undefined,
        },
      });

      return notification;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Acknowledgement Notifications
  // ------------------------------------------------------------

  /**
   * Get all acknowledgement notifications
   * @param {number} userId - The ID of the user
   * @returns {Promise<Array>} An array of notifications
   */
  static async getAcknowledgementNotifications(userId, isSuperAdmin) {
    try {
      const notifications = await prisma.notificationacknowledgementinfo.findMany({
        where: {
          ...(!isSuperAdmin && { user_role_id: userId }),
        },
        select: {
          notification_id: true,
          notification_title: true,
          notification_description: true,
          is_broadcast: true,
          is_college_level: true,
          notification_attachments: true,
          created_at: true,
          userrolesinfo: {
            select: {
              user_role_id: true,
              user_full_name: true,
            },
          },
          notificationacknowledgementoptionsinfo: {
            select: {
              option_id: true,
              option_text: true,
              _count: {
                select: {
                  studentnotificationresponsesackinfo: true,
                },
              },
            },
          },
          broadcastMapping: {
            select: {
              course_id: true,
              branch_id: true,
              semester_id: true,
            },
          },
        },
        orderBy: {
          notification_id: 'desc',
        },
      });

      return notifications;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all acknowledgement notifications responses
   * @param {number} notificationId - The ID of the notification
   * @param {number} page - The page number
   * @param {number} limit - The number of responses per page
   * @returns {Promise<Array>} An array of responses
   */
  static async getAcknowledgementNotificationsResponses(notificationId, page = 1, limit = 10) {
    try {
      const responses = await prisma.studentnotificationresponsesackinfo.findMany({
        where: {
          notification_id: notificationId,
        },
        select: {
          studentinfo: {
            select: {
              student_id: true,
              student_full_name: true,
              student_course_id: true,
              branch_id: true,
              semester_id: true,
            },
          },
          notificationacknowledgementoptionsinfo: {
            select: {
              option_id: true,
              option_text: true,
            },
          },
        },
      });

      responses.map((response) => {
        response.studentinfo.course_id = response.studentinfo.student_course_id;

        delete response.studentinfo.student_course_id;

        response.option_text = response.notificationacknowledgementoptionsinfo.option_text;
        delete response.notificationacknowledgementoptionsinfo;
      });

      return responses;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Create a direct acknowledgement notification
   * @param {Object} notificationData - The notification data
   * @returns {Promise<Object>} The created notification
   */
  static async createDirectAcknowledgementNotification(notificationData) {
    try {
      const {
        userId,
        notificationTitle,
        notificationBody,
        options,
        studentIds,
        notificationAttachments,
      } = notificationData;

      const notification = await prisma.notificationacknowledgementinfo.create({
        data: {
          userrolesinfo: {
            connect: {
              user_role_id: userId,
            },
          },
          notification_title: notificationTitle,
          notification_description: notificationBody,
          notification_attachments: notificationAttachments,
          notificationacknowledgementoptionsinfo: {
            createMany: {
              data: options.map((option) => ({
                option_text: option,
              })),
            },
          },
          studentnotificationacknowledgementmappinginfo: {
            createMany: {
              data: studentIds.map((studentId) => ({
                student_id: studentId,
              })),
            },
          },
        },
      });

      return notification;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Reminder Notifications
  // ------------------------------------------------------------

  /**
   * Get an existing notification with its full audience so it can be resent.
   * Covers both student-specific (is_broadcast: false) and broadcast (is_broadcast: true).
   * Does NOT create any DB record.
   * @param {number} notificationId
   * @param {number} userId
   * @param {boolean} isSuperAdmin
   * @returns {Promise<{ notification: Object, tokens: string[] }>}
   */
  static async getNotificationForReminder(notificationId, userId, isSuperAdmin) {
    try {
      const notification = await prisma.notificationsinfo.findFirst({
        where: {
          notification_id: notificationId,
          ...(!isSuperAdmin && { sender_user_role_id: userId }),
        },
        select: {
          notification_id: true,
          notification_title: true,
          notification_body: true,
          is_broadcast: true,
          is_college_level: true,
          studentnotificationmappinginfo: {
            select: { student_id: true },
          },
          broadcastnotificationmappinginfo: {
            select: { course_id: true, branch_id: true, semester_id: true },
          },
        },
      });

      if (!notification) {
        throw new CustomError('Notification not found', 404);
      }

      let fcmTokens = [];

      if (!notification.is_broadcast) {
        // Student-specific: get tokens for the exact mapped students
        const studentIds = notification.studentnotificationmappinginfo.map((m) => m.student_id);
        fcmTokens = await UserNotificationService.getMultiStudentFcmToken(studentIds);
      } else if (notification.is_college_level) {
        // College-wide broadcast
        fcmTokens = await UserNotificationService.getMultiStudentFcmToken([], true);
      } else {
        // Group broadcast: re-use the original group mapping
        const groupIds = notification.broadcastnotificationmappinginfo.map((m) => ({
          courseId: m.course_id,
          branchId: m.branch_id,
          semesterId: m.semester_id,
        }));
        fcmTokens = await UserNotificationService.getStudentFcmTokenByGroup(groupIds);
      }

      const tokens = fcmTokens.map((t) => t.subscription_token).filter(Boolean);

      return { notification, tokens };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get an existing acknowledgement notification with its full audience so it can be resent.
   * Covers both direct and broadcast acknowledgement notifications.
   * Does NOT create any DB record.
   * @param {number} notificationId
   * @param {number} userId
   * @param {boolean} isSuperAdmin
   * @returns {Promise<{ notification: Object, tokens: string[] }>}
   */
  static async getAcknowledgementNotificationForReminder(notificationId, userId, isSuperAdmin) {
    try {
      const notification = await prisma.notificationacknowledgementinfo.findFirst({
        where: {
          notification_id: notificationId,
          ...(!isSuperAdmin && { user_role_id: userId }),
        },
        select: {
          notification_id: true,
          notification_title: true,
          notification_description: true,
          is_broadcast: true,
          is_college_level: true,
          studentnotificationacknowledgementmappinginfo: {
            select: { student_id: true },
          },
          broadcastMapping: {
            select: { course_id: true, branch_id: true, semester_id: true },
          },
        },
      });

      if (!notification) {
        throw new CustomError('Acknowledgement notification not found', 404);
      }

      let fcmTokens = [];

      if (!notification.is_broadcast) {
        // Direct: re-send to the same specific students
        const studentIds = notification.studentnotificationacknowledgementmappinginfo.map(
          (m) => m.student_id,
        );
        fcmTokens = await UserNotificationService.getMultiStudentFcmToken(studentIds);
      } else if (notification.is_college_level) {
        fcmTokens = await UserNotificationService.getMultiStudentFcmToken([], true);
      } else {
        const groupIds = notification.broadcastMapping.map((m) => ({
          courseId: m.course_id,
          branchId: m.branch_id,
          semesterId: m.semester_id,
        }));
        fcmTokens = await UserNotificationService.getStudentFcmTokenByGroup(groupIds);
      }

      const tokens = fcmTokens.map((t) => t.subscription_token).filter(Boolean);

      return { notification, tokens };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Create a broadcast acknowledgement notification
   * @param {Object} notificationData - The notification data
   * @returns {Promise<Object>} The created notification
   */
  static async createBroadcastAcknowledgementNotification(notificationData) {
    try {
      const {
        userId,
        notificationTitle,
        notificationBody,
        options: notificationOptions,
        isCollegeLevel,
        groupIds,
        notificationAttachments,
      } = notificationData;

      const notification = await prisma.notificationacknowledgementinfo.create({
        data: {
          userrolesinfo: {
            connect: {
              user_role_id: userId,
            },
          },
          notification_title: notificationTitle,
          notification_description: notificationBody,
          notification_attachments: notificationAttachments,
          notificationacknowledgementoptionsinfo: {
            createMany: {
              data: notificationOptions.map((option) => ({
                option_text: option,
              })),
            },
          },
          is_broadcast: true,
          is_college_level: isCollegeLevel,
          broadcastMapping: !isCollegeLevel
            ? {
                createMany: {
                  data: groupIds.map((groupId) => ({
                    course_id: groupId.courseId,
                    branch_id: groupId.branchId,
                    semester_id: groupId.semesterId,
                  })),
                },
              }
            : undefined,
        },
      });

      return notification;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
