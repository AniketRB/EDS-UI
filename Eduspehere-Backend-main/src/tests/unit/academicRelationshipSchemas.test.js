import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createStudentEnrollmentSchema,
  createSubjectTeacherMappingSchema,
  createTeacherAssignmentSchema,
  moveStudentEnrollmentSchema,
} from '@/schema/edusphere/academicRelationships.schema.js';

const teacherUserId = '15298bca-08de-443a-888c-32be288df89e';
const classSectionId = '36eb82e1-6b6d-4429-a7f3-3921bc145ae0';
const classSubjectId = '2bff50bf-b645-43e8-bb9e-5718ac2aa61e';
const studentUserId = '56c7cd4e-198c-4105-8c2b-7a3104b064f7';

test('class teacher authority is explicit and assignment windows are ordered', () => {
  assert.equal(
    createTeacherAssignmentSchema.safeParse({
      assignment: {
        teacherUserId,
        classSectionId,
        role: 'CLASS_TEACHER',
        isPrimary: true,
        startsOn: '2026-04-01',
        endsOn: '2027-03-31',
      },
    }).success,
    true,
  );
  assert.equal(
    createTeacherAssignmentSchema.safeParse({
      assignment: { teacherUserId, classSectionId, role: 'CLASS_TEACHER' },
    }).success,
    false,
  );
  assert.equal(
    createTeacherAssignmentSchema.safeParse({
      assignment: {
        teacherUserId,
        classSectionId,
        role: 'CO_TEACHER',
        isPrimary: true,
      },
    }).success,
    false,
  );
  assert.equal(
    createTeacherAssignmentSchema.safeParse({
      assignment: {
        teacherUserId,
        classSectionId,
        role: 'SUBSTITUTE',
        startsOn: '2026-06-10',
        endsOn: '2026-06-01',
      },
    }).success,
    false,
  );
});

test('subject mappings and enrolment commands reject tenant-controlled scope', () => {
  assert.equal(
    createSubjectTeacherMappingSchema.safeParse({
      mapping: { teacherUserId, classSubjectId, isPrimary: true },
    }).success,
    true,
  );
  assert.equal(
    createStudentEnrollmentSchema.safeParse({
      enrollment: {
        studentUserId,
        classSectionId,
        rollNo: 'A-12',
        schoolId: teacherUserId,
      },
    }).success,
    false,
  );
  assert.equal(
    moveStudentEnrollmentSchema.safeParse({
      movement: {
        studentUserId,
        toClassSectionId: classSectionId,
        joinedOn: '2027-04-01',
      },
    }).success,
    true,
  );
});
