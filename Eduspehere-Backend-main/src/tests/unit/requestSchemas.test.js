import test from 'node:test';
import assert from 'node:assert/strict';
import { changePasswordSchema } from '@/schema/edusphere/auth.schema.js';
import {
  createSchoolSchema,
  inviteSchoolUserSchema,
  listSchoolUsersQuerySchema,
  listSchoolsQuerySchema,
  updateSchoolProfileSchema,
} from '@/schema/edusphere/onboarding.schema.js';

test('minimal school creation accepts only the name', () => {
  assert.equal(
    createSchoolSchema.parse({ school: { name: 'Sunrise School' } }).school.name,
    'Sunrise School',
  );
  assert.throws(
    () => createSchoolSchema.parse({ school: { name: 'Sunrise School', slug: 'client-owned' } }),
    /Unrecognized key/,
  );
});

test('school list query coerces and bounds pagination', () => {
  assert.deepEqual(listSchoolsQuerySchema.parse({}), { page: 1, limit: 20 });
  assert.deepEqual(listSchoolsQuerySchema.parse({ page: '2', limit: '10' }), {
    page: 2,
    limit: 10,
  });
  assert.throws(() => listSchoolsQuerySchema.parse({ page: '0' }));
  assert.throws(() => listSchoolsQuerySchema.parse({ limit: '101' }));
});

test('profile updates reject status and empty payloads', () => {
  assert.equal(
    updateSchoolProfileSchema.parse({ school: { contactEmail: 'hello@school.edu' } }).school
      .contactEmail,
    'hello@school.edu',
  );
  assert.throws(() => updateSchoolProfileSchema.parse({ school: {} }));
  assert.throws(() => updateSchoolProfileSchema.parse({ school: { status: 'SUSPENDED' } }));
  assert.equal(
    updateSchoolProfileSchema.parse({ school: { publicWallEnabled: false } }).school
      .publicWallEnabled,
    false,
  );
});

test('school user list filters are coerced and bounded', () => {
  assert.deepEqual(listSchoolUsersQuerySchema.parse({}), { page: 1, limit: 20 });
  assert.deepEqual(
    listSchoolUsersQuerySchema.parse({
      page: '2',
      limit: '25',
      kind: 'PRINCIPAL',
      status: 'INVITED',
    }),
    { page: 2, limit: 25, kind: 'PRINCIPAL', status: 'INVITED' },
  );
  assert.throws(() => listSchoolUsersQuerySchema.parse({ kind: 'SYSTEM_ADMIN' }));
  assert.throws(() => listSchoolUsersQuerySchema.parse({ limit: '101' }));
});

test('school user invitation accepts only principal and school-admin identities', () => {
  const parsed = inviteSchoolUserSchema.parse({
    user: {
      fullName: '  Priya Sharma  ',
      email: 'Priya@School.EDU',
      kind: 'PRINCIPAL',
    },
  });
  assert.equal(parsed.user.fullName, 'Priya Sharma');
  assert.equal(parsed.user.email, 'Priya@School.EDU');
  assert.throws(() =>
    inviteSchoolUserSchema.parse({
      user: { fullName: 'Teacher One', email: 'teacher@school.edu', kind: 'TEACHER' },
    }),
  );
  assert.throws(() =>
    inviteSchoolUserSchema.parse({
      user: {
        fullName: 'Admin One',
        email: 'admin@school.edu',
        kind: 'SCHOOL_ADMIN',
        password: 'client-controlled',
      },
    }),
  );
});

test('password change accepts the student minimum and requires a distinct password', () => {
  assert.equal(
    changePasswordSchema.parse({
      currentPassword: 'Temporary-Password1!',
      newPassword: 'A-New-Password2!',
    }).newPassword,
    'A-New-Password2!',
  );
  assert.equal(
    changePasswordSchema.parse({
      currentPassword: 'OldPass1',
      newPassword: 'NewPass2',
    }).newPassword,
    'NewPass2',
  );
  assert.throws(() =>
    changePasswordSchema.parse({
      currentPassword: 'Temporary-Password1!',
      newPassword: 'Short7!',
    }),
  );
  assert.throws(() =>
    changePasswordSchema.parse({
      currentPassword: 'Same-Password1!',
      newPassword: 'Same-Password1!',
    }),
  );
});
