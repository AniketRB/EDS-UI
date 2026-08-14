import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createTeacherTimetablePeriodSchema,
  listTeacherTimetablePeriodsQuerySchema,
  teacherTimetablePeriodParamsSchema,
} from '@/schema/edusphere/teacherTimetable.schema.js';

const classSectionId = '1779e2ef-3b29-49f4-b45a-6db84e961706';
const classSubjectId = '4d485079-e088-463a-8fd4-b7d8bf82dfbb';
const teacherUserId = '43e46389-e645-4a55-8b3c-ef83553ad2af';

test('regular timetable creation is strict, Monday-Saturday, and time ordered', () => {
  const valid = {
    period: {
      classSectionId,
      classSubjectId,
      teacherUserId,
      weekday: 'MONDAY',
      startTime: '09:00',
      endTime: '09:45',
    },
  };
  assert.deepEqual(createTeacherTimetablePeriodSchema.parse(valid), valid);
  for (const period of [
    { ...valid.period, weekday: 'SUNDAY' },
    { ...valid.period, startTime: '9:00' },
    { ...valid.period, startTime: '10:00', endTime: '09:45' },
    { ...valid.period, endTime: '09:00' },
    { ...valid.period, schoolId: classSectionId },
    { ...valid.period, academicYearId: classSectionId },
  ]) {
    assert.equal(createTeacherTimetablePeriodSchema.safeParse({ period }).success, false);
  }
});

test('timetable administration filters and identifiers are bounded', () => {
  assert.deepEqual(listTeacherTimetablePeriodsQuerySchema.parse({}), {
    page: 1,
    limit: 100,
    state: 'ACTIVE',
  });
  assert.equal(
    listTeacherTimetablePeriodsQuerySchema.safeParse({
      state: 'ALL',
      weekday: 'SATURDAY',
      classSectionId,
      teacherUserId,
    }).success,
    true,
  );
  assert.equal(listTeacherTimetablePeriodsQuerySchema.safeParse({ limit: 101 }).success, false);
  assert.equal(
    listTeacherTimetablePeriodsQuerySchema.safeParse({ search: 'teacher' }).success,
    false,
  );
  assert.deepEqual(teacherTimetablePeriodParamsSchema.parse({ periodId: classSubjectId }), {
    periodId: classSubjectId,
  });
});
