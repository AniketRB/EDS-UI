const sameScope = (left, right) => (left ?? null) === (right ?? null);

export const isRoleAssignmentActive = (userRole, now = new Date()) =>
  userRole.startsAt <= now && (!userRole.endsAt || userRole.endsAt > now);

export const getActiveRoleSlugs = (user, now = new Date()) =>
  (user.roles ?? [])
    .filter(
      (userRole) =>
        isRoleAssignmentActive(userRole, now) && sameScope(userRole.role?.schoolId, user.schoolId),
    )
    .map((userRole) => userRole.role.slug);

export const buildEffectivePermissions = (user, now = new Date()) => {
  const rolePermissions = (user.roles ?? [])
    .filter(
      (userRole) =>
        isRoleAssignmentActive(userRole, now) && sameScope(userRole.role?.schoolId, user.schoolId),
    )
    .flatMap((userRole) =>
      (userRole.role.permissions ?? [])
        .filter((mapping) => sameScope(mapping.permission?.schoolId, user.schoolId))
        .map((mapping) => mapping.permission.slug),
    );

  const scopedOverrides = (user.permissionOverrides ?? []).filter((override) =>
    sameScope(override.permission?.schoolId, user.schoolId),
  );
  const denied = new Set(
    scopedOverrides
      .filter((override) => !override.allowed)
      .map((override) => override.permission.slug),
  );
  const granted = scopedOverrides
    .filter((override) => override.allowed)
    .map((override) => override.permission.slug);

  return [...new Set([...rolePermissions, ...granted].filter((slug) => !denied.has(slug)))].sort();
};
