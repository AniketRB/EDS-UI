import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateGrowthScore,
  growthDirection,
  median,
  scoreAcademic,
  scoreConduct,
  scoreEngagement,
  scoreParticipation,
} from '@/domain/growth/scoring.js';

test('Academic combines attempt rate and average after two attempts', () => {
  const signal = scoreAcademic({
    opportunities: 4,
    attempts: [
      { score: 8, maxScore: 10 },
      { score: 6, maxScore: 10 },
    ],
  });
  assert.equal(signal.value, 60);
  assert.equal(signal.inputs.attemptRate, 50);
  assert.equal(signal.inputs.averageScore, 70);
});

test('Academic and Engagement use a neutral signal when there is no fair opportunity', () => {
  assert.deepEqual(scoreAcademic({ opportunities: 0 }).value, 50);
  assert.equal(
    scoreAcademic({ opportunities: 3, attempts: [{ score: 10, maxScore: 10 }] }).value,
    50,
  );
  assert.equal(scoreEngagement({ channels: [] }).value, 50);
});

test('Engagement averages only available participation channels and ignores correctness', () => {
  const signal = scoreEngagement({
    channels: [
      { code: 'QUIZ', opportunities: 4, participations: 2 },
      { code: 'RESOURCE', opportunities: 2, participations: 2 },
      { code: 'SPARK', opportunities: 0, participations: 0 },
    ],
  });
  assert.equal(signal.value, 75);
  assert.equal(signal.inputs.channels.length, 2);
});

test('Conduct median-smooths capped praise, ignores concerns, and caps Tier-3 loss', () => {
  assert.equal(median([0, 2, 2]), 2);
  const signal = scoreConduct({
    praiseCountsByTeacher: [8, 2, 0],
    echoBonus: 10,
    incidentCount: 7,
  });
  assert.equal(signal.inputs.praiseMedian, 2);
  assert.equal(signal.inputs.incidentPenalty, -15);
  assert.equal(signal.value, 65);
});

test('Participation caps three verified achievements and applies a Gold boost', () => {
  assert.equal(scoreParticipation({ verifiedAchievements: 1 }).value, 33.33);
  assert.equal(scoreParticipation({ verifiedAchievements: 8 }).value, 100);
  assert.equal(scoreParticipation({ verifiedAchievements: 1, hasGoldBoost: true }).value, 53.33);
});

test('Participation reconciles immutable achievement points and category weights', () => {
  const signal = scoreParticipation({
    achievementEntries: [
      {
        sourceId: 'achievement-a',
        categoryId: 'innovation',
        categoryName: 'Innovation',
        awardedPoints: 15,
        maximumPoints: 20,
        growthWeight: 20,
        contribution: 15,
      },
      {
        sourceId: 'achievement-b',
        categoryId: 'service',
        categoryName: 'Service',
        awardedPoints: 10,
        maximumPoints: 10,
        growthWeight: 25,
        contribution: 25,
      },
    ],
  });
  assert.equal(signal.value, 40);
  assert.equal(signal.inputs.achievementPoints, 25);
  assert.equal(signal.inputs.achievements.length, 2);
  assert.equal(signal.inputs.achievements[0].sourceId, 'achievement-a');
});

test('overall Growth score follows the fixed 1-to-5 weighted formula', () => {
  const result = calculateGrowthScore({
    dimensions: {
      ACAD: { value: 80 },
      ENGG: { value: 70 },
      COND: { value: 60 },
      PART: { value: 50 },
    },
  });
  assert.equal(result.weightedTotal, 68.5);
  assert.equal(result.overallScore, 3.74);
  assert.equal(growthDirection(3.74, 2.5), 'UP');
  assert.equal(growthDirection(3.74, 2.54), 'UP');
  assert.equal(growthDirection(3.74, 3.7), 'STEADY');
});
