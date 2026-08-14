import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { QuestionBankService } from '@/services/v1/users/QuestionBank.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class QuestionBankController {
  /**
   * Get stats from the question bank
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<Object>} The response object
   */
  static async handleGetStats(req, res, next) {
    try {
      const { userId, userTypeName, courseId, branchId } = req.user;

      const cacheKey = CACHE_KEYS.QUIZ.QUESTIONS_BANK.STATS(userId);

      const cachedResult = await RedisService.get(cacheKey);

      if (cachedResult) {
        return APIResponse.success(res, cachedResult, 'Stats fetched successfully');
      }

      const result = await QuestionBankService.getStats(userId, userTypeName, courseId, branchId);

      await RedisService.set(cacheKey, result);
      console.log(result);

      return APIResponse.success(res, result, 'Stats fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all questions from the question bank
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<Object>} The response object
   */
  static async handleGetAllQuestions(req, res, next) {
    try {
      const { userId, userTypeName, courseId, branchId } = req.user;

      const cacheKey = CACHE_KEYS.QUIZ.QUESTIONS_BANK.ALL_QUESTIONS(userId);

      const cachedResult = await RedisService.get(cacheKey);

      if (cachedResult) {
        return APIResponse.success(res, cachedResult, 'Questions fetched successfully');
      }

      const result = await QuestionBankService.getAllQuestions(
        userId,
        userTypeName,
        courseId,
        branchId,
      );

      // Cache the result
      await RedisService.set(cacheKey, result);

      return APIResponse.success(res, result, 'Questions fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  static async handleGetGeneralQuestions(req, res, next) {
    try {
      const { userId, userTypeName, courseId, branchId } = req.user;

      const result = await QuestionBankService.getGeneralQuestions(
        userId,
        userTypeName,
        courseId,
        branchId,
      );
      console.log(result);

      return APIResponse.success(res, result, 'Questions fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Add questions to the question bank
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<Object>} The response object
   */
  static async handlePostAddQuestions(req, res, next) {
    try {
      const userId = req.user.userId;
      const { subjectId, questions } = req.body;

      const result = await QuestionBankService.addQuestions(userId, { subjectId, questions });

      return APIResponse.success(res, result, 'Questions added successfully');
    } catch (error) {
      next(error);
    }
  }
}
