import config from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { StudentSurveyService } from '@/services/v1/students/StudentSurvey.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class StudentSurveyController {
  // GET /api/v1/student/surveys
  static getAvailableForms = async (req, res) => {
    try {
      const { studentId, studentCourseId, studentBranchId, studentSemesterId } = req.user;

      const cacheKey = CACHE_KEYS.SURVEY.STUDENT_AVAILABLE_FORMS(studentId);
      const cached = await RedisService.get(cacheKey);
      if (cached) return APIResponse.success(res, cached, 'Surveys fetched successfully');

      const forms = await StudentSurveyService.getAvailableForms(
        studentId,
        studentCourseId,
        studentBranchId,
        studentSemesterId,
      );
      await RedisService.set(cacheKey, forms, config.REDIS.TTL.MIN_5);

      return APIResponse.success(res, forms, 'Surveys fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  // GET /api/v1/student/surveys/:formId
  static getFormToFill = async (req, res) => {
    try {
      const { studentId, studentCourseId, studentBranchId, studentSemesterId } = req.user;
      const formId = parseInt(req.params.formId);

      const form = await StudentSurveyService.getFormToFill(
        formId,
        studentId,
        studentCourseId,
        studentBranchId,
        studentSemesterId,
      );

      return APIResponse.success(res, form, 'Survey form fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  // POST /api/v1/student/surveys/:formId/responses
  static submitResponse = async (req, res) => {
    try {
      const { studentId } = req.user;
      const formId = parseInt(req.params.formId);
      const { answers } = req.body;

      const result = await StudentSurveyService.submitResponse(formId, studentId, answers);

      // Invalidate student's available forms cache (submission status changes)
      await RedisService.del(CACHE_KEYS.SURVEY.STUDENT_AVAILABLE_FORMS(studentId));

      return APIResponse.success(res, result, 'Survey submitted successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  // GET /api/v1/student/surveys/:formId/responses/me
  static getOwnResponse = async (req, res) => {
    try {
      const { studentId } = req.user;
      const formId = parseInt(req.params.formId);

      const response = await StudentSurveyService.getOwnResponse(formId, studentId);

      return APIResponse.success(res, response, 'Response fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };
}
