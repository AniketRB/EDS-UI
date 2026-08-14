import { Router } from 'express';
import { StudentProfileController } from '@/controllers/students/StudentProfile.controller.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { StudentSchema } from '@/schema/student.schema.js';
import pastQualificationRoutes from './pastQualification.routes.js';
import { checkRole } from '@/middlewares/auth.middleware.js';
import { FILE_KEYS, USER_TYPES } from '@/utils/constants/app.constant.js';
import multerConfig from '@/config/multer.config.js';
import { CommonController } from '@/controllers/common/App.controller.js';
import { GrowthMeterController } from '@/controllers/users/students/GrowthMeter.controller.js';
import { DashboardController } from '@/controllers/users/dashboard/Dashboard.controller.js';
import { ValidationSchema } from '@/schema/validation.schema.js';

const router = Router();

router.use('/past-qualification', checkRole([USER_TYPES.STUDENT]), pastQualificationRoutes);

/**
 * Get Student Profile
 * Route: /api/v1/student/profile
 */
router.get('/', StudentProfileController.getStudentProfile);

// ============================================
// Optimized Dashboard APIs (New)
// ============================================

/**
 * Get Student Profile Overview with Basic Stats
 * Route: /api/v1/student/profile/dashboard/overview
 * Returns: Profile info, growth meter, and basic statistics
 */
router.get(
  '/dashboard/overview',
  checkRole([USER_TYPES.STUDENT]),
  StudentProfileController.getStudentDashboardOverview,
);

/**
 * Get Student Recent Activities
 * Route: /api/v1/student/profile/dashboard/recent-activities
 * Returns: Recent quizzes, notifications, achievements
 */
router.get('/dashboard/recent-activities', StudentProfileController.getStudentRecentActivities);

/**
 * Get Student Portfolio
 * Route: /api/v1/student/profile/dashboard/portfolio-overview
 * Returns: Portfolio data
 */
router.get('/dashboard/portfolio-overview', StudentProfileController.getStudentPortfolioOverview);

/**
 * Get Student Growth Timeline
 * Route: /api/v1/student/profile/growth-timeline
 * Returns: Question contributions data
 */
router.get('/growth-timeline', GrowthMeterController.getStudentTimeline);

/**
 * Update Student Profile
 * Route: /api/v1/student/profile/personal-info
 */
router.put(
  '/personal-info',
  higherOrderUserDataValidation(StudentSchema.updateStudentPersonalInfoSchema),
  StudentProfileController.updateStudentPersonalInfo,
);

/**
 * Update Student Contact Info
 * Route: /api/v1/student/profile/contact-info
 */
router.put(
  '/contact-info',
  higherOrderUserDataValidation(StudentSchema.updateStudentContactInfoSchema),
  StudentProfileController.updateStudentContactInfo,
);

/**
 * Update Student Academic Info
 * Route: /api/v1/student/profile/academic-info
 */
router.put(
  '/academic-info',
  higherOrderUserDataValidation(StudentSchema.updateStudentAcademicInfoSchema),
  StudentProfileController.updateStudentAcademicInfo,
);

/**
 * Update Student Career Info
 * Route: /api/v1/student/profile/career-info
 */
router.put(
  '/career-info',
  higherOrderUserDataValidation(StudentSchema.updateStudentCareerInfoSchema),
  StudentProfileController.updateStudentCareerInfo,
);

/**
 * Update Student Profile Image
 * Route: /api/v1/student/profile/profile-image
 */
router.put(
  '/profile-image',
  checkRole([USER_TYPES.STUDENT]),
  multerConfig.single(FILE_KEYS.PROFILE_IMAGE),
  CommonController.handleUploadFile({
    fieldName: FILE_KEYS.PROFILE_IMAGE,
    fileOptions: {
      compress: true,
      quality: 70,
    },
  }),
  StudentProfileController.updateStudentProfileImage,
);

/**
 * @description Contact support
 * @route POST /api/v1/student/profile/contact-support
 * @access Private
 */
router.post(
  '/contact-support',
  higherOrderUserDataValidation(ValidationSchema.contactSupportSchema),
  DashboardController.contactSupport,
);

export default router;
