import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class StudentNotificationService {
  /**
   * Get direct notifications for student
   * @param {number} studentId - Student ID
   * @returns {Promise<Array>} An array of notifications
   */
  static async getDirectNotifications(studentId) {
    try {
      const notifications = await prisma.studentnotificationmappinginfo.findMany({
        where: {
          student_id: studentId,
          is_deleted: false,
        },
        select: {
          mapping_id: true,
          created_at: true,
          notificationsinfo: {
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
                  user_image_src: true,
                },
              },
            },
          },
        },
        orderBy: {
          created_at: 'desc',
        },
      });
      return notifications;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get broadcast notifications for student
   * @param {number} studentId - Student ID
   * @returns {Promise<Array>} An array of notifications
   */
  static async getBroadcastNotifications(courseId, branchId, semesterId) {
    try {
      const notifications = await prisma.broadcastnotificationmappinginfo.findMany({
        where: {
          AND: [
            { OR: [{ course_id: 0 }, { course_id: courseId }] },
            { OR: [{ branch_id: 0 }, { branch_id: branchId }] },
            { OR: [{ semester_id: 0 }, { semester_id: semesterId }] },
            { NOT: { notificationsinfo: null } },
          ],
        },
        select: {
          mapping_id: true,
          notificationsinfo: {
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
                  user_image_src: true,
                },
              },
            },
          },
        },
        orderBy: {
          mapping_id: 'desc',
        },
      });

      return notifications.map((n) => ({
        mapping_id: n.mapping_id,
        notificationsinfo: { ...n.notificationsinfo },
      }));
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get college level notifications for student
   * @returns {Promise<Array>} An array of notifications
   */
  static async getCollegeLevelNotifications() {
    try {
      const notifications = await prisma.notificationsinfo.findMany({
        where: {
          is_college_level: true,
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
              user_image_src: true,
            },
          },
        },
        orderBy: {
          notification_id: 'desc',
        },
      });
      return notifications.map((n) => ({
        notificationsinfo: { ...n },
        created_at: n.created_at,
      }));
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get direct acknowledgement notifications for student
   * @param {number} studentId - Student ID
   * @returns {Promise<Array>} An array of notifications
   */
  static async getDirectAcknowledgementNotifications(studentId) {
    try {
      const notifications = await prisma.studentnotificationacknowledgementmappinginfo.findMany({
        where: {
          student_id: studentId,
        },
        select: {
          notification_id: true,
          created_at: true,
          is_acknowledged: true,
          notificationacknowledgementinfo: {
            select: {
              notification_id: true,
              notification_title: true,
              notification_description: true,
              created_at: true,
              notification_attachments: true,
              notificationacknowledgementoptionsinfo: {
                select: {
                  option_id: true,
                  option_text: true,
                },
              },
              studentnotificationresponsesackinfo: {
                select: {
                  response_id: true,
                  option_id: true,
                },
              },
              userrolesinfo: {
                select: {
                  user_role_id: true,
                  user_full_name: true,
                  user_image_src: true,
                },
              },
            },
          },
        },
        orderBy: {
          created_at: 'desc',
        },
      });
      return notifications.map((n) => ({
        id: n.notification_id,
        receivedAt: n.created_at,
        isAcknowledged:
          n.is_acknowledged ||
          !!n.notificationacknowledgementinfo.studentnotificationresponsesackinfo?.[0],
        title: n.notificationacknowledgementinfo.notification_title,
        description: n.notificationacknowledgementinfo.notification_description,
        createdAt: n.notificationacknowledgementinfo.created_at,
        attachments: n.notificationacknowledgementinfo?.notification_attachments,
        options: n.notificationacknowledgementinfo.notificationacknowledgementoptionsinfo.map(
          (o) => ({
            id: o.option_id,
            text: o.option_text,
          }),
        ),
        response:
          n.notificationacknowledgementinfo.studentnotificationresponsesackinfo?.[0] || null,
        sender: {
          id: n.notificationacknowledgementinfo.userrolesinfo.user_role_id,
          name: n.notificationacknowledgementinfo.userrolesinfo.user_full_name,
          image: n.notificationacknowledgementinfo.userrolesinfo.user_image_src,
        },
      }));
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get broadcast acknowledgement notifications for student
   * @param {number} courseId - Course ID
   * @param {number} branchId - Branch ID
   * @param {number} semesterId - Semester ID
   * @returns {Promise<Array>} An array of notifications
   */
  static async getBroadcastAcknowledgementNotifications(studentId, courseId, branchId, semesterId) {
    try {
      const notifications = await prisma.broadcastnotificationmappinginfo.findMany({
        where: {
          AND: [
            { OR: [{ course_id: 0 }, { course_id: courseId }] },
            { OR: [{ branch_id: 0 }, { branch_id: branchId }] },
            { OR: [{ semester_id: 0 }, { semester_id: semesterId }] },
            { NOT: { notificationsackinfo: null } },
          ],
        },
        select: {
          mapping_id: true,
          notificationsackinfo: {
            select: {
              notification_id: true,
              notification_title: true,
              notification_description: true,
              created_at: true,
              notification_attachments: true,
              notificationacknowledgementoptionsinfo: {
                select: {
                  option_id: true,
                  option_text: true,
                },
              },
              studentnotificationresponsesackinfo: {
                where: {
                  student_id: studentId,
                },
                select: {
                  response_id: true,
                  option_id: true,
                  student_id: true,
                },
              },
              userrolesinfo: {
                select: {
                  user_role_id: true,
                  user_full_name: true,
                  user_image_src: true,
                },
              },
            },
          },
        },
        orderBy: {
          mapping_id: 'desc',
        },
      });
      return notifications.map((n) => {
        const info = n.notificationsackinfo;

        return {
          id: info.notification_id,
          mappingId: n.mapping_id,
          title: info.notification_title,
          description: info.notification_description,
          createdAt: info.created_at,
          isAcknowledged: !!info.studentnotificationresponsesackinfo?.[0],
          attachments: info?.notification_attachments,
          options: info.notificationacknowledgementoptionsinfo.map((o) => ({
            id: o.option_id,
            text: o.option_text,
          })),
          response: info.studentnotificationresponsesackinfo?.[0] || null,
          sender: {
            id: info.userrolesinfo.user_role_id,
            name: info.userrolesinfo.user_full_name,
            image: info.userrolesinfo.user_image_src,
          },
        };
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get college level acknowledgement notifications for student
   * @returns {Promise<Array>} An array of notifications
   */
  static async getCollegeLevelAcknowledgementNotifications(studentId) {
    try {
      const notifications = await prisma.notificationacknowledgementinfo.findMany({
        where: {
          is_college_level: true,
        },
        select: {
          notification_id: true,
          notification_title: true,
          notification_description: true,
          created_at: true,
          notification_attachments: true,
          notificationacknowledgementoptionsinfo: {
            select: {
              option_id: true,
              option_text: true,
            },
          },
          studentnotificationresponsesackinfo: {
            where: {
              student_id: studentId,
            },
            select: {
              response_id: true,
              option_id: true,
            },
          },
          userrolesinfo: {
            select: {
              user_role_id: true,
              user_full_name: true,
              user_image_src: true,
            },
          },
        },
        orderBy: {
          notification_id: 'desc',
        },
      });
      return notifications.map((n) => ({
        id: n.notification_id,
        receivedAt: n.created_at,
        isAcknowledged: !!n.studentnotificationresponsesackinfo?.[0],
        title: n.notification_title,
        description: n.notification_description,
        createdAt: n.created_at,
        attachments: n.notification_attachments,
        options: n.notificationacknowledgementoptionsinfo.map((o) => ({
          id: o.option_id,
          text: o.option_text,
        })),
        response: n.studentnotificationresponsesackinfo?.[0] || null,
        sender: {
          id: n.userrolesinfo.user_role_id,
          name: n.userrolesinfo.user_full_name,
          image: n.userrolesinfo.user_image_src,
        },
      }));
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get unified notification summary for the dashboard
   * @param {number} studentId - Student ID
   * @param {number} courseId - Course ID
   * @param {number} branchId - Branch ID
   * @param {number} semesterId - Semester ID
   * @returns {Promise<Object>} Summary with inbox and actions
   */
  static async getNotificationSummary(studentId, courseId, branchId, semesterId) {
    try {
      const groupFilter = {
        AND: [
          { OR: [{ course_id: 0 }, { course_id: courseId }] },
          { OR: [{ branch_id: 0 }, { branch_id: branchId }] },
          { OR: [{ semester_id: 0 }, { semester_id: semesterId }] },
        ],
      };

      const [
        unreadDirectCount,
        directAckPendingCount,
        broadcastAckPendingCount,
        collegeLevelAckPendingCount,
        recentDirect,
        recentBroadcast,
        recentCollegeLevel,
        recentDirectAcks,
        recentBroadcastAcks,
        recentCollegeLevelAcks,
      ] = await Promise.all([
        // Unread direct plain-text notifications
        prisma.studentnotificationmappinginfo.count({
          where: { student_id: studentId, is_deleted: false, read_at: null },
        }),
        // Pending direct acknowledgements
        prisma.studentnotificationacknowledgementmappinginfo.count({
          where: {
            student_id: studentId,
            is_acknowledged: false,
            notificationacknowledgementinfo: {
              studentnotificationresponsesackinfo: { none: { student_id: studentId } },
            },
          },
        }),
        // Pending broadcast acknowledgements
        prisma.broadcastnotificationmappinginfo.count({
          where: {
            ...groupFilter,
            NOT: { notificationsackinfo: null },
            notificationsackinfo: {
              studentnotificationresponsesackinfo: { none: { student_id: studentId } },
            },
          },
        }),
        // Pending college-level acknowledgements
        prisma.notificationacknowledgementinfo.count({
          where: {
            is_college_level: true,
            studentnotificationresponsesackinfo: { none: { student_id: studentId } },
          },
        }),
        // Recent direct plain-text
        prisma.studentnotificationmappinginfo.findMany({
          where: { student_id: studentId, is_deleted: false },
          select: {
            read_at: true,
            created_at: true,
            notificationsinfo: {
              select: {
                notification_id: true,
                notification_title: true,
                notification_body: true,
                created_at: true,
                sender: { select: { user_full_name: true, user_image_src: true } },
              },
            },
          },
          orderBy: { created_at: 'desc' },
          take: 5,
        }),
        // Recent broadcast plain-text
        prisma.broadcastnotificationmappinginfo.findMany({
          where: { ...groupFilter, NOT: { notificationsinfo: null } },
          select: {
            mapping_id: true,
            notificationsinfo: {
              select: {
                notification_id: true,
                notification_title: true,
                notification_body: true,
                created_at: true,
                sender: { select: { user_full_name: true, user_image_src: true } },
              },
            },
          },
          orderBy: { mapping_id: 'desc' },
          take: 5,
        }),
        // Recent college-level plain-text
        prisma.notificationsinfo.findMany({
          where: { is_college_level: true },
          select: {
            notification_id: true,
            notification_title: true,
            notification_body: true,
            created_at: true,
            sender: { select: { user_full_name: true, user_image_src: true } },
          },
          orderBy: { notification_id: 'desc' },
          take: 5,
        }),
        // Recent direct acknowledgements
        prisma.studentnotificationacknowledgementmappinginfo.findMany({
          where: { student_id: studentId },
          select: {
            is_acknowledged: true,
            created_at: true,
            notificationacknowledgementinfo: {
              select: {
                notification_id: true,
                notification_title: true,
                notification_description: true,
                created_at: true,
                notificationacknowledgementoptionsinfo: {
                  select: { option_id: true, option_text: true },
                },
                studentnotificationresponsesackinfo: {
                  where: { student_id: studentId },
                  select: { response_id: true, option_id: true },
                },
                userrolesinfo: { select: { user_full_name: true, user_image_src: true } },
              },
            },
          },
          orderBy: { created_at: 'desc' },
          take: 5,
        }),
        // Recent broadcast acknowledgements
        prisma.broadcastnotificationmappinginfo.findMany({
          where: { ...groupFilter, NOT: { notificationsackinfo: null } },
          select: {
            mapping_id: true,
            notificationsackinfo: {
              select: {
                notification_id: true,
                notification_title: true,
                notification_description: true,
                created_at: true,
                notificationacknowledgementoptionsinfo: {
                  select: { option_id: true, option_text: true },
                },
                studentnotificationresponsesackinfo: {
                  where: { student_id: studentId },
                  select: { response_id: true, option_id: true },
                },
                userrolesinfo: { select: { user_full_name: true, user_image_src: true } },
              },
            },
          },
          orderBy: { mapping_id: 'desc' },
          take: 5,
        }),
        // Recent college-level acknowledgements
        prisma.notificationacknowledgementinfo.findMany({
          where: { is_college_level: true },
          select: {
            notification_id: true,
            notification_title: true,
            notification_description: true,
            created_at: true,
            notificationacknowledgementoptionsinfo: {
              select: { option_id: true, option_text: true },
            },
            studentnotificationresponsesackinfo: {
              where: { student_id: studentId },
              select: { response_id: true, option_id: true },
            },
            userrolesinfo: { select: { user_full_name: true, user_image_src: true } },
          },
          orderBy: { notification_id: 'desc' },
          take: 5,
        }),
      ]);

      const inboxItems = [
        ...recentDirect.map((n) => ({
          id: n.notificationsinfo.notification_id,
          title: n.notificationsinfo.notification_title,
          body: n.notificationsinfo.notification_body,
          createdAt: n.notificationsinfo.created_at,
          isRead: !!n.read_at,
          scope: 'direct',
          sender: {
            name: n.notificationsinfo.sender?.user_full_name,
            image: n.notificationsinfo.sender?.user_image_src,
          },
        })),
        ...recentBroadcast.map((n) => ({
          id: n.notificationsinfo.notification_id,
          title: n.notificationsinfo.notification_title,
          body: n.notificationsinfo.notification_body,
          createdAt: n.notificationsinfo.created_at,
          isRead: true,
          scope: 'group',
          sender: {
            name: n.notificationsinfo.sender?.user_full_name,
            image: n.notificationsinfo.sender?.user_image_src,
          },
        })),
        ...recentCollegeLevel.map((n) => ({
          id: n.notification_id,
          title: n.notification_title,
          body: n.notification_body,
          createdAt: n.created_at,
          isRead: true,
          scope: 'college',
          sender: {
            name: n.sender?.user_full_name,
            image: n.sender?.user_image_src,
          },
        })),
      ]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5);

      const actionItems = [
        ...recentDirectAcks.map((n) => ({
          id: n.notificationacknowledgementinfo.notification_id,
          title: n.notificationacknowledgementinfo.notification_title,
          description: n.notificationacknowledgementinfo.notification_description,
          createdAt: n.notificationacknowledgementinfo.created_at,
          isAcknowledged:
            n.is_acknowledged ||
            !!n.notificationacknowledgementinfo.studentnotificationresponsesackinfo?.[0],
          scope: 'direct',
          options: n.notificationacknowledgementinfo.notificationacknowledgementoptionsinfo.map(
            (o) => ({
              id: o.option_id,
              text: o.option_text,
            }),
          ),
          response:
            n.notificationacknowledgementinfo.studentnotificationresponsesackinfo?.[0] || null,
          sender: {
            name: n.notificationacknowledgementinfo.userrolesinfo?.user_full_name,
            image: n.notificationacknowledgementinfo.userrolesinfo?.user_image_src,
          },
        })),
        ...recentBroadcastAcks.map((n) => ({
          id: n.notificationsackinfo.notification_id,
          title: n.notificationsackinfo.notification_title,
          description: n.notificationsackinfo.notification_description,
          createdAt: n.notificationsackinfo.created_at,
          isAcknowledged: !!n.notificationsackinfo.studentnotificationresponsesackinfo?.[0],
          scope: 'group',
          options: n.notificationsackinfo.notificationacknowledgementoptionsinfo.map((o) => ({
            id: o.option_id,
            text: o.option_text,
          })),
          response: n.notificationsackinfo.studentnotificationresponsesackinfo?.[0] || null,
          sender: {
            name: n.notificationsackinfo.userrolesinfo?.user_full_name,
            image: n.notificationsackinfo.userrolesinfo?.user_image_src,
          },
        })),
        ...recentCollegeLevelAcks.map((n) => ({
          id: n.notification_id,
          title: n.notification_title,
          description: n.notification_description,
          createdAt: n.created_at,
          isAcknowledged: !!n.studentnotificationresponsesackinfo?.[0],
          scope: 'college',
          options: n.notificationacknowledgementoptionsinfo.map((o) => ({
            id: o.option_id,
            text: o.option_text,
          })),
          response: n.studentnotificationresponsesackinfo?.[0] || null,
          sender: {
            name: n.userrolesinfo?.user_full_name,
            image: n.userrolesinfo?.user_image_src,
          },
        })),
      ]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5);

      return {
        inbox: {
          unread: unreadDirectCount,
          recent: inboxItems,
        },
        actions: {
          pending: directAckPendingCount + broadcastAckPendingCount + collegeLevelAckPendingCount,
          recent: actionItems,
        },
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all notifications for a student in a single round-trip.
   *
   * Runs all 6 queries in parallel via Promise.all and returns a structured
   * object so the client only needs one HTTP call instead of six.
   *
   * @param {number} studentId
   * @param {number} courseId
   * @param {number} branchId
   * @param {number} semesterId
   * @returns {Promise<{ inbox: { direct, group, college }, acknowledgements: { direct, group, college } }>}
   */
  static async getAllNotifications(studentId, courseId, branchId, semesterId) {
    try {
      const [direct, group, college, ackDirect, ackGroup, ackCollege] = await Promise.all([
        StudentNotificationService.getDirectNotifications(studentId),
        StudentNotificationService.getBroadcastNotifications(courseId, branchId, semesterId),
        StudentNotificationService.getCollegeLevelNotifications(),
        StudentNotificationService.getDirectAcknowledgementNotifications(studentId),
        StudentNotificationService.getBroadcastAcknowledgementNotifications(
          studentId,
          courseId,
          branchId,
          semesterId,
        ),
        StudentNotificationService.getCollegeLevelAcknowledgementNotifications(studentId),
      ]);

      return {
        inbox: { direct, group, college },
        acknowledgements: { direct: ackDirect, group: ackGroup, college: ackCollege },
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Create acknowledgement response for student
   * @param {number} studentId - Student ID
   * @param {number} optionId - Option ID
   * @returns {Promise<Object>} The created response
   */
  static async createAcknowledgementResponse(studentId, optionId, notificationId) {
    try {
      const response = await prisma.studentnotificationresponsesackinfo.create({
        data: {
          student_id: studentId,
          option_id: optionId,
          notification_id: notificationId,
        },
      });
      return response;
    } catch (error) {
      if (error.code === 'P2002') {
        throw new CustomError('You have already responded to this notification', 400);
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
