import { Router } from 'express';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { UserSchema } from '@/schema/user.schema.js';
import { UserProfileController } from '@/controllers/users/profile/UserProfile.controller.js';
import multerConfig from '@/config/multer.config.js';
import { CommonController } from '@/controllers/common/App.controller.js';
import { FILE_KEYS } from '@/utils/constants/app.constant.js';
import { PERMISSIONS, SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';

const router = Router();

// ── View users ────────────────────────────────────────────────────────────────

router.get('/get-all', checkPermissions(PERMISSIONS.USERS.VIEW), UserProfileController.getAllUsers);

router.get(
  '/get-all-basic',
  checkPermissions(PERMISSIONS.USERS.VIEW),
  UserProfileController.getAllUsersBasic,
);

router.get(
  '/get-profile/:userId',
  checkPermissions(PERMISSIONS.USERS.VIEW),
  validateRequestParams(UserSchema.userIdSchema),
  UserProfileController.getUserProfileById,
);

// ── Manage users ──────────────────────────────────────────────────────────────

router.put(
  '/update-user-type',
  checkPermissions(PERMISSIONS.USERS.MANAGE),
  higherOrderUserDataValidation(UserSchema.updateUserTypeSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.UPDATE_USER_TYPE),
  UserProfileController.updateUserType,
);

router.put(
  '/academic-permission',
  checkPermissions(PERMISSIONS.USERS.MANAGE),
  higherOrderUserDataValidation(UserSchema.updateAcademicPermissionSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.UPDATE_ACADEMIC_PERMISSION),
  UserProfileController.updateAcademicPermission,
);

// ── Own profile (no extra permission — authenticated user only) ───────────────

router.put(
  '/update',
  higherOrderUserDataValidation(UserSchema.updateUserProfileSchema),
  UserProfileController.updateUserProfile,
);

router.put(
  '/update-profile-image',
  multerConfig.single(FILE_KEYS.PROFILE_IMAGE),
  CommonController.handleUploadFile({
    fieldName: FILE_KEYS.PROFILE_IMAGE,
    fileOptions: { compress: true, quality: 70 },
  }),
  UserProfileController.updateUserProfileImage,
);

router.get('/my-assigned-subjects', UserProfileController.getMyAssignedSubjects);

router.post(
  '/ping/:userId',
  validateRequestParams(UserSchema.userIdSchema),
  UserProfileController.pingUser,
);

export default router;
