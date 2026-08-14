import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPlannerEventSchema,
  listPlannerEventsQuerySchema,
} from '@/schema/edusphere/planner.schema.js';

const classSectionId = '3d4e8f3f-e85f-4cd1-8a5d-5be769b05d14';
const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

test('planner creation validates class-scoped and staff-only event semantics', () => {
  assert.equal(
    createPlannerEventSchema.safeParse({
      event: {
        eventType: 'EXTRA_CLASS',
        title: 'Science revision',
        startsAt,
        classSectionId,
        notifiesStudents: true,
      },
    }).success,
    true,
  );
  assert.equal(
    createPlannerEventSchema.safeParse({
      event: { eventType: 'REMEDIAL', title: 'Revision', startsAt },
    }).success,
    false,
  );
  assert.equal(
    createPlannerEventSchema.safeParse({
      event: {
        eventType: 'STAFF_MEETING',
        title: 'Staff planning',
        startsAt,
        classSectionId,
      },
    }).success,
    false,
  );
  assert.equal(
    createPlannerEventSchema.safeParse({
      event: {
        eventType: 'OTHER',
        title: 'Personal reminder',
        startsAt,
        notifiesStudents: true,
      },
    }).success,
    false,
  );
});

test('planner creation rejects inverted time windows and uncontrolled fields', () => {
  assert.equal(
    createPlannerEventSchema.safeParse({
      event: {
        eventType: 'OTHER',
        title: 'Planning block',
        startsAt,
        endsAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
    }).success,
    false,
  );
  assert.equal(
    createPlannerEventSchema.safeParse({
      event: {
        eventType: 'OTHER',
        title: 'Planning block',
        startsAt,
        schoolId: classSectionId,
      },
    }).success,
    false,
  );
});

test('planner list ranges are bounded and paginated', () => {
  const from = new Date().toISOString();
  const to = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  assert.deepEqual(listPlannerEventsQuerySchema.parse({ from, to }), {
    page: 1,
    limit: 50,
    from,
    to,
  });
  assert.equal(listPlannerEventsQuerySchema.safeParse({ from: to, to: from }).success, false);
  assert.equal(
    listPlannerEventsQuerySchema.safeParse({
      from,
      to: new Date(Date.now() + 367 * 24 * 60 * 60 * 1000).toISOString(),
    }).success,
    false,
  );
  assert.equal(
    listPlannerEventsQuerySchema.safeParse({ from, to, search: 'private' }).success,
    false,
  );
});
