import { pushNotificationJob } from '@/queues/jobs/queue.job.js';
import { APIResponse, CustomError } from '@/services/core/CustomResponse.js';
import { NotificationService } from '@/services/core/Notification.service.js';
import { sendErrorTelegramMessage } from '@/services/core/notifier.service.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { GrowthMeterService } from '@/services/v1/users/GrowthMeter.service.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import {
  CACHE_KEYS,
  NOTIFICATION_URLS,
  PRIORITY_TYPES,
  PUSH_NOTIFICATION_TYPES,
} from '@/utils/constants/app.constant.js';

/**
 * Drop both leaderboard cache buckets for a given student's class — global
 * (everyone above threshold) and class-scoped. Called after every timeline
 * write so faculty edits show up on the wall immediately instead of waiting
 * for the 15 min TTL.
 */
const bustLeaderboardCaches = async ({ student_course_id, branch_id, semester_id } = {}) => {
  if (student_course_id === undefined || branch_id === undefined || semester_id === undefined) {
    await RedisService.del(CACHE_KEYS.CAMPUS_WALL.LEADERBOARD);
    return;
  }
  await Promise.all([
    RedisService.del(CACHE_KEYS.CAMPUS_WALL.LEADERBOARD),
    RedisService.del(
      CACHE_KEYS.CAMPUS_WALL.LEADERBOARD_BY_CLASS(student_course_id, branch_id, semester_id),
    ),
  ]);
};

export class GrowthMeterController {
  /**
   * Get Student Timeline
   * Method: GET
   * Parameters:
   * - studentId: number
   */
  static async getStudentTimeline(req, res, next) {
    try {
      const studentId = req.params.studentId || req.user.studentId;

      const timeline = await GrowthMeterService.getTimeline(studentId);
      return APIResponse.success(res, timeline, 'Student timeline fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Post Student Growth Meter
   * Method: POST
   * Parameters:
   * - studentId: number
   * - value: number
   * - remarks: string
   */
  static async postStudentGrowthMeter(req, res, next) {
    try {
      const { studentId } = req.params;
      const { growthMeter, remarks } = req.body;
      const { userId } = req.user;

      const growthMeterValue = parseFloat(growthMeter);
      if (growthMeterValue < 0 || growthMeterValue > 5) {
        throw new CustomError('Invalid growth meter value', 400);
      }

      const timeline = await GrowthMeterService.postStudentGrowthMeter(
        studentId,
        growthMeterValue,
        remarks,
        userId,
      );

      await bustLeaderboardCaches(timeline.student);

      const payload = {
        studentName: timeline.student.student_full_name,
        value: growthMeterValue,
        remarks,
        token: timeline.student.subscription_token,
      };

      await NotificationService.sendGrowthMeterNotification(payload);

      return APIResponse.success(res, timeline, 'Student growth meter updated successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Put Student Growth Meter
   * Method: PUT
   * Parameters:
   * - studentId: number
   * - value: number
   * - remarks: string
   */
  static async putStudentGrowthMeter(req, res, next) {
    try {
      const { studentId } = req.params;
      const { meterId, growthMeter, remarks } = req.body;
      const { userId } = req.user;

      const growthMeterValue = parseFloat(growthMeter);
      if (growthMeterValue < 0 || growthMeterValue > 5) {
        throw new CustomError('Invalid growth meter value', 400);
      }

      const timeline = await GrowthMeterService.putStudentGrowthMeter(
        meterId,
        studentId,
        growthMeterValue,
        remarks,
        userId,
      );

      await bustLeaderboardCaches(timeline.student);

      try {
        const studentFcmToken = await UserNotificationService.getStudentFcmToken(studentId);
        const tokens = studentFcmToken.map((token) => token.subscription_token);
        const notification = {
          title: 'Growth Meter Updated',
          body: `Your growth meter has been updated to ${growthMeterValue} with remarks: ${remarks}`,
          data: {
            url: NOTIFICATION_URLS.GROWTH_METER,
          },
        };
        await pushNotificationJob({
          tokens,
          message: notification,
          type: PUSH_NOTIFICATION_TYPES.SINGLE,
          priority: PRIORITY_TYPES.NORMAL,
        });
      } catch (error) {
        await sendErrorTelegramMessage(error);
      }

      return APIResponse.success(res, timeline, 'Student growth meter updated successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete Student Growth Meter
   * Method: DELETE
   * Parameters:
   * - studentId: number
   * - meterId: number
   */
  static async deleteStudentGrowthMeter(req, res, next) {
    try {
      const { studentId } = req.params;
      const { meterId } = req.body;
      const timeline = await GrowthMeterService.deleteStudentGrowthMeter(studentId, meterId);
      await bustLeaderboardCaches(timeline.student);
      return APIResponse.success(res, timeline, 'Student growth meter deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
