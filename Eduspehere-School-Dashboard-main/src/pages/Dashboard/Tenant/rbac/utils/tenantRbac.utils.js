import {
  tenantCustomRoleSchema,
  tenantPermissionOverrideSchema,
  tenantRoleAssignmentSchema,
  tenantRolePermissionSchema,
} from "../schemas/tenantRbac.schemas.js";

const systemRoleKinds = Object.freeze({
  principal: "PRINCIPAL",
  "school-admin": "SCHOOL_ADMIN",
  teacher: "TEACHER",
  student: "STUDENT",
});

const normalizedIds = (ids = []) => [...new Set(ids.filter(Boolean))];

const assertGrantablePermissions = (
  permissionIds,
  permissions,
  actorPermissionSlugs,
) => {
  const permissionsById = new Map(
    permissions.map((permission) => [permission.id, permission]),
  );
  const held = new Set(actorPermissionSlugs);
  const invalid = permissionIds.filter((permissionId) => {
    const permission = permissionsById.get(permissionId);
    return !permission || !held.has(permission.slug);
  });
  if (invalid.length) {
    throw new Error("You can grant only permissions you currently hold.");
  }
};

export const getTenantRoleMutationBlock = ({ actorKind, canManage, role }) => {
  if (!canManage) return "Your access is read-only.";
  if (!role) return "Select a role to review.";
  if (role.slug === "principal") {
    return "The Principal role is protected in the school workspace.";
  }
  if (actorKind === "SCHOOL_ADMIN" && role.isSystem) {
    return "School Admins cannot change system roles.";
  }
  return null;
};

export const getTenantUserMutationBlock = ({
  actorUserId,
  canManage,
  targetUser,
}) => {
  if (!canManage) return "Your access is read-only.";
  if (!targetUser) return "Select a school user to manage access.";
  if (String(actorUserId) === String(targetUser.id)) {
    return "You cannot change your own roles or permission overrides.";
  }
  if (targetUser.kind === "PRINCIPAL") {
    return "Principal access is protected in the school workspace.";
  }
  return null;
};

export const canAssignTenantRole = (role, targetUser) => {
  if (!role || !targetUser || role.slug === "principal") return false;
  if (!role.isSystem) return true;
  const expectedKind = systemRoleKinds[role.slug];
  return Boolean(expectedKind && expectedKind === targetUser.kind);
};

export const canActorGrantTenantRole = (role, actorPermissionSlugs) => {
  if (
    !role ||
    !Array.isArray(role.permissions) ||
    !Array.isArray(actorPermissionSlugs)
  )
    return false;
  const held = new Set(actorPermissionSlugs);
  return role.permissions.every((permission) => held.has(permission.slug));
};

export const getAssignableTenantRoles = (
  roles,
  targetUser,
  actorPermissionSlugs,
) =>
  roles.filter(
    (role) =>
      canAssignTenantRole(role, targetUser) &&
      canActorGrantTenantRole(role, actorPermissionSlugs),
  );

export const groupTenantPermissions = (permissions = []) => {
  const groups = new Map();
  permissions.forEach((permission) => {
    const moduleName = permission.module || "other";
    const current = groups.get(moduleName) ?? [];
    current.push(permission);
    groups.set(moduleName, current);
  });
  return [...groups.entries()]
    .map(([moduleName, items]) => ({
      moduleName,
      items: [...items].sort((left, right) =>
        left.name.localeCompare(right.name),
      ),
    }))
    .sort((left, right) => left.moduleName.localeCompare(right.moduleName));
};

export const buildTenantCustomRolePayload = (
  values,
  permissions,
  actorPermissions,
) => {
  const parsed = tenantCustomRoleSchema.parse({
    ...values,
    permissionIds: normalizedIds(values.permissionIds),
  });
  assertGrantablePermissions(
    parsed.permissionIds,
    permissions,
    actorPermissions,
  );
  return {
    role: {
      name: parsed.name,
      ...(parsed.description ? { description: parsed.description } : {}),
      permissionIds: parsed.permissionIds,
    },
  };
};

export const buildTenantRolePermissionPayload = (
  permissionIds,
  permissions,
  actorPermissions,
) => {
  const parsed = tenantRolePermissionSchema.parse({
    permissionIds: normalizedIds(permissionIds),
  });
  assertGrantablePermissions(
    parsed.permissionIds,
    permissions,
    actorPermissions,
  );
  return parsed;
};

const toIso = (value) => {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime()))
    throw new Error("Enter a valid date and time.");
  return date.toISOString();
};

export const buildTenantRoleAssignmentPayload = (values) => {
  const parsed = tenantRoleAssignmentSchema.parse(values);
  const startsAt = toIso(parsed.startsAt);
  const endsAt = toIso(parsed.endsAt);
  return {
    roleId: parsed.roleId,
    ...(startsAt ? { startsAt } : {}),
    ...(endsAt ? { endsAt } : {}),
  };
};

export const buildTenantPermissionOverridePayload = (values) => {
  const parsed = tenantPermissionOverrideSchema.parse(values);
  return { allowed: parsed.allowed, reason: parsed.reason };
};

export const isTenantPermissionGrantable = (permission, actorPermissions) =>
  actorPermissions.includes(permission.slug);

export const normalizeTenantRbacPagination = (pagination) => ({
  page: Number(pagination?.page ?? 1),
  limit: Number(pagination?.limit ?? 100),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
});

export const formatTenantRbacDate = (value) => {
  if (!value) return "No expiry";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const isTenantRoleAssignmentActive = (assignment, now = new Date()) =>
  new Date(assignment.startsAt) <= now &&
  (!assignment.endsAt || new Date(assignment.endsAt) > now);

export const getTenantRbacErrorMessage = (error) =>
  error?.message ||
  error?.error?.message ||
  "Access management could not be completed.";
