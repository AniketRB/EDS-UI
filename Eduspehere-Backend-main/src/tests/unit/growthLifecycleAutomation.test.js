import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  GrowthLifecycleAutomationService,
  TIER_TWO_OVERDUE_NOTIFICATION,
  isTierTwoConcernOverdue,
  scheduledCycleTransition,
} from '@/services/v1/growthLifecycleAutomation.service.js';

const at = (value) => new Date(value);

test('scheduled cycles open on their start day and missed windows freeze before computation', () => {
  const now = at('2026-07-12T15:00:00.000Z');
  assert.equal(
    scheduledCycleTransition(
      {
        status: 'PLANNED',
        startsOn: at('2026-07-12T00:00:00.000Z'),
        endsOn: at('2026-07-26T00:00:00.000Z'),
      },
      now,
    ),
    'OPEN',
  );
  assert.equal(
    scheduledCycleTransition(
      {
        status: 'PLANNED',
        startsOn: at('2026-06-20T00:00:00.000Z'),
        endsOn: at('2026-07-11T00:00:00.000Z'),
      },
      now,
    ),
    'FROZEN',
  );
  assert.equal(
    scheduledCycleTransition(
      {
        status: 'PLANNED',
        startsOn: at('2026-07-13T00:00:00.000Z'),
        endsOn: at('2026-07-27T00:00:00.000Z'),
      },
      now,
    ),
    null,
  );
});

test('Tier 2 escalation starts at the exact 48-hour boundary and excludes terminal states', () => {
  const now = at('2026-07-12T12:00:00.000Z');
  const concern = {
    tier: 'TIER_2',
    status: 'ESCALATED',
    openedAt: at('2026-07-10T12:00:00.000Z'),
    acknowledgedByUserId: null,
    resolvedAt: null,
  };
  assert.equal(isTierTwoConcernOverdue(concern, now), true);
  assert.equal(
    isTierTwoConcernOverdue({ ...concern, openedAt: at('2026-07-10T12:00:00.001Z') }, now),
    false,
  );
  assert.equal(
    isTierTwoConcernOverdue({ ...concern, acknowledgedByUserId: crypto.randomUUID() }, now),
    false,
  );
  assert.equal(isTierTwoConcernOverdue({ ...concern, status: 'RESOLVED' }, now), false);
});

test('overdue Principal notification is urgent but contains no student identity or note content', () => {
  assert.deepEqual(TIER_TWO_OVERDUE_NOTIFICATION, {
    category: 'SYSTEM',
    title: 'Tier 2 concern requires Principal review',
    body: 'A Tier 2 concern has remained unacknowledged for 48 hours and requires Principal review.',
    urgent: true,
  });
  const payload = JSON.stringify(TIER_TWO_OVERDUE_NOTIFICATION);
  assert.doesNotMatch(payload, /student|observation|note|sourceId|studentId/i);
});

test('automation exposes one worker-callable orchestration method', () => {
  const methods = Object.getOwnPropertyNames(GrowthLifecycleAutomationService).filter(
    (name) => !['length', 'name', 'prototype'].includes(name),
  );
  assert.deepEqual(methods, ['processScheduledLifecycle']);
});
