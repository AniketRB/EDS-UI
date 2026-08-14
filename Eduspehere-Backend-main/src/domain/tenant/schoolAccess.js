import { CustomError } from '@/services/core/CustomResponse.js';

export const SCHOOL_ACCESS_MODES = Object.freeze({
  SYSTEM_ADMIN_SELECTED_SCHOOL: 'SYSTEM_ADMIN_SELECTED_SCHOOL',
  TENANT_OWN_SCHOOL: 'TENANT_OWN_SCHOOL',
});

export const authorizeSchoolAccess = ({ actor, requestedSchoolId, mode }) => {
  const actorUserId = actor?.id ?? actor?.userId;
  const actorKind = actor?.kind ?? actor?.userType;
  if (!actorUserId || !actorKind) throw new CustomError('Authenticated actor is required', 403);

  if (mode === SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL) {
    if (actorKind !== 'SYSTEM_ADMIN') {
      throw new CustomError('SystemAdmin access is required', 403);
    }
    if (!requestedSchoolId) throw new CustomError('School id is required', 400);
    return { actorUserId, schoolId: requestedSchoolId, mode };
  }

  if (mode === SCHOOL_ACCESS_MODES.TENANT_OWN_SCHOOL) {
    if (actorKind === 'SYSTEM_ADMIN' || !actor.schoolId) {
      throw new CustomError('A school tenant context is required', 403);
    }
    if (requestedSchoolId !== undefined && requestedSchoolId !== null) {
      throw new CustomError('Tenant school id must come from the authenticated user', 400);
    }
    return { actorUserId, schoolId: actor.schoolId, mode };
  }

  throw new CustomError('Unsupported school access mode', 500);
};

export const schoolAuditSource = (mode, { systemAdmin, tenant }) =>
  mode === SCHOOL_ACCESS_MODES.TENANT_OWN_SCHOOL ? tenant : systemAdmin;
