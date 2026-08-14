import multerConfig from '@/config/multer.config.js';
import { CommonController } from '@/controllers/common/App.controller.js';
import { StudentAchievementController } from '@/controllers/students/StudentAchievement.controller.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { StudentSchema } from '@/schema/student.schema.js';
import {
  ACHIEVEMENT_IMAGE_FOLDER,
  FILE_KEYS,
  SUPPORTED_FILE_TYPES,
} from '@/utils/constants/app.constant.js';
import { Router } from 'express';

const router = Router();

/**
 * Get all achievements by student id
 * Route: /api/v1/student/achievement/get-achievements
 * Method: GET
 * Description: Get all achievements by student id
 * Access: Private
 */
router.get('/get-achievements', StudentAchievementController.getAllAchievements);

/**
 * Add achievement
 * Route: /api/v1/student/achievement/add-achievement
 * Method: POST
 * Description: Add achievement
 * Access: Private
 */
router.post(
  '/add-achievement',
  multerConfig.single(FILE_KEYS.ACHIEVEMENT_IMAGE),
  higherOrderUserDataValidation(StudentSchema.addAchievementSchema),
  CommonController.handleUploadFile({
    fieldName: FILE_KEYS.ACHIEVEMENT_IMAGE,
    fileTypeGroup: SUPPORTED_FILE_TYPES.IMAGE,
    fileOptions: {
      folderName: ACHIEVEMENT_IMAGE_FOLDER,
      compress: true,
      quality: 70,
    },
  }),
  StudentAchievementController.addAchievement,
);

/**
 * Update achievement
 * Route: /api/v1/student/achievement/update-achievement
 * Method: PUT
 * Description: Update achievement
 * Access: Private
 */
router.put(
  '/update-achievement',
  higherOrderUserDataValidation(StudentSchema.updateAchievementSchema),
  StudentAchievementController.updateAchievement,
);

/**
 * Remove achievement
 * Route: /api/v1/student/achievement/remove-achievement
 * Method: DELETE
 * Description: Remove achievement
 * Access: Private
 */
router.delete(
  '/remove-achievement',
  higherOrderUserDataValidation(StudentSchema.achievementIdSchema),
  StudentAchievementController.removeAchievement,
);

/**
 * Update achievement image
 * Route: /api/v1/student/achievement/update-image
 * Method: PUT
 * Description: Update achievement image
 * Access: Private
 */
router.put(
  '/update-image',
  multerConfig.single(FILE_KEYS.ACHIEVEMENT_IMAGE),
  higherOrderUserDataValidation(StudentSchema.achievementIdSchema),
  CommonController.handleUploadFile({
    fieldName: FILE_KEYS.ACHIEVEMENT_IMAGE,
    fileTypeGroup: SUPPORTED_FILE_TYPES.IMAGE,
    fileOptions: {
      folderName: ACHIEVEMENT_IMAGE_FOLDER,
      compress: true,
      quality: 70,
    },
  }),
  StudentAchievementController.updateImage,
);

export default router;
