import { Router } from 'express';
import { QuizController } from '@/controllers/v1/Quiz.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import { requireSchoolFeature } from '@/middlewares/feature.middleware.js';
import {
  createQuizSchema,
  duplicateTeacherQuizSchema,
  generateQuizQuestionSchema,
  listTeacherQuizzesQuerySchema,
  listStudentQuizzesQuerySchema,
  quizParamsSchema,
  quizQuestionParamsSchema,
  saveQuizAnswerSchema,
  submitQuizSchema,
  updateTeacherQuizSchema,
} from '@/schema/edusphere/quiz.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  requireSchoolFeature('quiz.enabled', 'Quiz'),
);

router.get(
  '/teacher',
  checkUserType('TEACHER'),
  checkPermissions('quiz:manage'),
  validateSchema({ query: listTeacherQuizzesQuerySchema }),
  QuizController.listForTeacher,
);
router.post(
  '/teacher',
  checkUserType('TEACHER'),
  checkPermissions('quiz:manage'),
  validateSchema({ body: createQuizSchema }),
  QuizController.create,
);
router.patch(
  '/teacher/:quizId',
  checkUserType('TEACHER'),
  checkPermissions('quiz:manage'),
  validateSchema({ params: quizParamsSchema, body: updateTeacherQuizSchema }),
  QuizController.update,
);
router.post(
  '/teacher/:quizId/duplicate',
  checkUserType('TEACHER'),
  checkPermissions('quiz:manage'),
  validateSchema({ params: quizParamsSchema, body: duplicateTeacherQuizSchema }),
  QuizController.duplicate,
);
router.post(
  '/teacher/generate-question',
  checkUserType('TEACHER'),
  checkPermissions('quiz:manage'),
  validateSchema({ body: generateQuizQuestionSchema }),
  QuizController.generateQuestion,
);
router.patch(
  '/teacher/:quizId/publish',
  checkUserType('TEACHER'),
  checkPermissions('quiz:manage'),
  validateSchema({ params: quizParamsSchema }),
  QuizController.publish,
);
router.patch(
  '/teacher/:quizId/archive',
  checkUserType('TEACHER'),
  checkPermissions('quiz:manage'),
  validateSchema({ params: quizParamsSchema }),
  QuizController.archive,
);
router.get(
  '/teacher/:quizId/analytics',
  checkUserType('TEACHER'),
  checkPermissions('quiz:manage'),
  validateSchema({ params: quizParamsSchema }),
  QuizController.analytics,
);
router.post(
  '/teacher/:quizId/reminders',
  checkUserType('TEACHER'),
  checkPermissions('quiz:manage'),
  validateSchema({ params: quizParamsSchema }),
  QuizController.remind,
);

router.get(
  '/student',
  checkUserType('STUDENT'),
  checkPermissions('quiz:participate'),
  validateSchema({ query: listStudentQuizzesQuerySchema }),
  QuizController.listForStudent,
);
router.post(
  '/student/:quizId/start',
  checkUserType('STUDENT'),
  checkPermissions('quiz:participate'),
  validateSchema({ params: quizParamsSchema }),
  QuizController.start,
);
router.patch(
  '/student/:quizId/questions/:questionId/answer',
  checkUserType('STUDENT'),
  checkPermissions('quiz:participate'),
  validateSchema({ params: quizQuestionParamsSchema, body: saveQuizAnswerSchema }),
  QuizController.saveAnswer,
);
router.post(
  '/student/:quizId/submit',
  checkUserType('STUDENT'),
  checkPermissions('quiz:participate'),
  validateSchema({ params: quizParamsSchema, body: submitQuizSchema }),
  QuizController.submit,
);
router.get(
  '/student/:quizId/result',
  checkUserType('STUDENT'),
  checkPermissions('quiz:participate'),
  validateSchema({ params: quizParamsSchema }),
  QuizController.result,
);

export default router;
