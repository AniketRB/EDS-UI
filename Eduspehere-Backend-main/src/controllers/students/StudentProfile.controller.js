import config from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { StudentProfileService } from '@/services/v1/students/StudentProfile.service.js';
import { CACHE_KEYS, FILE_KEYS } from '@/utils/constants/app.constant.js';

export class StudentProfileController {
  /**
   * Get Student Profile
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async getStudentProfile(req, res) {
    try {
      const studentId =
        req.user.studentId || req.body.studentId || req.params.studentId || req.query.studentId;

      const cacheKey = CACHE_KEYS.PROFILE.STUDENT_PROFILE_BY_ID(studentId);
      const cachedStudentProfile = await RedisService.get(cacheKey);

      if (cachedStudentProfile) {
        return APIResponse.success(
          res,
          cachedStudentProfile,
          'Student profile fetched successfully',
        );
      }

      const student = await StudentProfileService.getStudentProfile(parseInt(studentId));

      await RedisService.set(cacheKey, student, config.REDIS.TTL.DAY_1);

      return APIResponse.success(res, student, 'Student profile fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Update Student Personal Info
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async updateStudentPersonalInfo(req, res) {
    try {
      const studentId = req.user.studentId;
      const { fullName, fatherName, motherName, dateOfBirth, gender, universityId } = req.body;

      const student = await StudentProfileService.updateStudentPersonalInfo({
        studentId,
        fullName,
        fatherName,
        motherName,
        dateOfBirth,
        gender,
        universityId,
      });

      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_PROFILE_BY_ID(studentId));

      return APIResponse.success(res, student, 'Student profile updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Update Student Contact Info
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async updateStudentContactInfo(req, res) {
    try {
      const studentId = req.user.studentId;
      const { email, phoneNumber, alternatePhoneNumber, address, cityId } = req.body;

      const student = await StudentProfileService.updateStudentContactInfo({
        studentId,
        email,
        phoneNumber,
        alternatePhoneNumber,
        address,
        cityId,
      });

      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_PROFILE_BY_ID(studentId));

      return APIResponse.success(res, student, 'Student contact info updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Update Student Academic Info
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async updateStudentAcademicInfo(req, res) {
    try {
      const studentId = req.user.studentId;
      const { semesterId, admissionYear } = req.body;

      const student = await StudentProfileService.updateStudentAcademicInfo({
        studentId,
        semesterId,
        admissionYear,
      });

      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_PROFILE_BY_ID(studentId));

      return APIResponse.success(res, student, 'Student academic info updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Update Student Career Info
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async updateStudentCareerInfo(req, res) {
    try {
      const studentId = req.user.studentId;
      const { careerType, careerGoal, studentAbout } = req.body;

      const student = await StudentProfileService.updateStudentCareerInfo({
        studentId,
        careerType,
        careerGoal,
        studentAbout,
      });

      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_PROFILE_BY_ID(studentId));

      return APIResponse.success(res, student, 'Student career info updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Update Student Profile Image
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async updateStudentProfileImage(req, res) {
    try {
      const studentId = req.user.studentId;
      const { url } = req.files[FILE_KEYS.PROFILE_IMAGE];

      const student = await StudentProfileService.updateStudentProfileImage({
        studentId,
        url,
      });

      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_PROFILE_BY_ID(studentId));
      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_DASHBOARD_OVERVIEW(studentId));

      return APIResponse.success(res, url, 'Profile image updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  // ============================================
  // Optimized Dashboard API Methods (New)
  // ============================================

  /**
   * Get Student Dashboard Overview (Optimized)
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async getStudentDashboardOverview(req, res) {
    try {
      const studentId =
        req.user.studentId || req.body.studentId || req.params.studentId || req.query.studentId;

      const cacheKey = CACHE_KEYS.PROFILE.STUDENT_DASHBOARD_OVERVIEW(studentId);
      const cachedData = await RedisService.get(cacheKey);

      if (cachedData) {
        return APIResponse.success(res, cachedData, 'Dashboard overview fetched from cache');
      }

      const overviewData = await StudentProfileService.getStudentDashboardOverview(
        parseInt(studentId),
      );

      // Cache for 1 hour
      await RedisService.set(cacheKey, overviewData, config.REDIS.TTL.HOUR_1);

      return APIResponse.success(res, overviewData, 'Dashboard overview fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get Student Recent Activities (Optimized)
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async getStudentRecentActivities(req, res) {
    try {
      const studentId =
        req.user.studentId || req.body.studentId || req.params.studentId || req.query.studentId;

      const { limit = 10, offset = 0 } = req.query;

      const cacheKey = `${CACHE_KEYS.PROFILE.STUDENT_RECENT_ACTIVITIES(studentId)}:${limit}:${offset}`;
      const cachedData = await RedisService.get(cacheKey);

      if (cachedData) {
        return APIResponse.success(res, cachedData, 'Recent activities fetched from cache');
      }

      const activities = await StudentProfileService.getStudentRecentActivities(
        parseInt(studentId),
        { limit: parseInt(limit), offset: parseInt(offset) },
      );

      // Cache for 30 minutes
      await RedisService.set(cacheKey, activities, 30 * 60);

      return APIResponse.success(res, activities, 'Recent activities fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get Student Portfolio Overview
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async getStudentPortfolioOverview(req, res) {
    try {
      const studentId =
        req.user.studentId || req.body.studentId || req.params.studentId || req.query.studentId;

      const cacheKey = CACHE_KEYS.PROFILE.STUDENT_PORTFOLIO_OVERVIEW(studentId);
      const cachedData = await RedisService.get(cacheKey);

      if (cachedData) {
        return APIResponse.success(res, cachedData, 'Portfolio overview fetched from cache');
      }

      const portfolioData = await StudentProfileService.getStudentPortfolioOverview(
        parseInt(studentId),
      );

      // Cache for 2 hours since portfolio data doesn't change frequently
      await RedisService.set(cacheKey, portfolioData, config.REDIS.TTL.HOUR_2);

      return APIResponse.success(res, portfolioData, 'Portfolio overview fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
