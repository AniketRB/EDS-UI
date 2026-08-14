import { Router } from 'express';
import { RBACAdminController } from '@/controllers/users/rbac/RBACAdmin.controller.js';
import { PERMISSIONS, SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { RbacSchema } from '@/schema/rbac.schema.js';

const router = Router();

// All RBAC management routes require manage_rbac.
// SuperAdmin bypasses this check automatically (handled in checkPermissions).

// ── Role-level permissions ────────────────────────────────────────────────────

router.get(
  '/role-permissions/user-types',
  checkPermissions(PERMISSIONS.RBAC.MANAGE),
  RBACAdminController.getRolePermissionsByUserTypes,
);

router.get(
  '/role-permissions/:userTypeId',
  checkPermissions(PERMISSIONS.RBAC.MANAGE),
  RBACAdminController.getRolePermissions,
);

router.post(
  '/role-permissions/bulk',
  checkPermissions(PERMISSIONS.RBAC.MANAGE),
  higherOrderUserDataValidation(RbacSchema.bulkRolePermissionSchema),
  RBACAdminController.bulkRolePermission,
);

router.post(
  '/role-permissions',
  checkPermissions(PERMISSIONS.RBAC.MANAGE),
  higherOrderUserDataValidation(RbacSchema.rolePermissionSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.GRANT_ROLE_PERMISSION),
  RBACAdminController.grantRolePermission,
);

router.delete(
  '/role-permissions',
  checkPermissions(PERMISSIONS.RBAC.MANAGE),
  higherOrderUserDataValidation(RbacSchema.rolePermissionSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.REVOKE_ROLE_PERMISSION),
  RBACAdminController.revokeRolePermission,
);

// ── Users list ────────────────────────────────────────────────────────────────

router.get('/users', checkPermissions(PERMISSIONS.RBAC.MANAGE), RBACAdminController.getUsers);

// ── Per-user overrides ────────────────────────────────────────────────────────

router.get(
  '/user-overrides/:userRoleId',
  checkPermissions(PERMISSIONS.RBAC.MANAGE),
  RBACAdminController.getUserOverrides,
);

router.post(
  '/user-overrides',
  checkPermissions(PERMISSIONS.RBAC.MANAGE),
  higherOrderUserDataValidation(RbacSchema.setUserOverrideSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.SET_USER_PERMISSION_OVERRIDE),
  RBACAdminController.setUserOverride,
);

router.delete(
  '/user-overrides',
  checkPermissions(PERMISSIONS.RBAC.MANAGE),
  higherOrderUserDataValidation(RbacSchema.removeUserOverrideSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.REMOVE_USER_PERMISSION_OVERRIDE),
  RBACAdminController.removeUserOverride,
);

export default router;
