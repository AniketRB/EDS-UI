import { Router } from 'express';
import { StudentSurveyController } from '@/controllers/students/StudentSurvey.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { SurveySchema } from '@/schema/survey.schema.js';
import { SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';

const router = Router();

/**
 * Available surveys for student
 * Route: /api/v1/student/surveys
 */
router.get('/', StudentSurveyController.getAvailableForms);

/**
 * Get survey form to fill
 * Route: /api/v1/student/surveys/:formId
 */
router.get(
  '/:formId',
  validateRequestParams(SurveySchema.formIdParamSchema),
  StudentSurveyController.getFormToFill,
);

/**
 * View own submitted response
 * Route: /api/v1/student/surveys/:formId/responses/me
 * NOTE: must be defined before /:formId/responses to avoid param conflict
 */
router.get(
  '/:formId/responses/me',
  validateRequestParams(SurveySchema.formIdParamSchema),
  StudentSurveyController.getOwnResponse,
);

/**
 * Submit survey response
 * Route: /api/v1/student/surveys/:formId/responses
 */
router.post(
  '/:formId/responses',
  validateRequestParams(SurveySchema.formIdParamSchema),
  higherOrderUserDataValidation(SurveySchema.submitResponseSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.SUBMIT_SURVEY_RESPONSE),
  StudentSurveyController.submitResponse,
);

export default router;
