import { SCHOOL_ACCESS_MODES } from '@/domain/tenant/schoolAccess.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RbacService } from '@/services/v1/edusphereRbac.service.js';

const TENANT_ACCESS = SCHOOL_ACCESS_MODES.TENANT_OWN_SCHOOL;
const SYSTEM_ACCESS = SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL;

const selectedSchoolId = (req, accessMode) =>
  accessMode === SYSTEM_ACCESS ? req.params.schoolId : undefined;

const handle = (operation) => async (req, res) => {
  try {
    return await operation(req, res);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

const handlersFor = (accessMode) => ({
  listRoles: handle(async (req, res) => {
    const data = await RbacService.listRoles({
      schoolId: selectedSchoolId(req, accessMode),
      actor: req.user,
      accessMode,
      query: req.query,
    });
    return APIResponse.success(res, data, 'Roles fetched successfully');
  }),

  getRole: handle(async (req, res) => {
    const data = await RbacService.getRole({
      schoolId: selectedSchoolId(req, accessMode),
      roleId: req.params.roleId,
      actor: req.user,
      accessMode,
    });
    return APIResponse.success(res, data, 'Role fetched successfully');
  }),

  createCustomRole: handle(async (req, res) => {
    const data = await RbacService.createCustomRole({
      schoolId: selectedSchoolId(req, accessMode),
      role: req.body.role,
      actor: req.user,
      accessMode,
    });
    return APIResponse.success(res, data, 'Custom role created successfully', 201);
  }),

  replaceRolePermissions: handle(async (req, res) => {
    const data = await RbacService.replaceRolePermissions({
      schoolId: selectedSchoolId(req, accessMode),
      roleId: req.params.roleId,
      permissionIds: req.body.permissionIds,
      actor: req.user,
      accessMode,
    });
    return APIResponse.success(res, data, 'Role permissions updated successfully');
  }),

  listPermissions: handle(async (req, res) => {
    const data = await RbacService.listPermissions({
      schoolId: selectedSchoolId(req, accessMode),
      actor: req.user,
      accessMode,
      query: req.query,
    });
    return APIResponse.success(res, data, 'Permissions fetched successfully');
  }),

  getPermission: handle(async (req, res) => {
    const data = await RbacService.getPermission({
      schoolId: selectedSchoolId(req, accessMode),
      permissionId: req.params.permissionId,
      actor: req.user,
      accessMode,
    });
    return APIResponse.success(res, data, 'Permission fetched successfully');
  }),

  getUserAccess: handle(async (req, res) => {
    const data = await RbacService.getUserAccess({
      schoolId: selectedSchoolId(req, accessMode),
      userId: req.params.userId,
      actor: req.user,
      accessMode,
    });
    return APIResponse.success(res, data, 'User access fetched successfully');
  }),

  assignUserRole: handle(async (req, res) => {
    const data = await RbacService.assignUserRole({
      schoolId: selectedSchoolId(req, accessMode),
      userId: req.params.userId,
      assignment: req.body,
      actor: req.user,
      accessMode,
    });
    return APIResponse.success(res, data, 'User role assigned successfully', 201);
  }),

  setUserPermissionOverride: handle(async (req, res) => {
    const data = await RbacService.setUserPermissionOverride({
      schoolId: selectedSchoolId(req, accessMode),
      userId: req.params.userId,
      permissionId: req.params.permissionId,
      override: req.body,
      actor: req.user,
      accessMode,
    });
    return APIResponse.success(res, data, 'User permission override saved successfully');
  }),
});

export const tenantRbacHandlers = handlersFor(TENANT_ACCESS);
export const systemRbacHandlers = handlersFor(SYSTEM_ACCESS);
