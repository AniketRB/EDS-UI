import config from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { SurveyService } from '@/services/v1/users/Survey.service.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import { pushNotificationJob } from '@/queues/jobs/queue.job.js';
import {
  CACHE_KEYS,
  NOTIFICATION_URLS,
  PRIORITY_TYPES,
  PUSH_NOTIFICATION_TYPES,
} from '@/utils/constants/app.constant.js';
import { SURVEY_FORM_STATUS } from '@/utils/constants/db.constant.js';

export class SurveyController {
  // POST /api/v1/user/surveys
  static createForm = async (req, res) => {
    try {
      const { userId } = req.user;
      const form = await SurveyService.createForm(userId, req.body);

      // Invalidate user's form list cache
      await RedisService.del(CACHE_KEYS.SURVEY.FORMS_BY_USER(userId));

      return APIResponse.success(res, form, 'Survey form created successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  // GET /api/v1/user/surveys
  static getForms = async (req, res) => {
    try {
      const { userId, isSuperAdmin } = req.user;
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;

      const cacheKey = CACHE_KEYS.SURVEY.FORMS_BY_USER(userId);
      const cached = await RedisService.get(cacheKey);
      if (cached) return APIResponse.success(res, cached, 'Survey forms fetched successfully');

      const data = await SurveyService.getForms(userId, { page, limit }, isSuperAdmin);
      await RedisService.set(cacheKey, data, config.REDIS.TTL.MIN_5);

      return APIResponse.success(res, data, 'Survey forms fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  // GET /api/v1/user/surveys/:formId
  static getFormById = async (req, res) => {
    try {
      const { userId } = req.user;
      const formId = parseInt(req.params.formId);

      const cacheKey = CACHE_KEYS.SURVEY.FORM_BY_ID(formId);
      const cached = await RedisService.get(cacheKey);
      if (cached) return APIResponse.success(res, cached, 'Survey form fetched successfully');

      const form = await SurveyService.getFormById(formId, userId);
      await RedisService.set(cacheKey, form, config.REDIS.TTL.MIN_5);

      return APIResponse.success(res, form, 'Survey form fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  // PUT /api/v1/user/surveys/:formId
  static updateForm = async (req, res) => {
    try {
      const { userId } = req.user;
      const formId = parseInt(req.params.formId);

      const form = await SurveyService.updateForm(formId, userId, req.body);

      await Promise.all([
        RedisService.del(CACHE_KEYS.SURVEY.FORM_BY_ID(formId)),
        RedisService.del(CACHE_KEYS.SURVEY.FORMS_BY_USER(userId)),
      ]);

      return APIResponse.success(res, form, 'Survey form updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  // PATCH /api/v1/user/surveys/:formId/status
  static changeStatus = async (req, res) => {
    try {
      const { userId } = req.user;
      const formId = parseInt(req.params.formId);
      const { status } = req.body;

      const form = await SurveyService.changeStatus(formId, userId, status);

      await Promise.all([
        RedisService.del(CACHE_KEYS.SURVEY.FORM_BY_ID(formId)),
        RedisService.del(CACHE_KEYS.SURVEY.FORMS_BY_USER(userId)),
      ]);

      // Survey transitioning into ACTIVE is the "publish" event — fan out a push
      // notification to the targeted audience, mirroring how broadcast
      // notifications dispatch on create (see UserNotificationController:177-190).
      if (status === SURVEY_FORM_STATUS.ACTIVE) {
        await SurveyController.#dispatchPublishNotification(form);
      }

      return APIResponse.success(res, form, `Survey form status changed to ${status}`);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Fan out a push notification announcing a freshly published survey.
   * College-level forms hit every verified, non-alumni student with an FCM
   * token; scoped forms reuse the broadcast-notification group filter that
   * already honors the 0-as-wildcard convention. Failures are logged but
   * don't fail the status transition — the publish should still succeed.
   */
  static #dispatchPublishNotification = async (form) => {
    try {
      const message = {
        title: 'New survey available',
        body: form.form_title,
        data: { url: NOTIFICATION_URLS.SURVEYS },
      };

      const fcmRows = form.is_college_level
        ? await UserNotificationService.getMultiStudentFcmToken([], true)
        : await UserNotificationService.getStudentFcmTokenByGroup(
            (form.audience ?? []).map((a) => ({
              courseId: a.course_id,
              branchId: a.branch_id,
              semesterId: a.semester_id,
            })),
          );

      const tokens = fcmRows.map((row) => row.subscription_token).filter(Boolean);

      if (tokens.length === 0) return;

      await pushNotificationJob({
        message,
        tokens,
        type: PUSH_NOTIFICATION_TYPES.BROADCAST,
        priority: PRIORITY_TYPES.HIGH,
      });
    } catch (error) {
      console.error('❌ Survey publish notification dispatch failed:', error);
    }
  };

  // GET /api/v1/user/surveys/:formId/responses
  static getResponses = async (req, res) => {
    try {
      const { userId } = req.user;
      const formId = parseInt(req.params.formId);
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;

      const cacheKey = CACHE_KEYS.SURVEY.RESPONSES_BY_FORM(formId, page, limit);
      const cached = await RedisService.get(cacheKey);
      if (cached) return APIResponse.success(res, cached, 'Responses fetched successfully');

      const data = await SurveyService.getResponses(formId, userId, { page, limit });
      await RedisService.set(cacheKey, data, config.REDIS.TTL.MIN_5);

      return APIResponse.success(res, data, 'Responses fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  // GET /api/v1/user/surveys/:formId/responses/:responseId
  static getResponseById = async (req, res) => {
    try {
      const { userId } = req.user;
      const formId = parseInt(req.params.formId);
      const { responseId } = req.params;

      const response = await SurveyService.getResponseById(formId, responseId, userId);

      return APIResponse.success(res, response, 'Response fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  // GET /api/v1/user/surveys/:formId/analytics
  static getAnalytics = async (req, res) => {
    try {
      const { userId } = req.user;
      const formId = parseInt(req.params.formId);

      const cacheKey = CACHE_KEYS.SURVEY.ANALYTICS_BY_FORM(formId);
      const cached = await RedisService.get(cacheKey);
      if (cached) return APIResponse.success(res, cached, 'Analytics fetched successfully');

      const analytics = await SurveyService.getAnalytics(formId, userId);
      await RedisService.set(cacheKey, analytics, config.REDIS.TTL.MIN_5);

      return APIResponse.success(res, analytics, 'Analytics fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };
}
