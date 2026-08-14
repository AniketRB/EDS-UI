import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEffectivePermissions,
  getActiveRoleSlugs,
} from '@/domain/identity/effectivePermissions.js';

const now = new Date('2026-07-12T00:00:00.000Z');
const permission = (slug, schoolId = 'school-a') => ({ permission: { slug, schoolId } });
const role = ({ slug, permissions, schoolId = 'school-a', startsAt, endsAt }) => ({
  startsAt: startsAt ?? new Date('2026-01-01T00:00:00.000Z'),
  endsAt: endsAt ?? null,
  role: { slug, schoolId, permissions },
});

test('effective permissions use only active same-tenant roles and honor overrides', () => {
  const user = {
    schoolId: 'school-a',
    roles: [
      role({
        slug: 'teacher',
        permissions: [permission('academics:read'), permission('quiz:manage')],
      }),
      role({
        slug: 'expired-role',
        permissions: [permission('roles:manage')],
        endsAt: new Date('2026-01-02T00:00:00.000Z'),
      }),
      role({
        slug: 'foreign-role',
        schoolId: 'school-b',
        permissions: [permission('school:users:manage', 'school-b')],
      }),
    ],
    permissionOverrides: [
      { allowed: false, permission: { slug: 'quiz:manage', schoolId: 'school-a' } },
      { allowed: true, permission: { slug: 'wall:submit', schoolId: 'school-a' } },
      { allowed: true, permission: { slug: 'roles:manage', schoolId: 'school-b' } },
    ],
  };

  assert.deepEqual(getActiveRoleSlugs(user, now), ['teacher']);
  assert.deepEqual(buildEffectivePermissions(user, now), ['academics:read', 'wall:submit']);
});
