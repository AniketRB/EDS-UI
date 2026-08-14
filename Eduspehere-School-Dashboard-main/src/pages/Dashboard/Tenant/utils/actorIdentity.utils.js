import { PERMISSIONS } from "../../../../utils/permissions.constants.js";
import {
  hasAnyTenantPermission,
  hasTenantPermission,
} from "./tenantContext.utils.js";

const STAFF_KINDS = new Set(["PRINCIPAL", "SCHOOL_ADMIN", "TEACHER"]);
const ADMIN_KINDS = new Set(["PRINCIPAL", "SCHOOL_ADMIN"]);

const sameId = (left, right) =>
  left !== null &&
  left !== undefined &&
  right !== null &&
  right !== undefined &&
  String(left) === String(right);

/**
 * Resolve UX-16's canonical destination without treating the link as an
 * authorization boundary. Callers must positively attest that the actor came
 * from the current tenant and, for teacher/student data, an authorized
 * relationship-scoped response.
 */
export const getCanonicalActorPath = ({
  actor,
  tenantContext,
  tenantScoped = false,
  relationshipScoped = false,
  identityHidden = false,
}) => {
  const userId = actor?.userId;
  const kind = actor?.kind;
  const viewer = tenantContext?.user;

  if (
    identityHidden ||
    !tenantScoped ||
    !userId ||
    !kind ||
    !viewer?.id ||
    !viewer?.kind
  ) {
    return null;
  }

  if (sameId(userId, viewer.id) && STAFF_KINDS.has(kind)) {
    return "/dashboard/tenant/staff-profile";
  }

  if (kind === "STUDENT") {
    const canReadStudentProfiles = hasAnyTenantPermission(tenantContext, [
      PERMISSIONS.VIEW_ASSIGNED_GROWTH,
      PERMISSIONS.VIEW_TENANT_ACADEMICS,
    ]);
    if (!canReadStudentProfiles) return null;
    if (!ADMIN_KINDS.has(viewer.kind) && !(viewer.kind === "TEACHER" && relationshipScoped)) {
      return null;
    }
    return `/dashboard/tenant/students/${encodeURIComponent(userId)}/profile`;
  }

  if (
    kind === "TEACHER" &&
    ADMIN_KINDS.has(viewer.kind) &&
    hasTenantPermission(tenantContext, PERMISSIONS.MANAGE_TENANT_USERS)
  ) {
    return `/dashboard/tenant/people/faculty/${encodeURIComponent(userId)}`;
  }

  return null;
};
