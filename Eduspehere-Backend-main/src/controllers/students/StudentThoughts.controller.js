import config from '@/config/app.config.js';
import { pushNotificationJob } from '@/queues/jobs/queue.job.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { NotificationService } from '@/services/core/Notification.service.js';
import {
  sendCustomTelegramMessage,
  sendErrorTelegramMessage,
} from '@/services/core/notifier.service.js';
import { RedisService } from '@/services/core/Redis.service.js';
import StudentThoughtsService from '@/services/v1/students/StudentThoughts.service.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import {
  CACHE_KEYS,
  NOTIFICATION_URLS,
  PRIORITY_TYPES,
  PUSH_NOTIFICATION_TYPES,
} from '@/utils/constants/app.constant.js';

export default class StudentThoughtsController {
  /**
   * Get all student thoughts
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getAllMyThoughts(req, res, next) {
    try {
      const { studentId } = req.student;
      const cacheKey = CACHE_KEYS.THOUGHTS.MY_THOUGHTS(studentId);
      const cachedData = await RedisService.get(cacheKey);
      if (cachedData) {
        return APIResponse.success(res, cachedData, 'Thoughts fetched successfully');
      }
      const thoughts = await StudentThoughtsService.getAllStudentThoughts(studentId);
      await RedisService.set(cacheKey, thoughts, config.REDIS.TTL.HOUR_1);
      return APIResponse.success(res, thoughts, 'Thoughts fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create a new student thought
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async createThought(req, res, next) {
    try {
      const { studentId } = req.student;
      const { thoughtText } = req.body;
      const thought = await StudentThoughtsService.createThought(studentId, thoughtText);

      // Invalidate cache
      const cacheKey = CACHE_KEYS.THOUGHTS.MY_THOUGHTS(studentId);
      await RedisService.del(cacheKey);

      await sendCustomTelegramMessage({
        message: 'A New Thought Has Been Added',
        body: thought,
      });

      return APIResponse.success(res, thought, 'Thought created successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete a student thought
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async deleteThought(req, res, next) {
    try {
      const { studentId } = req.student;
      const { thoughtId } = req.body;
      const thought = await StudentThoughtsService.deleteThought(studentId, thoughtId);

      // Invalidate cache. Bust the wall cache too — the thought may have been
      // featured and the soft delete (deleted_at) excludes it from the feed.
      await Promise.all([
        RedisService.del(CACHE_KEYS.THOUGHTS.MY_THOUGHTS(studentId)),
        RedisService.del(CACHE_KEYS.CAMPUS_WALL.THOUGHTS),
      ]);

      return APIResponse.success(res, thought, 'Thought deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  // --------------------------------------------
  // User Accessible Routes
  // --------------------------------------------

  /**
   * Get recent thoughts
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getRecentThoughts(req, res, next) {
    try {
      const { courseId, branchId, isFirstYearFaculty, userTypeId } = req.user;
      const isSuperAdmin = userTypeId === 1;
      const thoughts = await StudentThoughtsService.getRecentThoughts(
        courseId,
        branchId,
        isFirstYearFaculty,
        isSuperAdmin,
      );
      return APIResponse.success(res, thoughts, 'Thoughts fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all student thoughts
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getStudentSpecificThoughts(req, res, next) {
    try {
      const { studentId } = req.params;
      const cacheKey = CACHE_KEYS.THOUGHTS.STUDENT_THOUGHTS_BY_STUDENT_ID(studentId);
      const cachedData = await RedisService.get(cacheKey);
      if (cachedData) {
        return APIResponse.success(res, cachedData, 'Thoughts fetched successfully');
      }
      const thoughts = await StudentThoughtsService.getStudentThoughtsByStudentId(studentId);
      await RedisService.set(cacheKey, thoughts, config.REDIS.TTL.HOUR_1);

      return APIResponse.success(res, thoughts, 'Thoughts fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Toggle the featured flag on a thought (admin action).
   * @param {Object} req
   * @param {Object} res
   * @param {Function} next
   * @returns {Promise<void>}
   */
  static async toggleFeatured(req, res, next) {
    try {
      const { userId } = req.user;
      const thoughtId = Number(req.params.thoughtId);
      const { isFeatured } = req.body;

      const result = await StudentThoughtsService.setFeaturedStatus(thoughtId, userId, isFeatured);

      await RedisService.del(CACHE_KEYS.CAMPUS_WALL.THOUGHTS);

      if (isFeatured) {
        await NotificationService.sendThoughtFeaturedNotification({
          studentId: result.student_id,
          studentName: result.studentinfo?.student_full_name,
          thoughtText: result.thought_text,
          senderUserId: userId,
        });
      }

      return APIResponse.success(
        res,
        result,
        isFeatured ? 'Thought featured on Campus Wall' : 'Thought removed from Campus Wall',
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create a new student thought
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async createRemark(req, res, next) {
    try {
      const { userId } = req.user;
      const { thoughtId, studentId, remark } = req.body;
      const result = await StudentThoughtsService.createRemark(userId, thoughtId, remark);

      try {
        const studentFcmToken = await UserNotificationService.getStudentFcmToken(studentId);
        const tokens = studentFcmToken.map((token) => token.subscription_token);
        const notification = {
          title: '💬New Remark on Your Insight',
          body: `Remark: ${remark}`,
          data: {
            url: NOTIFICATION_URLS.THOUGHTS,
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

      // Invalidate cache
      const cacheKey = CACHE_KEYS.THOUGHTS.MY_THOUGHTS(studentId);
      const cacheKey2 = CACHE_KEYS.THOUGHTS.STUDENT_THOUGHTS_BY_STUDENT_ID(studentId);
      await RedisService.del(cacheKey);
      await RedisService.del(cacheKey2);

      return APIResponse.success(res, result, 'Remark created successfully');
    } catch (error) {
      next(error);
    }
  }
}
