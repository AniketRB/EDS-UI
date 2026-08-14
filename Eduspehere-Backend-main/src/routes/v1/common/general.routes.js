import { Router } from 'express';
import GeneralController from '@/controllers/common/General.controller.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { TestController } from '@/tests/test.controller.js';
import {
  FILE_FOLDERS,
  FILE_KEYS,
  SUPPORTED_FILE_TYPES,
  USER_TYPES,
} from '@/utils/constants/app.constant.js';
import multerConfig from '@/config/multer.config.js';
import { checkRole, validateToken } from '@/middlewares/auth.middleware.js';
import { CommonController } from '@/controllers/common/App.controller.js';
import { UserSchema } from '@/schema/user.schema.js';

const router = Router();

/**
 * Get all programs
 * Route: /api/v1/common/general/programs
 * Method: GET
 */
router.get('/programs', GeneralController.getAllPrograms);

/**
 * Get all branches
 * Route: /api/v1/common/general/branches
 * Method: GET
 */
router.get('/branches', GeneralController.getAllBranches);

/**
 * Get all semesters
 * Route: /api/v1/common/general/semesters
 * Method: GET
 */
router.get('/semesters', GeneralController.getAllSemesters);

/**
 * Get all cities
 * Route: /api/v1/common/general/cities
 * Method: GET
 */
router.get('/cities', GeneralController.getAllCities);

/**
 * Get all years
 * Route: /api/v1/common/general/years
 * Method: GET
 */
router.get('/years', GeneralController.getAllYears);

/**
 * Get all qualification types
 * Route: /api/v1/common/general/qualification-types
 * Method: GET
 */
router.get('/qualification-types', GeneralController.getAllQualificationTypes);

/**
 * Get all achievement categories
 * Route: /api/v1/common/general/achievement-categories
 * Method: GET
 */
router.get('/achievement-categories', GeneralController.getAllAchievementCategories);

/**
 * Verify registration code
 * Route: /api/v1/common/general/verify-registration-code
 * Method: POST
 */
router.post(
  '/verify-registration-code',
  higherOrderUserDataValidation(ValidationSchema.verifyRegistrationCodeSchema),
  GeneralController.verifyRegistrationCode,
);

/**
 * Get all user types
 * Route: /api/v1/common/general/user-types
 * Method: GET
 */
router.get('/user-types', GeneralController.getAllUserTypes);

/**
 * Get redis keys
 * Route: /api/v1/common/general/redis-keys
 * Method: GET
 */
router.get('/redis-keys', TestController.getRedisKeys);

/**
 * Flush redis keys
 * Route: /api/v1/common/general/redis-keys/flush
 * Method: GET
 */
router.get('/redis-keys/flush', TestController.flushRedisKeys);

/**
 * Firebase test
 * Route: /api/v1/common/general/notification-test
 * Method: POST
 */
router.post(
  '/notification-test',
  higherOrderUserDataValidation(ValidationSchema.firebaseTestSchema),
  TestController.firebaseTest,
);

// --------------------------------------------------
// File Management Routes
// --------------------------------------------------

/**
 * File Upload
 * Route: /api/v1/common/general/file-upload
 * Method: POST
 */
router.post(
  '/file-upload',
  validateToken,
  checkRole([USER_TYPES.USER]),
  multerConfig.single(FILE_KEYS.DOCUMENT),
  CommonController.handleUploadFile({
    fieldName: FILE_KEYS.DOCUMENT,
    fileTypeGroup: SUPPORTED_FILE_TYPES.DOCUMENT,
    fileOptions: {
      compress: false,
      folderName: FILE_FOLDERS.DOCUMENTS,
    },
  }),
  GeneralController.fileUpload,
);

/**
 * File Delete
 * Route: /api/v1/common/general/file-delete
 * Method: DELETE
 */
router.delete(
  '/file-delete',
  validateToken,
  checkRole([USER_TYPES.USER]),
  higherOrderUserDataValidation(ValidationSchema.fileDeleteSchema),
  GeneralController.fileDelete,
);

// --------------------------------------------------
// Feature Routes
// --------------------------------------------------

/**
 * Feature Release
 * Route: /api/v1/common/general/feature-release
 * Method: POST
 */
router
  .get('/feature-release', GeneralController.getFeatureReleaseDashboard)
  .post(
    '/feature-release',
    higherOrderUserDataValidation(UserSchema.featureReleaseSchema),
    GeneralController.createFeatureRelease,
  );

// --------------------------------------------------
// FCM Token Cleanup
// --------------------------------------------------

/**
 * FCM Token Cleanup
 * Route: /api/v1/common/general/fcm-token-cleanup
 * Method: GET
 */
router.get('/fcm-token-cleanup', GeneralController.fcmTokenCleanup);

export default router;
