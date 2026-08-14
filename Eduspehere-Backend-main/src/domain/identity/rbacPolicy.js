import slugify from 'slugify';
import { SCHOOL_ACCESS_MODES } from '@/domain/tenant/schoolAccess.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const SYSTEM_ROLE_KINDS = Object.freeze({
  principal: 'PRINCIPAL',
  'school-admin': 'SCHOOL_ADMIN',
  teacher: 'TEACHER',
  student: 'STUDENT',
});

const PERMISSION_ALLOWED_USER_KINDS = Object.freeze({
  'notifications:sent:read-own': new Set(['TEACHER']),
  'notifications:sent:read-school': new Set(['PRINCIPAL', 'SCHOOL_ADMIN']),
});

export const normalizeCustomRoleName = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ');

export const createCustomRoleSlug = (name) => {
  const slug = slugify(normalizeCustomRoleName(name), {
    lower: true,
    strict: true,
    trim: true,
  }).slice(0, 80);
  if (!slug) throw new CustomError('Role name must contain letters or numbers', 400);
  return slug;
};

export const isTenantRbacAccess = (accessMode) =>
  accessMode === SCHOOL_ACCESS_MODES.TENANT_OWN_SCHOOL;

export const assertNoSelfAccessMutation = (actorUserId, targetUserId) => {
  if (actorUserId === targetUserId) {
    throw new CustomError('Actors cannot change their own role or permission overrides', 403);
  }
};

export const assertTenantRoleMutationAllowed = (actorKind, role) => {
  if (role.slug === 'principal') {
    throw new CustomError('The Principal role cannot be changed from a school workspace', 403);
  }
  if (actorKind === 'SCHOOL_ADMIN' && role.isSystem) {
    throw new CustomError('School administrators cannot change system roles', 403);
  }
};

export const assertTenantTargetAllowed = (targetUser) => {
  if (targetUser.kind === 'PRINCIPAL') {
    throw new CustomError('Principal access cannot be changed from a school workspace', 403);
  }
};

export const assertRoleCanBeAssigned = (role, targetUser, tenantAccess) => {
  if (tenantAccess && role.slug === 'principal') {
    throw new CustomError('The Principal role cannot be assigned from a school workspace', 403);
  }
  const expectedKind = role.isSystem ? SYSTEM_ROLE_KINDS[role.slug] : null;
  if (expectedKind && expectedKind !== targetUser.kind) {
    throw new CustomError('System roles can only be assigned to their matching user kind', 400);
  }
};

export const assertPermissionsCanBeGranted = (permissions, effectivePermissionSlugs) => {
  const missing = permissions.filter(
    (permission) => !effectivePermissionSlugs.has(permission.slug),
  );
  if (missing.length > 0) {
    throw new CustomError('You cannot grant a permission you do not effectively hold', 403);
  }
};

export const assertPermissionsCompatibleWithUserKind = (permissions, userKind) => {
  const incompatible = permissions.find((permission) => {
    const allowedKinds = PERMISSION_ALLOWED_USER_KINDS[permission.slug];
    return allowedKinds && !allowedKinds.has(userKind);
  });
  if (incompatible) {
    throw new CustomError(
      `${incompatible.name} cannot be assigned to ${String(userKind).toLowerCase().replaceAll('_', ' ')} users`,
      400,
    );
  }
};
