import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createGrowthCycleSchema,
  createGrowthIncidentSchema,
  createObservationSchema,
  growthLifecycleReasonSchema,
  ownGrowthQuerySchema,
  ownObservationsQuerySchema,
  ownPointHistoryQuerySchema,
} from '@/schema/edusphere/growth.schema.js';

const academicYearId = 'ef69a9aa-e0c5-4cb4-97f5-b551bf2bd8ee';
const studentId = '92fe48ea-5094-4914-b6f9-4ed5d36217bd';
const tagId = 'fe1f233c-0d7b-4cf2-8db4-bd31c27663d4';
const escalationId = '27ba5f6f-268f-42a8-86c4-fda67b0c4f35';

test('Growth cycle input accepts only an academic scope and ISO start date', () => {
  assert.deepEqual(createGrowthCycleSchema.parse({ academicYearId, startsOn: '2026-07-15' }), {
    academicYearId,
    startsOn: '2026-07-15',
  });
  assert.throws(() =>
    createGrowthCycleSchema.parse({
      academicYearId,
      startsOn: '15/07/2026',
      endsOn: '2026-07-29',
    }),
  );
});

test('observations require unique tags, feedback, and a zero-to-ten rating', () => {
  assert.deepEqual(
    createObservationSchema.parse({
      studentId,
      tagIds: [tagId],
      feedback: 'Helpful today',
      rating: 8,
    }),
    { studentId, tagIds: [tagId], feedback: 'Helpful today', rating: 8 },
  );
  assert.throws(() =>
    createObservationSchema.parse({
      studentId,
      tagIds: [tagId],
      feedback: 'Helpful today',
      rating: 8,
      type: 'PRAISE',
      weighted: true,
    }),
  );
  assert.throws(() =>
    createObservationSchema.parse({ studentId, tagIds: [], feedback: '', rating: 11 }),
  );
  assert.throws(() =>
    createObservationSchema.parse({
      studentId,
      tagIds: [tagId, tagId],
      feedback: 'Duplicate tags',
      rating: 5,
    }),
  );
});

test('formal incidents require the acknowledged escalation reference and bounded detail', () => {
  assert.equal(
    createGrowthIncidentSchema.parse({
      escalationId,
      title: 'Formal conduct incident',
      description: 'Reviewed and confirmed by the assigned administrator.',
    }).escalationId,
    escalationId,
  );
  assert.throws(() =>
    createGrowthIncidentSchema.parse({
      studentId,
      title: 'Formal conduct incident',
      description: 'No acknowledgement reference is supplied.',
    }),
  );
});

test('lifecycle changes require a meaningful audit reason and own history is bounded', () => {
  assert.equal(
    growthLifecycleReasonSchema.parse({ reason: 'Cycle review completed' }).reason.length,
    22,
  );
  assert.throws(() => growthLifecycleReasonSchema.parse({ reason: 'ok' }));
  assert.equal(ownGrowthQuerySchema.parse({ limit: '12' }).limit, 12);
  assert.throws(() => ownGrowthQuerySchema.parse({ limit: 51 }));
  assert.deepEqual(ownPointHistoryQuerySchema.parse({}), { page: 1, limit: 20 });
  assert.deepEqual(ownPointHistoryQuerySchema.parse({ page: '2', limit: '12' }), {
    page: 2,
    limit: 12,
  });
  assert.deepEqual(ownObservationsQuerySchema.parse({ page: '3', limit: '10' }), {
    page: 3,
    limit: 10,
  });
  assert.throws(() => ownPointHistoryQuerySchema.parse({ page: 0 }));
  assert.throws(() => ownObservationsQuerySchema.parse({ limit: 51 }));
});
