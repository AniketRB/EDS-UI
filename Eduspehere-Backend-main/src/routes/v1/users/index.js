import { Router } from 'express';
import userNotificationsRoutes from '@/routes/v1/users/notifications/userNotifications.routes.js';
import userStudentsRoutes from '@/routes/v1/users/students/userStudents.routes.js';
import userQuizRoutes from '@/routes/v1/users/quiz/userQuiz.routes.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';
import { PERMISSIONS } from '@/utils/constants/db.constant.js';
import { checkPermissions, checkRole, validateToken } from '@/middlewares/auth.middleware.js';
import userProfileRoutes from '@/routes/v1/users/profile/userProfile.routes.js';
import userAcademicsRoutes from '@/routes/v1/users/academics/index.js';
import userPermissionsRoutes from '@/routes/v1/users/core/permissions.routes.js';
import userDashboardRoutes from '@/routes/v1/users/dashboard/dashboard.routes.js';
import userConfigRoutes from '@/routes/v1/config/config.routes.js';
import userSurveyRoutes from '@/routes/v1/users/survey/survey.routes.js';
import userRBACRoutes from '@/routes/v1/users/rbac/rbac.routes.js';
const router = Router();

/**
 * User Profile Routes
 * Route: /api/v1/user/profile
 */
router.use('/profile', validateToken, checkRole(USER_TYPES.USER), userProfileRoutes);

/**
 * User Notifications Routes
 * Route: /api/v1/user/notifications
 */
router.use('/notifications', userNotificationsRoutes);

/**
 * User Students Routes
 * Route: /api/v1/user/students
 */
router.use('/students', validateToken, checkRole(USER_TYPES.USER), userStudentsRoutes);

/**
 * User Quiz Routes
 * Route: /api/v1/user/quiz
 */
router.use('/quiz', validateToken, checkRole(USER_TYPES.USER), userQuizRoutes);

/**
 * User Academics Routes
 * Route: /api/v1/user/academics
 */
router.use('/academics', validateToken, checkRole(USER_TYPES.USER), userAcademicsRoutes);

/**
 * User Permissions Routes
 * Route: /api/v1/user/permissions
 */
router.use('/permissions', validateToken, checkRole(USER_TYPES.USER), userPermissionsRoutes);

/**
 * User Dashboard Routes
 * Route: /api/v1/user/dashboard
 */
router.use('/dashboard', validateToken, checkRole(USER_TYPES.USER), userDashboardRoutes);

/**
 * User Config Routes
 * Route: /api/v1/user/config
 */
router.use(
  '/config',
  validateToken,
  checkRole(USER_TYPES.USER),
  checkPermissions(PERMISSIONS.CONFIGURATION.MANAGE),
  userConfigRoutes,
);

/**
 * Survey Routes
 * Route: /api/v1/user/surveys
 */
router.use('/surveys', validateToken, checkRole(USER_TYPES.USER), userSurveyRoutes);

/**
 * RBAC Routes
 * Route: /api/v1/user/rbac
 */
router.use('/rbac', validateToken, checkRole(USER_TYPES.USER), userRBACRoutes);

export default router;
