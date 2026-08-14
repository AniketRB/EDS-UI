import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  assertTenantInvitationAllowed,
  getTenantInvitationKinds,
} from '@/services/v1/school.service.js';
import {
  bulkInviteTenantUsersSchema,
  importStudentsSchema,
  inviteTenantUserSchema,
  issueStudentCredentialsSchema,
  listTenantUsersQuerySchema,
  rotateStudentCredentialSchema,
  updateStaffStudentProfileSchema,
} from '@/schema/edusphere/school.schema.js';

test('tenant invitation policy prevents privilege escalation', () => {
  assert.deepEqual(getTenantInvitationKinds('PRINCIPAL'), ['SCHOOL_ADMIN', 'TEACHER', 'STUDENT']);
  assert.deepEqual(getTenantInvitationKinds('SCHOOL_ADMIN'), ['TEACHER', 'STUDENT']);
  assert.deepEqual(getTenantInvitationKinds('TEACHER'), []);
  assert.deepEqual(assertTenantInvitationAllowed('PRINCIPAL', 'SCHOOL_ADMIN'), [
    'SCHOOL_ADMIN',
    'TEACHER',
    'STUDENT',
  ]);
  assert.throws(
    () => assertTenantInvitationAllowed('PRINCIPAL', 'PRINCIPAL'),
    /may not invite this user kind/,
  );
  assert.throws(
    () => assertTenantInvitationAllowed('SCHOOL_ADMIN', 'SCHOOL_ADMIN'),
    /may not invite this user kind/,
  );
  assert.throws(
    () => assertTenantInvitationAllowed('PRINCIPAL', 'SYSTEM_ADMIN'),
    /may not invite this user kind/,
  );
});

test('tenant user invitation accepts only the profile fields owned by each kind', () => {
  const teacher = inviteTenantUserSchema.parse({
    user: {
      fullName: 'Teacher One',
      email: 'teacher@school.edu',
      kind: 'TEACHER',
      profile: { employeeNo: 'T-100', title: 'Class Teacher' },
    },
  });
  assert.equal(teacher.user.profile.employeeNo, 'T-100');

  const student = inviteTenantUserSchema.parse({
    user: {
      fullName: 'Student One',
      email: 'student@school.edu',
      kind: 'STUDENT',
      profile: {
        admissionNo: 'ADM-100',
        rollNo: 'R-4',
        guardianName: 'Guardian One',
        guardianPhone: '+91 9999999999',
      },
    },
  });
  assert.equal(student.user.profile.rollNo, 'R-4');

  assert.throws(() =>
    inviteTenantUserSchema.parse({
      user: {
        fullName: 'Teacher One',
        email: 'teacher@school.edu',
        kind: 'TEACHER',
        profile: { academicYearId: '11111111-1111-4111-8111-111111111111' },
      },
    }),
  );
  assert.throws(() =>
    inviteTenantUserSchema.parse({
      user: {
        fullName: 'Admin One',
        email: 'admin@school.edu',
        kind: 'SCHOOL_ADMIN',
        profile: { employeeNo: 'A-1' },
      },
    }),
  );
});

test('tenant user list query is strict and paginated', () => {
  assert.deepEqual(listTenantUsersQuerySchema.parse({}), { page: 1, limit: 20 });
  assert.deepEqual(listTenantUsersQuerySchema.parse({ page: '2', limit: '10', kind: 'STUDENT' }), {
    page: 2,
    limit: 10,
    kind: 'STUDENT',
  });
  assert.throws(() => listTenantUsersQuerySchema.parse({ schoolId: crypto.randomUUID() }));
});

test('bulk tenant imports are bounded to one teacher or student CSV shape', () => {
  const teachers = bulkInviteTenantUsersSchema.parse({
    import: {
      kind: 'TEACHER',
      users: [
        {
          fullName: 'Teacher One',
          email: 'teacher.one@school.edu',
          profile: { employeeNo: 'EMP-1', title: 'Class Teacher' },
        },
      ],
    },
  });
  assert.equal(teachers.import.kind, 'TEACHER');
  assert.equal(teachers.import.users.length, 1);

  assert.throws(() =>
    bulkInviteTenantUsersSchema.parse({
      import: { kind: 'STUDENT', users: [] },
    }),
  );
  assert.throws(() =>
    bulkInviteTenantUsersSchema.parse({
      import: {
        kind: 'TEACHER',
        users: [
          {
            fullName: 'Teacher One',
            email: 'teacher.one@school.edu',
            profile: { admissionNo: 'NOT-A-TEACHER-FIELD' },
          },
        ],
      },
    }),
  );
  assert.throws(() =>
    bulkInviteTenantUsersSchema.parse({
      import: {
        kind: 'STUDENT',
        users: Array.from({ length: 251 }, (_, index) => ({
          fullName: `Student ${index}`,
          email: `student-${index}@school.edu`,
        })),
      },
    }),
  );
});

test('student roster import binds every student to a current class without requiring email', () => {
  const classSectionId = crypto.randomUUID();
  const parsed = importStudentsSchema.parse({
    students: [
      { fullName: 'Aarav Sharma', admissionNo: 'ADM-1', classSectionId },
      { fullName: 'Aarav Sharma', rollNo: '7', classSectionId },
    ],
  });
  assert.equal(parsed.students.length, 2);
  assert.equal('email' in parsed.students[0], false);
  assert.throws(() =>
    importStudentsSchema.parse({ students: [{ fullName: 'Student Without Class' }] }),
  );
});

test('student credential issue and rotation contracts are strict and bounded', () => {
  const studentUserId = crypto.randomUUID();
  assert.deepEqual(issueStudentCredentialsSchema.parse({ studentUserIds: [studentUserId] }), {
    studentUserIds: [studentUserId],
  });
  assert.deepEqual(rotateStudentCredentialSchema.parse({ reason: 'Student forgot the password' }), {
    reason: 'Student forgot the password',
  });
  assert.throws(() => issueStudentCredentialsSchema.parse({ studentUserIds: [] }));
  assert.throws(() =>
    rotateStudentCredentialSchema.parse({ reason: 'x', temporaryPassword: 'chosen-by-admin' }),
  );
});

test('authorized staff student corrections are field-bounded and keep enrollment identity canonical', () => {
  const parsed = updateStaffStudentProfileSchema.parse({
    profile: {
      fullName: 'Student Corrected Name',
      admissionNo: 'ADM-42',
      rollNo: '17',
      guardianName: 'Guardian Name',
      guardianPhone: '+91 9876543210',
    },
  });
  assert.equal(parsed.profile.rollNo, '17');
  assert.throws(() =>
    updateStaffStudentProfileSchema.parse({
      profile: { classSectionId: crypto.randomUUID() },
    }),
  );
  assert.throws(() => updateStaffStudentProfileSchema.parse({ profile: {} }));
});
