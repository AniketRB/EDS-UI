/**
 * Checks effective permission slugs from the authenticated EduSphere session.
 * Arrays use OR semantics because several pages support distinct read/manage roles.
 */
export const hasPermission = (user, permission) => {
  if (!permission) return true;
  if (["SYSTEM_ADMIN", "SystemAdmin"].includes(user?.kind ?? user?.userType)) {
    return true;
  }
  const required = Array.isArray(permission) ? permission : [permission];
  const effective = Array.isArray(user?.permissions) ? user.permissions : [];
  return required.some((slug) => effective.includes(slug));
};
