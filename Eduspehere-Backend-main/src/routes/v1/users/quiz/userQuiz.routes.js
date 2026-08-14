import { Router } from 'express';
import { UserQuizController } from '@/controllers/users/quiz/UserQuiz.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { QuizSchema } from '@/schema/quiz.schema.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import analyticsRouter from './analytics.routes.js';
import { PERMISSIONS, SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';
import questionBankRouter from './questionBank.routes.js';

const router = Router();

router.use('/analytics', analyticsRouter);
router.use('/bank', questionBankRouter);

// ── View ─────────────────────────────────────────────────────────────────────

router.get(
  '/home',
  checkPermissions(PERMISSIONS.QUIZ.VIEW),
  UserQuizController.getQuizHomeDashboard,
);

router.get('/quiz-rooms', checkPermissions(PERMISSIONS.QUIZ.VIEW), UserQuizController.getQuizRooms);

router.get(
  '/quiz-room/:quizId',
  checkPermissions(PERMISSIONS.QUIZ.VIEW),
  validateRequestParams(QuizSchema.quizIdSchema),
  UserQuizController.getQuizRoomByQuizId,
);

router.get(
  '/quiz-room/:quizId/quiz-question',
  checkPermissions(PERMISSIONS.QUIZ.VIEW),
  validateRequestParams(QuizSchema.quizIdSchema),
  UserQuizController.getQuizQuestions,
);

router.get(
  '/quiz-room/:id/quiz-question/bank',
  checkPermissions(PERMISSIONS.QUIZ.VIEW),
  validateRequestParams(ValidationSchema.idSchema),
  UserQuizController.getQuizQuestionBank,
);

// ── Reports ───────────────────────────────────────────────────────────────────

router.get(
  '/quiz-room/:quizId/attempts-summary',
  checkPermissions(PERMISSIONS.QUIZ.VIEW_REPORTS),
  validateRequestParams(QuizSchema.quizIdSchema),
  UserQuizController.getQuizAttemptsSummary,
);

router.get(
  '/quiz-room/:quizId/attempts-summary/:id',
  checkPermissions(PERMISSIONS.QUIZ.VIEW_REPORTS),
  validateRequestParams([...QuizSchema.quizIdSchema, ...ValidationSchema.idSchema]),
  UserQuizController.getQuizAttemptSummaryById,
);

// ── Manage ───────────────────────────────────────────────────────────────────

router.post(
  '/quiz-rooms',
  checkPermissions(PERMISSIONS.QUIZ.MANAGE),
  higherOrderUserDataValidation(QuizSchema.createQuizSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.CREATE_QUIZ),
  UserQuizController.createQuiz,
);

router.delete(
  '/quiz-room/:quizId',
  checkPermissions(PERMISSIONS.QUIZ.MANAGE),
  validateRequestParams(QuizSchema.quizIdSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.DELETE_QUIZ),
  UserQuizController.deleteQuiz,
);

router.post(
  '/quiz-room/:quizId/quiz-question',
  checkPermissions(PERMISSIONS.QUIZ.MANAGE),
  validateRequestParams(QuizSchema.quizIdSchema),
  higherOrderUserDataValidation(QuizSchema.addQuestionSchema),
  UserQuizController.addQuestion,
);

router.put(
  '/quiz-room/:quizId/quiz-question',
  checkPermissions(PERMISSIONS.QUIZ.MANAGE),
  validateRequestParams(QuizSchema.quizIdSchema),
  higherOrderUserDataValidation(QuizSchema.updateQuestionSchema),
  UserQuizController.updateQuestion,
);

router.delete(
  '/quiz-room/:quizId/quiz-question',
  checkPermissions(PERMISSIONS.QUIZ.MANAGE),
  validateRequestParams(QuizSchema.quizIdSchema),
  higherOrderUserDataValidation(QuizSchema.deleteQuestionSchema),
  UserQuizController.deleteQuestion,
);

// ── Conduct ───────────────────────────────────────────────────────────────────

router.put(
  '/quiz-room/:quizId',
  checkPermissions(PERMISSIONS.QUIZ.CONDUCT),
  validateRequestParams(QuizSchema.quizIdSchema),
  higherOrderUserDataValidation(QuizSchema.updateQuizStatusSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.UPDATE_QUIZ_STATUS),
  UserQuizController.updateQuizStatus,
);

router.post(
  '/quiz-room/:quizId/auto-mark',
  checkPermissions(PERMISSIONS.QUIZ.CONDUCT),
  validateRequestParams(QuizSchema.quizIdSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.AUTO_MARK_QUIZ),
  UserQuizController.autoMarkQuiz,
);

export default router;
