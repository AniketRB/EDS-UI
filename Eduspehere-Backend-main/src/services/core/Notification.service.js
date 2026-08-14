import { pushNotificationJob } from '@/queues/jobs/queue.job.js';
import {
  NOTIFICATION_URLS,
  PRIORITY_TYPES,
  PUSH_NOTIFICATION_TYPES,
} from '@/utils/constants/app.constant.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import { sendErrorTelegramMessage } from './notifier.service.js';

const truncate = (text, max = 120) => (text && text.length > max ? `${text.slice(0, max)}…` : text);

export class NotificationService {
  /**
   * Resolve the FCM subscription tokens for a student. Returns an empty array
   * if the student has no registered devices. Centralised so each domain
   * notification method can stay focused on the payload.
   * @param {number} studentId
   * @returns {Promise<string[]>}
   */
  static async getStudentPushTokens(studentId) {
    const records = await UserNotificationService.getStudentFcmToken(studentId);
    return (records || []).map((r) => r.subscription_token).filter(Boolean);
  }

  /**
   * @description Send growth meter notification
   * @param {Object} payload - The payload to send
   * @param {string} payload.studentName - The student name
   * @param {number} payload.value - The growth meter value
   * @param {string} payload.remarks - The growth meter remarks
   * @param {string} payload.token - The token to send the notification to
   * @returns {Promise<void>}
   */
  static async sendGrowthMeterNotification(payload) {
    try {
      const { studentName, value, remarks, token } = payload;

      const message = {
        title: '📈 Growth Meter Update',
        body: `Hey ${studentName}! Your growth meter just got updated to ${value} 🌟. ${remarks}`,
        data: {
          url: NOTIFICATION_URLS.GROWTH_METER,
        },
      };

      if (token) {
        await pushNotificationJob({
          message: message,
          tokens: token,
          type: 'single',
          priority: 'high', // Growth meter updates are high priority
        });
      }
    } catch (error) {
      await sendErrorTelegramMessage(error);
    }
  }

  /**
   * Fire both notifications triggered by a Campus Wall feature event:
   *   - a 1:1 to the author of the thought,
   *   - a college-wide broadcast announcing the new voice on the wall.
   *
   * Each side runs independently via `Promise.allSettled` so one failure does
   * not suppress the other; failures are reported to telegram and swallowed.
   *
   * @param {Object} payload
   * @param {number} payload.studentId    - Author of the thought
   * @param {string} payload.studentName  - For the broadcast attribution line
   * @param {string} payload.thoughtText  - For both notification bodies
   * @param {number} payload.senderUserId - Admin who featured it (inbox sender)
   * @returns {Promise<void>}
   */
  static async sendThoughtFeaturedNotification({
    studentId,
    studentName,
    thoughtText,
    senderUserId,
  }) {
    const truncated = `"${truncate(thoughtText)}"`;

    const notifyAuthor = async () => {
      const title = '⭐ Your thought made the Campus Wall';
      await UserNotificationService.createStudentSpecificNotification({
        userId: senderUserId,
        notificationTitle: title,
        notificationBody: truncated,
        studentIds: [studentId],
      });
      const tokens = await this.getStudentPushTokens(studentId);
      if (tokens.length === 0) return;
      await pushNotificationJob({
        tokens,
        message: {
          title,
          body: truncated,
          data: { url: NOTIFICATION_URLS.CAMPUS_WALL },
        },
        type: PUSH_NOTIFICATION_TYPES.SINGLE,
        priority: PRIORITY_TYPES.NORMAL,
      });
    };

    const broadcastToCampus = async () => {
      const title = '📣 New voice on the Campus Wall';
      const body = studentName ? `${studentName}: ${truncated}` : truncated;

      await UserNotificationService.createBroadcastNotification({
        userId: senderUserId,
        notificationTitle: title,
        notificationBody: body,
        isCollegeLevel: true,
      });

      const fcmTokens = await UserNotificationService.getMultiStudentFcmToken([], true);
      const tokens = (fcmTokens || []).map((t) => t.subscription_token).filter(Boolean);
      if (tokens.length === 0) return;

      await pushNotificationJob({
        tokens,
        message: {
          title,
          body,
          data: { url: NOTIFICATION_URLS.CAMPUS_WALL },
        },
        type: PUSH_NOTIFICATION_TYPES.BROADCAST,
        priority: PRIORITY_TYPES.HIGH,
      });
    };

    const results = await Promise.allSettled([notifyAuthor(), broadcastToCampus()]);
    for (const r of results) {
      if (r.status === 'rejected') {
        await sendErrorTelegramMessage(r.reason);
      }
    }
  }
}
