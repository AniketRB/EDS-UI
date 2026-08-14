import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateTemporaryPassword,
  hashSchoolUserInvitationRequest,
  normalizeInvitedUserEmail,
  normalizeInvitedUserName,
  normalizeInvitedUserProfile,
  roleSlugForInvitedUserKind,
} from '@/domain/identity/schoolUserInvitation.js';
import { getSchoolUserCredentialRecipientType } from '@/services/v1/schoolUserCredentialDelivery.service.js';

test('invited user identity values are normalized consistently', () => {
  assert.equal(normalizeInvitedUserName('  Priya   Sharma  '), 'Priya Sharma');
  assert.equal(normalizeInvitedUserEmail('  Priya@School.EDU '), 'priya@school.edu');
  assert.equal(roleSlugForInvitedUserKind('PRINCIPAL'), 'principal');
  assert.equal(roleSlugForInvitedUserKind('SCHOOL_ADMIN'), 'school-admin');
  assert.equal(roleSlugForInvitedUserKind('TEACHER'), 'teacher');
  assert.equal(roleSlugForInvitedUserKind('STUDENT'), 'student');
  assert.deepEqual(
    normalizeInvitedUserProfile('TEACHER', {
      employeeNo: ' t-100 ',
      title: '  Senior   Teacher ',
    }),
    { employeeNo: 'T-100', title: 'Senior Teacher' },
  );
  assert.deepEqual(
    normalizeInvitedUserProfile('STUDENT', { admissionNo: ' adm-9 ', rollNo: ' r-4 ' }),
    { admissionNo: 'ADM-9', rollNo: 'R-4' },
  );
});

test('temporary credentials use a strong cryptographic shape', () => {
  const password = generateTemporaryPassword();
  assert.equal(password.length, 20);
  assert.match(password, /[A-Z]/);
  assert.match(password, /[a-z]/);
  assert.match(password, /[0-9]/);
  assert.match(password, /[!@#$%^&*_-]/);
  assert.notEqual(password, generateTemporaryPassword());
  assert.throws(() => generateTemporaryPassword(8));
});

test('credential delivery selects the correct staff or student application', () => {
  assert.equal(getSchoolUserCredentialRecipientType('STUDENT'), 'Student');
  assert.equal(getSchoolUserCredentialRecipientType('TEACHER'), 'User');
  assert.equal(getSchoolUserCredentialRecipientType('SCHOOL_ADMIN'), 'User');
});

test('invitation request hashes normalize identity and bind the school', () => {
  const first = hashSchoolUserInvitationRequest({
    schoolId: '11111111-1111-4111-8111-111111111111',
    user: {
      fullName: 'Priya  Sharma',
      email: 'PRIYA@SCHOOL.EDU',
      kind: 'PRINCIPAL',
    },
  });
  const equivalent = hashSchoolUserInvitationRequest({
    schoolId: '11111111-1111-4111-8111-111111111111',
    user: {
      fullName: ' Priya Sharma ',
      email: 'priya@school.edu',
      kind: 'PRINCIPAL',
    },
  });
  const otherSchool = hashSchoolUserInvitationRequest({
    schoolId: '22222222-2222-4222-8222-222222222222',
    user: {
      fullName: 'Priya Sharma',
      email: 'priya@school.edu',
      kind: 'PRINCIPAL',
    },
  });

  assert.equal(first, equivalent);
  assert.notEqual(first, otherSchool);
});

test('invitation request hashes bind normalized profile identifiers', () => {
  const base = {
    schoolId: '11111111-1111-4111-8111-111111111111',
    user: {
      fullName: 'Teacher One',
      email: 'teacher@school.edu',
      kind: 'TEACHER',
      profile: { employeeNo: ' t-100 ', title: ' Class Teacher ' },
    },
  };
  const equivalent = {
    ...base,
    user: {
      ...base.user,
      profile: { employeeNo: 'T-100', title: 'Class Teacher' },
    },
  };
  const changed = {
    ...base,
    user: {
      ...base.user,
      profile: { employeeNo: 'T-101', title: 'Class Teacher' },
    },
  };

  assert.equal(hashSchoolUserInvitationRequest(base), hashSchoolUserInvitationRequest(equivalent));
  assert.notEqual(hashSchoolUserInvitationRequest(base), hashSchoolUserInvitationRequest(changed));
});
