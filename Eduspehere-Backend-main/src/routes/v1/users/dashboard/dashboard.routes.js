import { DashboardController } from '@/controllers/users/dashboard/Dashboard.controller.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import { PERMISSIONS } from '@/utils/constants/db.constant.js';
import { Router } from 'express';

const router = Router();

router.get('/stats', checkPermissions(PERMISSIONS.DASHBOARD.ACCESS), DashboardController.getStats);

router.get(
  '/recent-students',
  checkPermissions(PERMISSIONS.DASHBOARD.ACCESS),
  DashboardController.getRecentStudents,
);

router.get(
  '/recent-quizzes',
  checkPermissions(PERMISSIONS.DASHBOARD.ACCESS),
  DashboardController.getRecentQuizzes,
);

router.get(
  '/academic-performance',
  checkPermissions(PERMISSIONS.DASHBOARD.ACCESS),
  DashboardController.getAcademicPerformance,
);

router.get(
  '/recent-notifications',
  checkPermissions(PERMISSIONS.DASHBOARD.ACCESS),
  DashboardController.getRecentNotifications,
);

router.post(
  '/contact-support',
  higherOrderUserDataValidation(ValidationSchema.contactSupportSchema),
  DashboardController.contactSupport,
);

export default router;
