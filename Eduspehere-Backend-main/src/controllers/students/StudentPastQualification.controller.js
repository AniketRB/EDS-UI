import config from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { StudentPastQualificationService } from '@/services/v1/students/StudentPastQualification.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class StudentPastQualificationController {
  /**
   * Get all past qualifications
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async getAllPastQualifications(req, res) {
    try {
      const studentId =
        req.user.studentId || req.body.studentId || req.params.studentId || req.query.studentId;

      const cacheKey = CACHE_KEYS.STUDENT.PAST_QUALIFICATIONS_BY_STUDENT_ID(studentId);

      const cachedPastQualifications = await RedisService.get(cacheKey);

      if (cachedPastQualifications) {
        return APIResponse.success(
          res,
          cachedPastQualifications,
          'Past qualifications fetched successfully',
        );
      }

      const pastQualifications =
        await StudentPastQualificationService.getAllPastQualifications(studentId);

      await RedisService.set(cacheKey, pastQualifications, config.REDIS.TTL.DAY_1);

      return APIResponse.success(
        res,
        pastQualifications,
        'Past qualifications fetched successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Add past qualification
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async addPastQualification(req, res) {
    try {
      const studentId = req.user.studentId;
      const { qualificationTypeId, schoolName, percentage, passingYear, gradeType } = req.body;

      const pastQualification = await StudentPastQualificationService.addPastQualification({
        studentId,
        qualificationTypeId,
        schoolName,
        percentage,
        passingYear,
        gradeType,
      });

      await RedisService.del(CACHE_KEYS.STUDENT.PAST_QUALIFICATIONS_BY_STUDENT_ID(studentId));
      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_DASHBOARD_OVERVIEW(studentId));

      return APIResponse.success(res, pastQualification, 'Past qualification added successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Update past qualification
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async updatePastQualification(req, res) {
    try {
      const studentId = req.user.studentId;
      const {
        pastQualificationId,
        qualificationTypeId,
        schoolName,
        percentage,
        passingYear,
        gradeType,
      } = req.body;

      const pastQualification = await StudentPastQualificationService.updatePastQualification({
        studentId,
        pastQualificationId,
        qualificationTypeId,
        schoolName,
        percentage,
        passingYear,
        gradeType,
      });

      await RedisService.del(CACHE_KEYS.STUDENT.PAST_QUALIFICATIONS_BY_STUDENT_ID(studentId));

      return APIResponse.success(res, pastQualification, 'Past qualification updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Delete past qualification
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static async deletePastQualification(req, res) {
    try {
      const studentId = req.user.studentId;
      const { pastQualificationId } = req.body;

      await StudentPastQualificationService.deletePastQualification({
        studentId,
        pastQualificationId,
      });

      await RedisService.del(CACHE_KEYS.STUDENT.PAST_QUALIFICATIONS_BY_STUDENT_ID(studentId));
      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_DASHBOARD_OVERVIEW(studentId));

      return APIResponse.success(res, null, 'Past qualification deleted successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
