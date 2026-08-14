import { Router } from 'express';
import studentSkillsRoutes from '@/routes/v1/students/skills.routes.js';
import studentCommonRoutes from '@/routes/v1/students/common.routes.js';
import studentProfileRoutes from '@/routes/v1/students/profile.routes.js';
import { checkRole, validateToken } from '@/middlewares/auth.middleware.js';
import studentQuizRoutes from '@/routes/v1/students/quiz.routes.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';
import studentAchievementRoutes from '@/routes/v1/students/achievement.routes.js';
import studentDocumentVaultRoutes from '@/routes/v1/students/documentVault.routes.js';
import studentNotificationRoutes from '@/routes/v1/students/notifications.routes.js';
import studentThoughtsRoutes from '@/routes/v1/students/thoughts/studentThoughts.routes.js';
import studentTutorRoutes from '@/routes/v1/students/tutor/studentTutor.routes.js';
import studentSurveyRoutes from '@/routes/v1/students/survey.routes.js';
import studentPortfolioRoutes from '@/routes/v1/students/portfolio.routes.js';
import studentProjectRoutes from '@/routes/v1/students/project.routes.js';
const router = Router();

/**
 * Profile routes
 * Route: /api/v1/student/profile
 */
router.use(
  '/profile',
  validateToken,
  checkRole([USER_TYPES.STUDENT, USER_TYPES.USER]),
  studentProfileRoutes,
);

/**
 * Skills routes
 * Route: /api/v1/student/skills
 */
router.use(
  '/skills',
  validateToken,
  checkRole([USER_TYPES.USER, USER_TYPES.STUDENT]),
  studentSkillsRoutes,
);

/**
 * Common routes
 * Route: /api/v1/student/common
 */
router.use('/common', validateToken, checkRole([USER_TYPES.USER]), studentCommonRoutes);

/**
 * Quiz routes
 * Route: /api/v1/student/quiz
 */
router.use('/quiz', validateToken, checkRole([USER_TYPES.STUDENT]), studentQuizRoutes);

/**
 * Achievement routes
 * Route: /api/v1/student/achievement
 */
router.use('/achievement', validateToken, studentAchievementRoutes);

/**
 * Document Vault routes
 * Route: /api/v1/student/documentVault
 */
router.use('/documents', validateToken, studentDocumentVaultRoutes);

/**
 * Notification routes
 * Route: /api/v1/student/notifications
 */
router.use(
  '/notifications',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  studentNotificationRoutes,
);

/**
 * Thoughts routes
 * Route: /api/v1/student/thoughts
 */
router.use('/thoughts', validateToken, checkRole([USER_TYPES.STUDENT]), studentThoughtsRoutes);

/**
 * Tutor routes
 * Route: /api/v1/student/tutor
 */
router.use('/tutor', validateToken, checkRole([USER_TYPES.STUDENT]), studentTutorRoutes);

/**
 * Survey routes
 * Route: /api/v1/student/surveys
 */
router.use('/surveys', validateToken, checkRole([USER_TYPES.STUDENT]), studentSurveyRoutes);

/**
 * Portfolio settings routes
 * Route: /api/v1/student/portfolio
 */
router.use('/portfolio', validateToken, checkRole([USER_TYPES.STUDENT]), studentPortfolioRoutes);

/**
 * Projects routes
 * Route: /api/v1/student/projects
 */
router.use('/projects', validateToken, checkRole([USER_TYPES.STUDENT]), studentProjectRoutes);

export default router;
