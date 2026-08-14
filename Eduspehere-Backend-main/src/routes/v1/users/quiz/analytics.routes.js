import { Router } from 'express';
import { QuizAnalyticsController } from '@/controllers/users/quiz/QuizAnalytics.controller.js';
import { validateRequestParams } from '@/middlewares/validation.middleware.js';
import { QuizSchema } from '@/schema/quiz.schema.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';
import { PERMISSIONS } from '@/utils/constants/db.constant.js';

const router = Router();

router.get(
  '/stats/:quizId',
  checkPermissions(PERMISSIONS.QUIZ.VIEW_REPORTS),
  validateRequestParams(QuizSchema.quizIdSchema),
  QuizAnalyticsController.getStats,
);

router.get(
  '/top-performers/:quizId',
  checkPermissions(PERMISSIONS.QUIZ.VIEW_REPORTS),
  validateRequestParams(QuizSchema.quizIdSchema),
  QuizAnalyticsController.getTopPerformers,
);

router.get(
  '/grouped-by-score/:quizId',
  checkPermissions(PERMISSIONS.QUIZ.VIEW_REPORTS),
  validateRequestParams(QuizSchema.quizIdSchema),
  QuizAnalyticsController.getGroupedByScore,
);

router.get(
  '/pass-fail/:quizId',
  checkPermissions(PERMISSIONS.QUIZ.VIEW_REPORTS),
  validateRequestParams(QuizSchema.quizIdSchema),
  QuizAnalyticsController.getPassFail,
);

router.get(
  '/questions-difficulty/:quizId',
  checkPermissions(PERMISSIONS.QUIZ.VIEW_REPORTS),
  validateRequestParams(QuizSchema.quizIdSchema),
  QuizAnalyticsController.getQuestionsDifficulty,
);

export default router;
