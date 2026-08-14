import { Router } from 'express';
import { QuizAnalyticsController } from '@/controllers/users/quiz/QuizAnalytics.controller.js';
import { validateRequestParams } from '@/middlewares/validation.middleware.js';
import { QuizSchema } from '@/schema/quiz.schema.js';

const router = Router();

/**
 * Get Top Performers
 * Route: /api/v1/student/quiz/analytics/top-performers/:quizId
 * Method: GET
 * Description: Get top performers
 * Access: Private
 */
router.get(
  '/top-performers/:quizId',
  validateRequestParams(QuizSchema.quizIdSchema),
  QuizAnalyticsController.getTopPerformers,
);

export default router;
