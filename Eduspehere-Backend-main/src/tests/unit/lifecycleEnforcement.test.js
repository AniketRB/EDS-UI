import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  assertAccountCanAuthenticate,
  getAccountAccessFailure,
} from '@/domain/identity/accountLifecycle.js';
import {
  SCHOOL_STATUS_TRANSITIONS,
  assertSchoolStatusTransition,
} from '@/domain/tenant/schoolLifecycle.js';
import { updateSchoolStatusSchema } from '@/schema/edusphere/onboarding.schema.js';

const activeSchool = { status: 'ACTIVE' };

test('account lifecycle permits active users and valid first-login invitations only', () => {
  assert.doesNotThrow(() =>
    assertAccountCanAuthenticate({
      status: 'ACTIVE',
      mustChangePassword: false,
      school: activeSchool,
    }),
  );
  assert.doesNotThrow(() =>
    assertAccountCanAuthenticate({
      status: 'INVITED',
      mustChangePassword: true,
      school: { status: 'TRIAL' },
    }),
  );
  assert.deepEqual(
    getAccountAccessFailure({
      status: 'INVITED',
      mustChangePassword: false,
      school: activeSchool,
    }),
    { message: 'User account is not active', statusCode: 403 },
  );
  for (const status of ['INACTIVE', 'LOCKED', 'ARCHIVED']) {
    assert.equal(
      getAccountAccessFailure({ status, mustChangePassword: false, school: activeSchool })
        .statusCode,
      403,
    );
  }
});

test('suspended and archived schools share a safe unavailable error', () => {
  for (const status of ['SUSPENDED', 'ARCHIVED']) {
    assert.deepEqual(
      getAccountAccessFailure({
        status: 'ACTIVE',
        mustChangePassword: false,
        school: { status },
      }),
      { message: 'School access is unavailable', statusCode: 403 },
    );
  }
});

test('school status transitions allow only activation, suspension, and reactivation', () => {
  assert.deepEqual(SCHOOL_STATUS_TRANSITIONS, {
    TRIAL: ['ACTIVE', 'SUSPENDED'],
    ACTIVE: ['SUSPENDED'],
    SUSPENDED: ['ACTIVE'],
    ARCHIVED: [],
  });
  assert.equal(assertSchoolStatusTransition('TRIAL', 'ACTIVE'), true);
  assert.equal(assertSchoolStatusTransition('ACTIVE', 'SUSPENDED'), true);
  assert.equal(assertSchoolStatusTransition('SUSPENDED', 'ACTIVE'), true);
  assert.throws(() => assertSchoolStatusTransition('ACTIVE', 'ACTIVE'));
  assert.throws(() => assertSchoolStatusTransition('ACTIVE', 'TRIAL'));
  assert.throws(() => assertSchoolStatusTransition('ARCHIVED', 'ACTIVE'));

  assert.deepEqual(updateSchoolStatusSchema.parse({ status: 'SUSPENDED' }), {
    status: 'SUSPENDED',
  });
  assert.throws(() => updateSchoolStatusSchema.parse({ status: 'TRIAL' }));
  assert.throws(() => updateSchoolStatusSchema.parse({ status: 'ARCHIVED' }));
  assert.throws(() =>
    updateSchoolStatusSchema.parse({ status: 'ACTIVE', schoolId: crypto.randomUUID() }),
  );
});
