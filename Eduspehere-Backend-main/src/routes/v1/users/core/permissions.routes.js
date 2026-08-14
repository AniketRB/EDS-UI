import { Router } from 'express';
import { UserPermissionController } from '@/controllers/users/permissions/UserPermission.controller.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { CommonSchema } from '@/schema/common.schema.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';
import { PERMISSIONS, SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';

const router = Router();

// List is consumed by both the RBAC panel (manage_rbac) and the Configuration
// "Permissions" tab (manage_permissions). Either slug grants read access.
router.get(
  '/get-all',
  checkPermissions([PERMISSIONS.RBAC.MANAGE, PERMISSIONS.RBAC.MANAGE_PERMISSIONS]),
  UserPermissionController.getAllAvailablePermissions,
);

router.post(
  '/create',
  checkPermissions(PERMISSIONS.RBAC.MANAGE_PERMISSIONS),
  higherOrderUserDataValidation(CommonSchema.createPermissionSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.CREATE_PERMISSION),
  UserPermissionController.createPermission,
);

router.put(
  '/update',
  checkPermissions(PERMISSIONS.RBAC.MANAGE_PERMISSIONS),
  higherOrderUserDataValidation(CommonSchema.updatePermissionSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.UPDATE_PERMISSION),
  UserPermissionController.updatePermission,
);

router.get(
  '/user-types',
  checkPermissions(PERMISSIONS.RBAC.MANAGE),
  UserPermissionController.getAllUserTypes,
);

router.post(
  '/user-types',
  checkPermissions(PERMISSIONS.RBAC.MANAGE),
  higherOrderUserDataValidation(CommonSchema.createUserTypeSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.CREATE_USER_TYPE),
  UserPermissionController.createUserType,
);

export default router;
