import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  listTeachingClassStudentsQuerySchema,
  teachingClassParamsSchema,
} from '@/schema/edusphere/teachingContext.schema.js';

test('teaching context student lookup is bounded and tenant-input free', () => {
  assert.deepEqual(listTeachingClassStudentsQuerySchema.parse({}), {
    page: 1,
    limit: 50,
  });
  assert.equal(
    listTeachingClassStudentsQuerySchema.safeParse({ search: 'Asha', limit: 100 }).success,
    true,
  );
  assert.equal(listTeachingClassStudentsQuerySchema.safeParse({ limit: 101 }).success, false);
  assert.equal(
    listTeachingClassStudentsQuerySchema.safeParse({ schoolId: crypto.randomUUID() }).success,
    false,
  );
});

test('teaching context accepts only a UUID class path', () => {
  assert.equal(
    teachingClassParamsSchema.safeParse({ classSectionId: crypto.randomUUID() }).success,
    true,
  );
  assert.equal(
    teachingClassParamsSchema.safeParse({ classSectionId: 'all', teacherId: crypto.randomUUID() })
      .success,
    false,
  );
});
