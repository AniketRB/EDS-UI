import config from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { QuizAnalyticsService } from '@/services/v1/users/QuizAnalytics.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';
import Redis from 'ioredis';

export class QuizAnalyticsController {
  static hasAttempted = (studentId, performers) => {
    return performers.some((performer) => performer.student_id === studentId);
  };

  /**
   * Get Stats
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<Object>} The stats data
   */
  static getStats = async (req, res, next) => {
    try {
      const { quizId } = req.params;
      const stats = await QuizAnalyticsService.getStats(quizId);
      return APIResponse.success(res, stats, 'Stats fetched successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get Top Performers
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<Object>} The top performers data
   */
  static getTopPerformers = async (req, res, next) => {
    try {
      const { quizId } = req.params;
      const studentId = req?.student?.studentId;
      const limit = parseInt(req.query.limit) || 1000;
      const cacheKey = CACHE_KEYS.QUIZ.ANALYTICS.TOP_PERFORMER_BY_QUIZ(quizId);

      const cachedTopPerformers = await RedisService.get(cacheKey);
      if (cachedTopPerformers) {
        // If studentId is part of the cachedTopPerformers, return it
        if (studentId) {
          if (this.hasAttempted(studentId, cachedTopPerformers)) {
            return APIResponse.success(
              res,
              cachedTopPerformers,
              'Top performers fetched successfully',
            );
          } else {
            return APIResponse.error(res, 'You have not attempted this quiz');
          }
        }
        return APIResponse.success(res, cachedTopPerformers, 'Top performers fetched successfully');
      }
      const topPerformers = await QuizAnalyticsService.getTopPerformers(quizId, limit);
      if (studentId) {
        if (this.hasAttempted(studentId, topPerformers)) {
          await RedisService.set(cacheKey, topPerformers, config.REDIS.TTL.DAY_1);
          return APIResponse.success(res, topPerformers, 'Top performers fetched successfully');
        } else {
          return APIResponse.error(res, 'You have not attempted this quiz');
        }
      }
      await RedisService.set(cacheKey, topPerformers, config.REDIS.TTL.DAY_1);
      return APIResponse.success(res, topPerformers, 'Top performers fetched successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get Grouped by Score
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<Object>} The quiz analytics data
   */
  static getGroupedByScore = async (req, res, next) => {
    try {
      const { quizId } = req.params;
      const cacheKey = CACHE_KEYS.QUIZ.ANALYTICS.GROUPED_BY_SCORE_BY_QUIZ(quizId);

      const cachedGroupedByScore = await RedisService.get(cacheKey);
      if (cachedGroupedByScore) {
        return APIResponse.success(
          res,
          cachedGroupedByScore,
          'Grouped by score fetched successfully',
        );
      }
      const groupedByScore = await QuizAnalyticsService.getGroupedByScore(quizId);
      await RedisService.set(cacheKey, groupedByScore, config.REDIS.TTL.DAY_1);
      return APIResponse.success(res, groupedByScore, 'Grouped by score fetched successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get Pass Fail
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<Object>} The quiz analytics data
   */
  static getPassFail = async (req, res, next) => {
    try {
      const { quizId } = req.params;
      const cacheKey = CACHE_KEYS.QUIZ.ANALYTICS.PASS_FAIL_BY_QUIZ(quizId);

      const cachedData = await RedisService.get(cacheKey);
      if (cachedData) {
        return APIResponse.success(res, cachedData, 'Pass fail fetched successfully');
      }
      const passFail = await QuizAnalyticsService.getPassFail(quizId);
      await RedisService.set(cacheKey, passFail, config.REDIS.TTL.DAY_1);
      return APIResponse.success(res, passFail, 'Pass fail fetched successfully');
    } catch (error) {
      next(error);
    }
  };

  static getQuestionsDifficulty = async (req, res, next) => {
    try {
      const { quizId } = req.params;
      const cacheKey = CACHE_KEYS.QUIZ.ANALYTICS.QUESTIONS_DIFFICULTY_BY_QUIZ(quizId);

      const cachedData = await RedisService.get(cacheKey);
      if (cachedData) {
        return APIResponse.success(res, cachedData, 'Questions difficulty fetched successfully');
      }
      const questionsDifficulty = await QuizAnalyticsService.getQuestionsDifficulty(quizId);
      await RedisService.set(cacheKey, questionsDifficulty, config.REDIS.TTL.DAY_1);
      return APIResponse.success(
        res,
        questionsDifficulty,
        'Questions difficulty fetched successfully',
      );
    } catch (error) {
      next(error);
    }
  };
}
