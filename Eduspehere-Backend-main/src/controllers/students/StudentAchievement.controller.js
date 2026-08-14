import { CACHE_KEYS, FILE_KEYS } from '@/utils/constants/app.constant.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { StudentAchievementService } from '@/services/v1/students/StudentAchievement.service.js';

export class StudentAchievementController {
  /**
   * Get all achievements by student id
   * Route: /api/v1/student/achievements/get-all-achievements
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   * @returns {Promise<Object>} - Response object
   */
  static async getAllAchievements(req, res) {
    try {
      const studentId = req.user.studentId || req.query.studentId || 0;

      const cacheKey = CACHE_KEYS.STUDENT.ACHIEVEMENTS_BY_STUDENT_ID(studentId);

      const cachedAchievements = await RedisService.get(cacheKey);

      if (cachedAchievements) {
        return APIResponse.success(res, cachedAchievements, 'Achievements fetched successfully');
      }

      const achievements = await StudentAchievementService.getAllAchievements(parseInt(studentId));

      await RedisService.set(cacheKey, achievements);

      return APIResponse.success(res, achievements, 'Achievements fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Add achievement
   * Route: /api/v1/student/achievements/add-achievement
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   * @returns {Promise<Object>} - Response object
   */
  static async addAchievement(req, res) {
    try {
      const studentId = req.user.studentId || req.query.studentId || 0;
      const { categoryId, title, description, issuingAuthority, startDate, endDate } = req.body;

      const { url } = req.files[FILE_KEYS.ACHIEVEMENT_IMAGE];

      const achievement = await StudentAchievementService.addAchievement({
        categoryId,
        studentId,
        title,
        description,
        issuingAuthority,
        startDate,
        endDate,
        url,
      });

      await RedisService.del(CACHE_KEYS.STUDENT.ACHIEVEMENTS_BY_STUDENT_ID(studentId));
      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_PORTFOLIO_OVERVIEW(studentId));

      return APIResponse.success(res, achievement, 'Achievement added successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Update achievement
   * Route: /api/v1/student/achievements/update-achievement
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   * @returns {Promise<Object>} - Response object
   */
  static async updateAchievement(req, res) {
    try {
      const studentId = req.user.studentId || req.query.studentId || 0;
      const {
        achievementId,
        categoryId,
        title,
        description,
        issuingAuthority,
        startDate,
        endDate,
      } = req.body;

      const achievement = await StudentAchievementService.updateAchievement({
        achievementId,
        categoryId,
        studentId,
        title,
        description,
        issuingAuthority,
        startDate,
        endDate,
      });

      await RedisService.del(CACHE_KEYS.STUDENT.ACHIEVEMENTS_BY_STUDENT_ID(studentId));

      return APIResponse.success(res, achievement, 'Achievement updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Remove achievement
   * Route: /api/v1/student/achievements/remove-achievement
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   * @returns {Promise<Object>} - Response object
   */
  static async removeAchievement(req, res) {
    try {
      const studentId = req.user.studentId || req.query.studentId || 0;
      const { achievementId } = req.body;

      const achievement = await StudentAchievementService.removeAchievement({
        achievementId,
        studentId,
      });

      await RedisService.del(CACHE_KEYS.STUDENT.ACHIEVEMENTS_BY_STUDENT_ID(studentId));
      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_PORTFOLIO_OVERVIEW(studentId));

      return APIResponse.success(res, achievement, 'Achievement removed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Update achievement image
   * Route: /api/v1/student/achievements/update-image
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   * @returns {Promise<Object>} - Response object
   */
  static async updateImage(req, res) {
    try {
      const { achievementId } = req.body;
      const { url } = req.files[FILE_KEYS.ACHIEVEMENT_IMAGE];

      const achievement = await StudentAchievementService.updateImage({ achievementId, url });
      await RedisService.del(CACHE_KEYS.STUDENT.ACHIEVEMENTS_BY_STUDENT_ID(achievement.student_id));

      return APIResponse.success(res, achievement, 'Achievement image updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
