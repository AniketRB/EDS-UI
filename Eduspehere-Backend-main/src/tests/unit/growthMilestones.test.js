import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hasThreeCycleStateConsistency,
  hasThreeCycleTeamPlayerPattern,
  isGrowthStateUpgrade,
} from '@/domain/growth/milestones.js';

const cycle = { academicYearId: 'year-a', cycleNumber: 4 };
const state = { id: 'steady', sortOrder: 3 };

test('Growth State upgrades follow the configured state order and not labels', () => {
  assert.equal(
    isGrowthStateUpgrade({
      previousState: { id: 'building', sortOrder: 2 },
      currentState: state,
    }),
    true,
  );
  assert.equal(
    isGrowthStateUpgrade({
      previousState: { id: 'advancing', sortOrder: 4 },
      currentState: state,
    }),
    false,
  );
  assert.equal(isGrowthStateUpgrade({ previousState: null, currentState: state }), false);
});

test('consistency requires the same state in exactly the two preceding academic-year cycles', () => {
  assert.equal(
    hasThreeCycleStateConsistency({
      cycle,
      currentState: state,
      previousSnapshots: [
        {
          growthState: state,
          cycle: { academicYearId: 'year-a', cycleNumber: 3 },
        },
        {
          growthState: state,
          cycle: { academicYearId: 'year-a', cycleNumber: 2 },
        },
      ],
    }),
    true,
  );
  assert.equal(
    hasThreeCycleStateConsistency({
      cycle,
      currentState: state,
      previousSnapshots: [
        {
          growthState: state,
          cycle: { academicYearId: 'year-a', cycleNumber: 3 },
        },
        {
          growthState: state,
          cycle: { academicYearId: 'year-b', cycleNumber: 2 },
        },
      ],
    }),
    false,
  );
});

test('team-player recognition requires both canonical praise tags in all three cycles', () => {
  const observations = [2, 3, 4].flatMap((cycleNumber) =>
    ['helpful', 'supports-peers'].map((slug) => ({
      studentId: 'student-a',
      tag: { slug },
      cycle: { academicYearId: 'year-a', cycleNumber },
    })),
  );
  assert.equal(
    hasThreeCycleTeamPlayerPattern({ studentId: 'student-a', cycle, observations }),
    true,
  );
  assert.equal(
    hasThreeCycleTeamPlayerPattern({
      studentId: 'student-a',
      cycle,
      observations: observations.filter(
        (observation) =>
          observation.cycle.cycleNumber !== 3 || observation.tag.slug !== 'supports-peers',
      ),
    }),
    false,
  );
});
