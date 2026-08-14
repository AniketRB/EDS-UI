import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  responseFeedbackAnalyticsQuerySchema,
  saveResponseFeedbackSchema,
} from '@/schema/edusphere/responseFeedback.schema.js';

test('student response feedback is bounded, score-neutral, and target-specific', () => {
  const targetId = crypto.randomUUID();
  assert.equal(
    saveResponseFeedbackSchema.safeParse({
      feedback: {
        targetType: 'QUIZ_QUESTION',
        targetId,
        tags: ['FUN', 'LOGICAL'],
      },
    }).success,
    true,
  );
  assert.equal(
    saveResponseFeedbackSchema.safeParse({
      feedback: {
        targetType: 'QUIZ_QUESTION',
        targetId,
        tags: ['EASY', 'DIFFICULT'],
      },
    }).success,
    false,
  );
  assert.equal(
    saveResponseFeedbackSchema.safeParse({
      feedback: {
        targetType: 'SPARK_RESPONSE',
        targetId,
        tags: ['FUN'],
        score: 10,
      },
    }).success,
    false,
  );
});

test('feedback analytics filters are relationship-scoped and bounded', () => {
  const classSectionId = crypto.randomUUID();
  assert.equal(
    responseFeedbackAnalyticsQuerySchema.safeParse({
      targetType: 'LEARNING_ACTIVITY',
      classSectionId,
      from: '2026-07-01T00:00:00.000Z',
      to: '2026-07-31T23:59:59.999Z',
    }).success,
    true,
  );
  assert.equal(
    responseFeedbackAnalyticsQuerySchema.safeParse({
      schoolId: crypto.randomUUID(),
    }).success,
    false,
  );
});
