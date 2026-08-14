import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createAnnouncementSchema,
  listAnnouncementsQuerySchema,
} from '@/schema/edusphere/announcement.schema.js';

const classSectionId = 'f30d1592-5f23-4b71-841b-0875c30ce8ee';

test('announcement commands are immediate, strict, and class targets are explicit', () => {
  assert.deepEqual(
    createAnnouncementSchema.parse({
      announcement: {
        target: 'STUDENTS_ONLY',
        title: 'School notice',
        body: 'Tomorrow follows the regular school timetable.',
      },
    }),
    {
      announcement: {
        target: 'STUDENTS_ONLY',
        priority: 'NORMAL',
        title: 'School notice',
        body: 'Tomorrow follows the regular school timetable.',
        classSectionIds: [],
      },
    },
  );
  assert.equal(
    createAnnouncementSchema.safeParse({
      announcement: {
        target: 'SPECIFIC_CLASS',
        title: 'Class notice',
        body: 'A message without a class target is invalid.',
      },
    }).success,
    false,
  );
  assert.equal(
    createAnnouncementSchema.safeParse({
      announcement: {
        target: 'ALL',
        title: 'School notice',
        body: 'A non-class target cannot carry hidden class identifiers.',
        classSectionIds: [classSectionId],
      },
    }).success,
    false,
  );
  assert.equal(
    createAnnouncementSchema.safeParse({
      announcement: {
        target: 'SPECIFIC_CLASS',
        title: 'Class notice',
        body: 'Duplicate class targets are invalid.',
        classSectionIds: [classSectionId, classSectionId],
      },
    }).success,
    false,
  );
});

test('announcement list filters are bounded and do not accept content search', () => {
  assert.deepEqual(listAnnouncementsQuerySchema.parse({}), {
    page: 1,
    limit: 20,
    state: 'ALL',
  });
  assert.equal(listAnnouncementsQuerySchema.safeParse({ search: 'student name' }).success, false);
  assert.equal(listAnnouncementsQuerySchema.safeParse({ limit: 101 }).success, false);
});
