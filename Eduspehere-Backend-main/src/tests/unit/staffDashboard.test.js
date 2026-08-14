import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  alertClassTeacherSchema,
  listAnomaliesQuerySchema,
  resolveAnomalySchema,
  staffActivityQuerySchema,
  teacherGrowthStudentsQuerySchema,
} from '@/schema/edusphere/staffDashboard.schema.js';
import { projectAnomalyEvidence } from '@/services/v1/anomalyGovernance.service.js';
import { isAchievementCycleSpike } from '@/services/v1/growth.service.js';
import { isAtRiskGrowth, scoreBand, toSafeActivity } from '@/services/v1/staffDashboard.service.js';

test('teacher Growth list filters are bounded and tenant scope stays server owned', () => {
  assert.deepEqual(teacherGrowthStudentsQuerySchema.parse({ filter: 'AT_RISK' }), {
    page: 1,
    limit: 25,
    filter: 'AT_RISK',
  });
  assert.equal(teacherGrowthStudentsQuerySchema.safeParse({ filter: 'RANKED' }).success, false);
  assert.equal(
    teacherGrowthStudentsQuerySchema.safeParse({ filter: 'NEEDS_OBSERVATION' }).success,
    true,
  );
  assert.equal(
    teacherGrowthStudentsQuerySchema.safeParse({ schoolId: crypto.randomUUID() }).success,
    false,
  );
});

test('anomaly governance accepts only documented filters and a meaningful reason', () => {
  assert.deepEqual(listAnomaliesQuerySchema.parse({ state: 'RESOLVED' }), {
    page: 1,
    limit: 25,
    state: 'RESOLVED',
  });
  assert.equal(resolveAnomalySchema.safeParse({ reason: 'too short' }).success, true);
  assert.equal(resolveAnomalySchema.safeParse({ reason: 'short' }).success, false);
  assert.equal(
    resolveAnomalySchema.safeParse({ reason: 'Verified with the Class Teacher', resolved: true })
      .success,
    false,
  );
});

test('staff activity and intervention inputs stay bounded and tenant-owned', () => {
  assert.deepEqual(staffActivityQuerySchema.parse({ search: ' Teacher ' }), {
    page: 1,
    limit: 25,
    search: 'Teacher',
  });
  assert.equal(
    staffActivityQuerySchema.safeParse({ schoolId: crypto.randomUUID() }).success,
    false,
  );
  assert.deepEqual(alertClassTeacherSchema.parse({ reason: 'Review latest Growth' }), {
    reason: 'Review latest Growth',
  });
  assert.equal(
    alertClassTeacherSchema.safeParse({ reason: 'short', studentId: crypto.randomUUID() }).success,
    false,
  );
});

test('Growth risk and score colors follow the final teacher contract', () => {
  assert.equal(scoreBand(3.5), 'GREEN');
  assert.equal(scoreBand(2.5), 'AMBER');
  assert.equal(scoreBand(2.49), 'RED');
  assert.equal(isAtRiskGrowth(4.2, 'NEEDS_ATTENTION'), true);
  assert.equal(isAtRiskGrowth(2.49, 'UP'), true);
  assert.equal(isAtRiskGrowth(3.1, 'STEADY'), false);
});

test('achievement spikes require prior evidence and at least a two-times increase', () => {
  assert.equal(
    isAchievementCycleSpike({ previousVerifiedCount: 0, currentVerifiedCount: 4 }),
    false,
  );
  assert.equal(
    isAchievementCycleSpike({ previousVerifiedCount: 1, currentVerifiedCount: 1 }),
    false,
  );
  assert.equal(
    isAchievementCycleSpike({ previousVerifiedCount: 1, currentVerifiedCount: 2 }),
    true,
  );
  assert.equal(
    isAchievementCycleSpike({ previousVerifiedCount: 3, currentVerifiedCount: 6 }),
    true,
  );
});

test('activity and anomaly projections discard internal source and verifier identifiers', () => {
  assert.deepEqual(
    toSafeActivity({
      type: 'QUIZ_SCORE',
      sourceType: 'QUIZ',
      sourceId: crypto.randomUUID(),
      points: 99,
      reason: 'internal scoring evidence',
      createdAt: '2026-07-12T00:00:00.000Z',
    }),
    {
      type: 'QUIZ_SCORE',
      label: 'Quiz completed',
      createdAt: '2026-07-12T00:00:00.000Z',
    },
  );
  const evidence = projectAnomalyEvidence(
    'ACHIEVEMENT_CONSECUTIVE_VERIFIER',
    {
      teacherUserId: crypto.randomUUID(),
      achievementId: crypto.randomUUID(),
      consecutiveVerifications: 4,
    },
    { verifier: { type: 'TEACHER', fullName: 'Class Teacher' } },
  );
  assert.deepEqual(evidence, {
    consecutiveVerifications: 4,
    verifier: { type: 'TEACHER', fullName: 'Class Teacher' },
    secondApprovalRequired: true,
  });
  assert.equal('teacherUserId' in evidence, false);
  assert.equal('achievementId' in evidence, false);
});
