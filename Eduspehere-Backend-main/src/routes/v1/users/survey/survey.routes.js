import { Router } from 'express';
import { SurveyController } from '@/controllers/users/survey/Survey.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { SurveySchema } from '@/schema/survey.schema.js';
import { PERMISSIONS, SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';

const router = Router();

// ── Manage surveys ────────────────────────────────────────────────────────────

router.get('/', checkPermissions(PERMISSIONS.SURVEYS.MANAGE), SurveyController.getForms);

router.post(
  '/',
  checkPermissions(PERMISSIONS.SURVEYS.MANAGE),
  higherOrderUserDataValidation(SurveySchema.createFormSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.CREATE_SURVEY_FORM),
  SurveyController.createForm,
);

router.get(
  '/:formId',
  checkPermissions(PERMISSIONS.SURVEYS.MANAGE),
  validateRequestParams(SurveySchema.formIdParamSchema),
  SurveyController.getFormById,
);

router.put(
  '/:formId',
  checkPermissions(PERMISSIONS.SURVEYS.MANAGE),
  validateRequestParams(SurveySchema.formIdParamSchema),
  higherOrderUserDataValidation(SurveySchema.updateFormSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.UPDATE_SURVEY_FORM),
  SurveyController.updateForm,
);

router.patch(
  '/:formId/status',
  checkPermissions(PERMISSIONS.SURVEYS.MANAGE),
  validateRequestParams(SurveySchema.formIdParamSchema),
  higherOrderUserDataValidation(SurveySchema.changeStatusSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.UPDATE_SURVEY_FORM_STATUS),
  SurveyController.changeStatus,
);

// ── View responses ────────────────────────────────────────────────────────────

router.get(
  '/:formId/responses',
  checkPermissions(PERMISSIONS.SURVEYS.VIEW_RESPONSES),
  validateRequestParams(SurveySchema.formIdParamSchema),
  SurveyController.getResponses,
);

router.get(
  '/:formId/responses/:responseId',
  checkPermissions(PERMISSIONS.SURVEYS.VIEW_RESPONSES),
  validateRequestParams(SurveySchema.formIdParamSchema),
  SurveyController.getResponseById,
);

router.get(
  '/:formId/analytics',
  checkPermissions(PERMISSIONS.SURVEYS.VIEW_RESPONSES),
  validateRequestParams(SurveySchema.formIdParamSchema),
  SurveyController.getAnalytics,
);

export default router;
