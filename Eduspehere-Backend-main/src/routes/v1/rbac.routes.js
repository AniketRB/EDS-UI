import { Router } from 'express';
import { systemRbacHandlers, tenantRbacHandlers } from '@/controllers/v1/Rbac.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  assignUserRoleSchema,
  createCustomRoleSchema,
  listPermissionsQuerySchema,
  listRolesQuerySchema,
  permissionParamsSchema,
  replaceRolePermissionsSchema,
  roleParamsSchema,
  schoolParamsSchema,
  schoolPermissionParamsSchema,
  schoolRoleParamsSchema,
  schoolUserAccessParamsSchema,
  schoolUserPermissionOverrideParamsSchema,
  setUserPermissionOverrideSchema,
  userAccessParamsSchema,
  userPermissionOverrideParamsSchema,
} from '@/schema/edusphere/rbac.schema.js';

const addRbacRoutes = ({ router, handlers, systemAdmin }) => {
  const params = (tenantSchema, systemSchema) =>
    validateSchema({ params: systemAdmin ? systemSchema : tenantSchema });

  router.get(
    '/roles',
    ...(systemAdmin ? [params(null, schoolParamsSchema)] : []),
    checkPermissions('roles:read'),
    validateSchema({ query: listRolesQuerySchema }),
    handlers.listRoles,
  );
  router.post(
    '/roles',
    ...(systemAdmin ? [params(null, schoolParamsSchema)] : []),
    checkPermissions('roles:manage'),
    validateSchema({ body: createCustomRoleSchema }),
    handlers.createCustomRole,
  );
  router.get(
    '/roles/:roleId',
    checkPermissions('roles:read'),
    params(roleParamsSchema, schoolRoleParamsSchema),
    handlers.getRole,
  );
  router.put(
    '/roles/:roleId/permissions',
    checkPermissions('roles:manage'),
    params(roleParamsSchema, schoolRoleParamsSchema),
    validateSchema({ body: replaceRolePermissionsSchema }),
    handlers.replaceRolePermissions,
  );
  router.get(
    '/permissions',
    ...(systemAdmin ? [params(null, schoolParamsSchema)] : []),
    checkPermissions('roles:read'),
    validateSchema({ query: listPermissionsQuerySchema }),
    handlers.listPermissions,
  );
  router.get(
    '/permissions/:permissionId',
    checkPermissions('roles:read'),
    params(permissionParamsSchema, schoolPermissionParamsSchema),
    handlers.getPermission,
  );
  router.get(
    '/users/:userId',
    checkPermissions('roles:read'),
    params(userAccessParamsSchema, schoolUserAccessParamsSchema),
    handlers.getUserAccess,
  );
  router.post(
    '/users/:userId/role-assignments',
    checkPermissions('roles:manage'),
    params(userAccessParamsSchema, schoolUserAccessParamsSchema),
    validateSchema({ body: assignUserRoleSchema }),
    handlers.assignUserRole,
  );
  router.put(
    '/users/:userId/permission-overrides/:permissionId',
    checkPermissions('roles:manage'),
    params(userPermissionOverrideParamsSchema, schoolUserPermissionOverrideParamsSchema),
    validateSchema({ body: setUserPermissionOverrideSchema }),
    handlers.setUserPermissionOverride,
  );
};

export const tenantRbacRouter = Router();
tenantRbacRouter.use(validateToken, requirePasswordChanged, requireTenantContext);
addRbacRoutes({
  router: tenantRbacRouter,
  handlers: tenantRbacHandlers,
  systemAdmin: false,
});

export const systemRbacRouter = Router({ mergeParams: true });
systemRbacRouter.use(
  validateToken,
  requirePasswordChanged,
  checkUserType('SYSTEM_ADMIN'),
  checkPermissions('school:manage'),
);
addRbacRoutes({
  router: systemRbacRouter,
  handlers: systemRbacHandlers,
  systemAdmin: true,
});
