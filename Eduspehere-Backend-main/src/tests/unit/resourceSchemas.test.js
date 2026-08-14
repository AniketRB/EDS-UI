import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createResourceSchema,
  listHomeworkSubmissionsQuerySchema,
  listResourcesQuerySchema,
  submitHomeworkSchema,
} from '@/schema/edusphere/resource.schema.js';

const classSectionId = 'cd811f89-9d23-4863-b753-62357cdff472';
const studentUserId = '64c0d43e-bac6-44c2-9008-2d260369967b';

test('resource targeting is strict and derives all-my-classes scope server-side', () => {
  assert.equal(
    createResourceSchema.safeParse({
      resource: {
        type: 'NOTE',
        targetType: 'WHOLE_CLASS',
        classSectionId,
        title: 'Revision note',
        body: 'Review the attached concepts.',
      },
    }).success,
    true,
  );
  assert.equal(
    createResourceSchema.safeParse({
      resource: {
        type: 'NOTE',
        targetType: 'ALL_MY_CLASSES',
        classSectionId,
        title: 'Invalid client-selected scope',
        body: 'Class scope must come from teacher assignments.',
      },
    }).success,
    false,
  );
  assert.equal(
    createResourceSchema.safeParse({
      resource: {
        type: 'NOTE',
        targetType: 'INDIVIDUAL_STUDENTS',
        classSectionId,
        studentUserIds: [studentUserId, studentUserId],
        title: 'Duplicate target',
        body: 'Duplicate student targets are invalid.',
      },
    }).success,
    false,
  );
});

test('response-based learning activities require a deadline and a non-empty submission', () => {
  assert.equal(
    createResourceSchema.safeParse({
      resource: {
        type: 'HOMEWORK',
        targetType: 'WHOLE_CLASS',
        classSectionId,
        title: 'Practice set',
        body: 'Complete the practice problems.',
      },
    }).success,
    false,
  );
  assert.equal(submitHomeworkSchema.safeParse({ submission: {} }).success, false);
  assert.equal(
    submitHomeworkSchema.safeParse({ submission: { response: 'My completed response.' } }).success,
    true,
  );
  for (const type of ['REFLECTION', 'OPINION', 'OBSERVATION', 'SURVEY']) {
    assert.equal(
      createResourceSchema.safeParse({
        resource: {
          type,
          targetType: 'WHOLE_CLASS',
          classSectionId,
          title: `${type} activity`,
          body: 'Complete the activity and submit your response.',
          deadline: '2035-03-01T09:00:00.000Z',
        },
      }).success,
      true,
    );
  }
  assert.equal(
    createResourceSchema.safeParse({
      resource: {
        type: 'POLL',
        targetType: 'WHOLE_CLASS',
        classSectionId,
        title: 'Class poll',
        pollOptions: ['Option A', 'Option B'],
        deadline: '2035-03-01T09:00:00.000Z',
      },
    }).success,
    true,
  );
  assert.equal(
    submitHomeworkSchema.safeParse({ submission: { pollOptionId: 'option-1' } }).success,
    true,
  );
});

test('resource lists are bounded and expose only lifecycle filters', () => {
  assert.deepEqual(listResourcesQuerySchema.parse({}), {
    page: 1,
    limit: 20,
    state: 'ACTIVE',
  });
  assert.equal(listResourcesQuerySchema.safeParse({ search: 'student name' }).success, false);
  assert.equal(listResourcesQuerySchema.safeParse({ limit: 101 }).success, false);
  assert.deepEqual(listHomeworkSubmissionsQuerySchema.parse({}), {
    page: 1,
    limit: 20,
    status: 'ALL',
  });
  assert.equal(listHomeworkSubmissionsQuerySchema.safeParse({ status: 'MISSING' }).success, false);
});
