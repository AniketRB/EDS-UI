import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { FEATURE_DEFINITIONS } from '@/config/edusphere/config.registry.js';
import {
  addHousePointsSchema,
  featureGrowthLeaderSchema,
} from '@/schema/edusphere/honourBoard.schema.js';
import { VERIFIED_ACHIEVEMENT_HOUSE_POINTS } from '@/services/v1/housePointAward.service.js';
import {
  growthLeaderRecognitionCopy,
  rankGrowthLeaders,
} from '@/services/v1/honourBoard.service.js';

test('House point input is positive, bounded, strict, and tenant neutral', () => {
  assert.deepEqual(addHousePointsSchema.parse({ points: '25', reason: '  Community service  ' }), {
    points: 25,
    reason: 'Community service',
  });
  for (const input of [
    { points: 0, reason: 'Community service' },
    { points: -1, reason: 'Community service' },
    { points: 10_001, reason: 'Community service' },
    { points: 5, reason: 'ok' },
    { points: 5, reason: 'Community service', schoolId: crypto.randomUUID() },
    { points: 5, reason: 'Community service', growthScore: 99 },
  ]) {
    assert.equal(addHousePointsSchema.safeParse(input).success, false);
  }
});

test('Growth recognition accepts only the current cycle identity', () => {
  const cycleId = crypto.randomUUID();
  assert.deepEqual(featureGrowthLeaderSchema.parse({ cycleId }), { cycleId });
  for (const input of [
    {},
    { cycleId: 'not-a-uuid' },
    { cycleId, score: 100 },
    { cycleId, rank: 1 },
    { cycleId, title: 'Publish this exact copy' },
  ]) {
    assert.equal(featureGrowthLeaderSchema.safeParse(input).success, false);
  }
});

test('Growth leaderboard uses deterministic competition ranks for ties', () => {
  const ranked = rankGrowthLeaders([
    { id: 'a', overallScore: '91.5' },
    { id: 'b', overallScore: 91.5 },
    { id: 'c', overallScore: '84' },
    { id: 'd', overallScore: 70 },
  ]);
  assert.deepEqual(
    ranked.map(({ id, rank }) => ({ id, rank })),
    [
      { id: 'a', rank: 1 },
      { id: 'b', rank: 1 },
      { id: 'c', rank: 3 },
      { id: 'd', rank: 4 },
    ],
  );
});

test('public recognition copy never includes administrator-only score or rank', () => {
  const copy = growthLeaderRecognitionCopy({
    fullName: 'Asha Rao',
    cycleNumber: 4,
    score: 97.25,
    rank: 1,
  });
  assert.deepEqual(copy, {
    title: 'Top Growth Leader: Asha Rao',
    body: 'Recognized for positive growth during Cycle 4.',
  });
  assert.doesNotMatch(JSON.stringify(copy), /97|rank|score/i);
});

test('House Cup is launch-ready, enabled for release, and uses a fixed culture award', () => {
  const feature = FEATURE_DEFINITIONS.find(({ key }) => key === 'houseCup.enabled');
  assert.equal(feature.enabled, true);
  assert.equal(feature.launchReady, true);
  assert.equal(VERIFIED_ACHIEVEMENT_HOUSE_POINTS, 10);
});
