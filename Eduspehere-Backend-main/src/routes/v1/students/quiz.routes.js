import { Router } from 'express';
import { StudentQuizController } from '@/controllers/students/StudentQuiz.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { QuizSchema } from '@/schema/quiz.schema.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import quizAnalyticsRouter from './analytics/quizAnalytics.routes.js';

const router = Router();

// ------------------------------------------------
// Analytics
// ------------------------------------------------

router.use('/analytics', quizAnalyticsRouter);

/**
 * Get All Quizzes
 * Route: /api/v1/student/quiz/get-all
 * Method: GET
 * Description: Get all quizzes
 * Access: Private
 */
router.get('/get-all', StudentQuizController.getAllQuizzes);

/**
 * Get Upcoming Quizzes
 * Route: /api/v1/student/quiz/get-upcoming
 * Method: GET
 * Description: Get upcoming quizzes
 * Access: Private
 */
router.get('/get-upcoming', StudentQuizController.getUpcomingQuizzes);

/**
 * Get Completed Quizzes
 * Route: /api/v1/student/quiz/get-completed
 * Method: GET
 * Description: Get completed quizzes
 * Access: Private
 */
router.get('/get-completed', StudentQuizController.getCompletedQuizzes);

/**
 * Get All Quiz Attempts
 * Route: /api/v1/student/quiz/get-all-quiz-attempts
 * Method: GET
 * Description: Get all quiz attempts
 * Access: Private
 */
router.get('/get-all-quiz-attempts', StudentQuizController.getAllQuizAttempts);

/**
 * Get Quiz Attempt
 * Route: /api/v1/student/quiz/quiz-attempt/:attemptId
 * Method: GET
 * Description: Get quiz attempt
 * Access: Private
 */
router.get(
  '/quiz-attempt/:id',
  validateRequestParams(ValidationSchema.idSchema),
  StudentQuizController.getQuizAttempt,
);

/**
 * Get Quiz Room
 * Route: /api/v1/student/quiz/quiz-room/:quizId
 * Method: GET
 * Description: Get quiz room
 * Access: Private
 */
router.get(
  '/quiz-room/:quizId',
  validateRequestParams(QuizSchema.quizIdSchema),
  StudentQuizController.getQuizRoom,
);

/**
 * Get Quiz Questions
 * Route: /api/v1/student/quiz/quiz-room/:quizId/questions
 */
router.get(
  '/quiz-room/:quizId/questions',
  validateRequestParams(QuizSchema.quizIdSchema),
  StudentQuizController.getQuizQuestions,
);

/**
 * Submit Quiz
 * Route: /api/v1/student/quiz/quiz-room/:quizId/submit
 */
router.post(
  '/quiz-room/:quizId/submit',
  validateRequestParams(QuizSchema.quizIdSchema),
  higherOrderUserDataValidation(QuizSchema.submitQuizSchema),
  StudentQuizController.submitQuiz,
);

/**
 * Get Submission Status
 * Route: /api/v1/student/quiz/submission/:attemptId/status
 */
router.get(
  '/submission/:attemptId/status',
  validateRequestParams(ValidationSchema.idSchema),
  StudentQuizController.getSubmissionStatus,
);

export default router;
