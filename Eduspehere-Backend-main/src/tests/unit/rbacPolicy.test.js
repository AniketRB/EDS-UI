import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertNoSelfAccessMutation,
  assertPermissionsCanBeGranted,
  assertPermissionsCompatibleWithUserKind,
  assertRoleCanBeAssigned,
  assertTenantRoleMutationAllowed,
  assertTenantTargetAllowed,
  createCustomRoleSlug,
  normalizeCustomRoleName,
} from '@/domain/identity/rbacPolicy.js';
import {
  assignUserRoleSchema,
  createCustomRoleSchema,
  replaceRolePermissionsSchema,
  setUserPermissionOverrideSchema,
} from '@/schema/edusphere/rbac.schema.js';

const permission = (slug) => ({ slug });

test('custom role names and slugs are canonical and server owned', () => {
  assert.equal(normalizeCustomRoleName('  Class   Mentor  '), 'Class Mentor');
  assert.equal(createCustomRoleSlug('  Class   Mentor  '), 'class-mentor');
  assert.throws(() => createCustomRoleSlug('✨✨'), /letters or numbers/);

  assert.equal(
    createCustomRoleSchema.safeParse({
      role: {
        name: 'Class Mentor',
        permissionIds: [],
        slug: 'principal',
      },
    }).success,
    false,
  );
  assert.equal(
    createCustomRoleSchema.safeParse({
      role: {
        name: 'Class Mentor',
        permissionIds: [],
        isSystem: true,
        schoolId: '11111111-1111-4111-8111-111111111111',
      },
    }).success,
    false,
  );
});

test('tenant role policies protect the Principal and system roles', () => {
  const principalRole = { slug: 'principal', isSystem: true };
  const teacherRole = { slug: 'teacher', isSystem: true };

  assert.throws(
    () => assertTenantRoleMutationAllowed('PRINCIPAL', principalRole),
    /Principal role cannot be changed/,
  );
  assert.throws(
    () => assertTenantRoleMutationAllowed('SCHOOL_ADMIN', teacherRole),
    /cannot change system roles/,
  );
  assert.doesNotThrow(() => assertTenantRoleMutationAllowed('PRINCIPAL', teacherRole));
  assert.doesNotThrow(() =>
    assertTenantRoleMutationAllowed('SCHOOL_ADMIN', {
      slug: 'class-mentor',
      isSystem: false,
    }),
  );
});

test('role assignment and overrides cannot mutate self or a tenant Principal', () => {
  assert.throws(
    () => assertNoSelfAccessMutation('actor-id', 'actor-id'),
    /cannot change their own/,
  );
  assert.throws(
    () => assertTenantTargetAllowed({ kind: 'PRINCIPAL' }),
    /Principal access cannot be changed/,
  );
  assert.throws(
    () =>
      assertRoleCanBeAssigned({ slug: 'principal', isSystem: true }, { kind: 'PRINCIPAL' }, true),
    /Principal role cannot be assigned/,
  );
  assert.throws(
    () => assertRoleCanBeAssigned({ slug: 'teacher', isSystem: true }, { kind: 'STUDENT' }, false),
    /matching user kind/,
  );
});

test('granting is restricted to the actor canonical effective permission set', () => {
  assert.doesNotThrow(() =>
    assertPermissionsCanBeGranted(
      [permission('roles:read')],
      new Set(['roles:read', 'roles:manage']),
    ),
  );
  assert.throws(
    () =>
      assertPermissionsCanBeGranted([permission('audit:view-school')], new Set(['roles:manage'])),
    /do not effectively hold/,
  );
});

test('sent-notice permissions cannot cross their intended user kinds', () => {
  assert.doesNotThrow(() =>
    assertPermissionsCompatibleWithUserKind(
      [{ slug: 'notifications:sent:read-own', name: 'View Own Sent Notices' }],
      'TEACHER',
    ),
  );
  assert.doesNotThrow(() =>
    assertPermissionsCompatibleWithUserKind(
      [{ slug: 'notifications:sent:read-school', name: 'View School Sent Notices' }],
      'PRINCIPAL',
    ),
  );
  assert.throws(
    () =>
      assertPermissionsCompatibleWithUserKind(
        [{ slug: 'notifications:sent:read-school', name: 'View School Sent Notices' }],
        'TEACHER',
      ),
    /cannot be assigned to teacher users/,
  );
  assert.throws(
    () =>
      assertPermissionsCompatibleWithUserKind(
        [{ slug: 'notifications:sent:read-own', name: 'View Own Sent Notices' }],
        'SCHOOL_ADMIN',
      ),
    /cannot be assigned to school admin users/,
  );
});

test('RBAC mutation schemas reject duplicate IDs, unknown fields, and invalid windows', () => {
  const permissionId = '11111111-1111-4111-8111-111111111111';
  const roleId = '22222222-2222-4222-8222-222222222222';

  assert.equal(
    replaceRolePermissionsSchema.safeParse({
      permissionIds: [permissionId, permissionId],
    }).success,
    false,
  );
  assert.equal(
    assignUserRoleSchema.safeParse({
      roleId,
      startsAt: '2026-07-20T10:00:00.000Z',
      endsAt: '2026-07-20T09:00:00.000Z',
    }).success,
    false,
  );
  assert.equal(assignUserRoleSchema.safeParse({ roleId, schoolId: permissionId }).success, false);
  assert.equal(
    setUserPermissionOverrideSchema.safeParse({ allowed: true, reason: 'x' }).success,
    false,
  );
});
