import {
  getSessionKind,
  getSessionUserId,
  isTenantStaffSession,
} from "../../../Auth/utils/session.utils.js";

const validateTenantContextCollections = (context) => {
  if (!context?.user || !context?.school) {
    return {
      valid: false,
      reason: "Canonical school and user context is missing.",
    };
  }
  if (context.user.mustChangePassword !== false) {
    return {
      valid: false,
      reason: "The tenant context still requires a password change.",
    };
  }
  for (const key of [
    "roles",
    "permissions",
    "availableRoles",
    "features",
    "configuration",
  ]) {
    if (!Array.isArray(context[key])) {
      return { valid: false, reason: `The tenant context is missing ${key}.` };
    }
  }
  return { valid: true, reason: null };
};

export const validateTenantContext = (
  session,
  context,
  viewingAsSession = null,
) => {
  if (!isTenantStaffSession(session)) {
    return {
      valid: false,
      reason: "The current session is not a tenant staff identity.",
    };
  }
  const collectionValidation = validateTenantContextCollections(context);
  if (!collectionValidation.valid) return collectionValidation;

  if (viewingAsSession) {
    if (
      !["PRINCIPAL", "SCHOOL_ADMIN"].includes(getSessionKind(session)) ||
      !Array.isArray(session.permissions) ||
      !session.permissions.includes("viewing-as:manage")
    ) {
      return {
        valid: false,
        reason:
          "The original administrator is not allowed to manage Viewing As.",
      };
    }
    if (getSessionKind(context.user) !== "TEACHER") {
      return {
        valid: false,
        reason: "The staff dashboard can only project a teacher target.",
      };
    }
    if (
      viewingAsSession.target?.id &&
      String(viewingAsSession.target.id) !== String(context.user.id)
    ) {
      return {
        valid: false,
        reason:
          "The projected teacher does not match the selected support target.",
      };
    }
    if (
      !session.schoolId ||
      !context.user.schoolId ||
      String(session.schoolId) !== String(context.user.schoolId) ||
      String(context.user.schoolId) !== String(context.school.id)
    ) {
      return {
        valid: false,
        reason: "The Viewing As projection crossed a tenant boundary.",
      };
    }
    return { valid: true, reason: null };
  }

  if (String(getSessionUserId(session)) !== String(context.user.id)) {
    return {
      valid: false,
      reason: "The school context belongs to a different user.",
    };
  }
  if (getSessionKind(session) !== getSessionKind(context.user)) {
    return {
      valid: false,
      reason: "The school context returned a different staff kind.",
    };
  }
  if (
    !session.schoolId ||
    !context.user.schoolId ||
    String(session.schoolId) !== String(context.user.schoolId) ||
    String(context.user.schoolId) !== String(context.school.id)
  ) {
    return {
      valid: false,
      reason: "The school context crossed a tenant boundary.",
    };
  }
  return { valid: true, reason: null };
};

export const tenantKindLabels = Object.freeze({
  PRINCIPAL: "Principal",
  SCHOOL_ADMIN: "School Admin",
  TEACHER: "Teacher",
});

export const getTenantKindLabel = (value) =>
  tenantKindLabels[getSessionKind({ kind: value })] || value || "Staff";

export const formatTenantKeyLabel = (key) =>
  String(key ?? "")
    .replace(/\.enabled$/, "")
    .replace(/[._-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (character) => character.toUpperCase());

export const hasTenantPermission = (context, permission) =>
  Array.isArray(context?.permissions) &&
  context.permissions.includes(permission);

export const hasAnyTenantPermission = (context, permissions) =>
  permissions.some((permission) => hasTenantPermission(context, permission));

export const isTenantFeatureEnabled = (context, key) =>
  Array.isArray(context?.features) &&
  context.features.some(
    (feature) => feature.key === key && feature.enabled === true,
  );

export const getFeatureReadiness = (feature) => {
  if (!feature.launchReady) {
    return {
      label: "Launch gated",
      variant: "secondary",
      description: "Backend launch requirements are not complete.",
    };
  }
  if (feature.enabled) {
    return {
      label: "Enabled",
      variant: "default",
      description: "This capability is available for the school.",
    };
  }
  return {
    label: "Ready, disabled",
    variant: "outline",
    description: "The capability is launch-ready but currently disabled.",
  };
};

export const getTenantContextErrorStatus = (error) =>
  Number(error?.response?.status ?? error?.status ?? error?.statusCode ?? 0);

export const getTenantContextErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "School context could not be loaded. Please try again.";
