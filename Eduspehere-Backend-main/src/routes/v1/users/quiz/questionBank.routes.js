import { Router } from 'express';
import { QuizSchema } from '@/schema/quiz.schema.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { QuestionBankController } from '@/controllers/users/quiz/QuestionBank.controller.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';
import { PERMISSIONS } from '@/utils/constants/db.constant.js';

const router = Router();

router.get(
  '/stats',
  checkPermissions(PERMISSIONS.QUIZ.VIEW),
  QuestionBankController.handleGetStats,
);

router.get(
  '/get-all',
  checkPermissions(PERMISSIONS.QUIZ.VIEW),
  QuestionBankController.handleGetAllQuestions,
);

router.get(
  '/get-general',
  checkPermissions(PERMISSIONS.QUIZ.VIEW),
  QuestionBankController.handleGetGeneralQuestions,
);

router.post(
  '/add',
  checkPermissions(PERMISSIONS.QUIZ.MANAGE),
  higherOrderUserDataValidation(QuizSchema.addQuestionBankSchema),
  QuestionBankController.handlePostAddQuestions,
);

export default router;
