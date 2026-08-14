import { Router } from 'express';
import multerConfig from '@/config/multer.config.js';
import { StudentProjectController } from '@/controllers/v1/students/StudentProject.controller.js';
import { CommonController } from '@/controllers/common/App.controller.js';
import { validateToken, checkRole } from '@/middlewares/auth.middleware.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { StudentSchema } from '@/schema/student.schema.js';
import {
  USER_TYPES,
  FILE_KEYS,
  SUPPORTED_FILE_TYPES,
  PROJECT_THUMBNAIL_FOLDER,
} from '@/utils/constants/app.constant.js';

const router = Router();

/**
 * GET /api/v1/student/projects/get-all
 */
router.get(
  '/get-all',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  StudentProjectController.getAllProjects,
);

/**
 * POST /api/v1/student/projects/add
 * Thumbnail is optional
 */
router.post(
  '/add',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  multerConfig.single(FILE_KEYS.PROJECT_THUMBNAIL),
  CommonController.handleUploadFile({
    fieldName: FILE_KEYS.PROJECT_THUMBNAIL,
    fileTypeGroup: SUPPORTED_FILE_TYPES.IMAGE,
    required: false,
    fileOptions: { folderName: PROJECT_THUMBNAIL_FOLDER, compress: true, quality: 75 },
  }),
  higherOrderUserDataValidation(StudentSchema.addProjectSchema),
  StudentProjectController.addProject,
);

/**
 * PUT /api/v1/student/projects/update
 */
router.put(
  '/update',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  higherOrderUserDataValidation(StudentSchema.updateProjectSchema),
  StudentProjectController.updateProject,
);

/**
 * PUT /api/v1/student/projects/update-thumbnail
 * Thumbnail is required on this dedicated endpoint
 */
router.put(
  '/update-thumbnail',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  multerConfig.single(FILE_KEYS.PROJECT_THUMBNAIL),
  CommonController.handleUploadFile({
    fieldName: FILE_KEYS.PROJECT_THUMBNAIL,
    fileTypeGroup: SUPPORTED_FILE_TYPES.IMAGE,
    required: true,
    fileOptions: { folderName: PROJECT_THUMBNAIL_FOLDER, compress: true, quality: 75 },
  }),
  higherOrderUserDataValidation(StudentSchema.projectIdSchema),
  StudentProjectController.updateThumbnail,
);

/**
 * DELETE /api/v1/student/projects/delete
 */
router.delete(
  '/delete',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  higherOrderUserDataValidation(StudentSchema.projectIdSchema),
  StudentProjectController.deleteProject,
);

export default router;
