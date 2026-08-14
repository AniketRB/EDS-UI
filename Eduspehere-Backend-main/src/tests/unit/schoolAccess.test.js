import assert from 'node:assert/strict';
import test from 'node:test';
import { SCHOOL_ACCESS_MODES, authorizeSchoolAccess } from '@/domain/tenant/schoolAccess.js';

const schoolA = '11111111-1111-4111-8111-111111111111';
const schoolB = '22222222-2222-4222-8222-222222222222';

test('SystemAdmin selected-school access requires an explicit school id', () => {
  assert.deepEqual(
    authorizeSchoolAccess({
      actor: { id: 'system-user', kind: 'SYSTEM_ADMIN', schoolId: null },
      requestedSchoolId: schoolB,
      mode: SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL,
    }),
    {
      actorUserId: 'system-user',
      schoolId: schoolB,
      mode: SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL,
    },
  );
  assert.throws(() =>
    authorizeSchoolAccess({
      actor: { id: 'tenant-user', kind: 'PRINCIPAL', schoolId: schoolA },
      requestedSchoolId: schoolB,
      mode: SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL,
    }),
  );
});

test('tenant access derives its school exclusively from the canonical actor', () => {
  assert.equal(
    authorizeSchoolAccess({
      actor: { id: 'tenant-user', kind: 'PRINCIPAL', schoolId: schoolA },
      mode: SCHOOL_ACCESS_MODES.TENANT_OWN_SCHOOL,
    }).schoolId,
    schoolA,
  );
  assert.throws(
    () =>
      authorizeSchoolAccess({
        actor: { id: 'tenant-user', kind: 'PRINCIPAL', schoolId: schoolA },
        requestedSchoolId: schoolB,
        mode: SCHOOL_ACCESS_MODES.TENANT_OWN_SCHOOL,
      }),
    /must come from the authenticated user/,
  );
  assert.throws(() =>
    authorizeSchoolAccess({
      actor: { id: 'system-user', kind: 'SYSTEM_ADMIN', schoolId: null },
      mode: SCHOOL_ACCESS_MODES.TENANT_OWN_SCHOOL,
    }),
  );
});
