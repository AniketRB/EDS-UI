import assert from 'node:assert/strict';
import test from 'node:test';
import {
  facultyDirectoryQuerySchema,
  studentDirectoryQuerySchema,
} from '@/schema/edusphere/schoolDirectory.schema.js';
import { staffUserParamsSchema } from '@/schema/edusphere/staffProfile.schema.js';

const classSectionId = 'cd811f89-9d23-4863-b753-62357cdff472';
const staffUserId = '64c0d43e-bac6-44c2-9008-2d260369967b';

test('student directory filters are bounded and relationship-neutral', () => {
  assert.deepEqual(studentDirectoryQuerySchema.parse({}), {
    page: 1,
    limit: 20,
    sortBy: 'NAME',
    sortDirection: 'asc',
  });
  assert.deepEqual(
    studentDirectoryQuerySchema.parse({
      page: '2',
      limit: '50',
      search: ' Ananya ',
      status: 'ACTIVE',
      classSectionId,
      gender: 'FEMALE',
      sortBy: 'GROWTH',
      sortDirection: 'desc',
    }),
    {
      page: 2,
      limit: 50,
      search: 'Ananya',
      status: 'ACTIVE',
      classSectionId,
      gender: 'FEMALE',
      sortBy: 'GROWTH',
      sortDirection: 'desc',
    },
  );
  assert.equal(studentDirectoryQuerySchema.safeParse({ limit: 51 }).success, false);
  assert.equal(studentDirectoryQuerySchema.safeParse({ schoolId: classSectionId }).success, false);
  assert.equal(
    studentDirectoryQuerySchema.safeParse({ teacherUserId: staffUserId }).success,
    false,
  );
});

test('faculty directory and profile identifiers expose no client-controlled school scope', () => {
  assert.deepEqual(facultyDirectoryQuerySchema.parse({}), {
    page: 1,
    limit: 20,
    sortBy: 'NAME',
    sortDirection: 'asc',
  });
  assert.equal(
    facultyDirectoryQuerySchema.safeParse({
      classSectionId,
      status: 'ACTIVE',
      sortBy: 'JOINED_ON',
      sortDirection: 'desc',
    }).success,
    true,
  );
  assert.deepEqual(staffUserParamsSchema.parse({ staffUserId }), { staffUserId });
  assert.equal(staffUserParamsSchema.safeParse({ staffUserId: 'teacher-1' }).success, false);
});
