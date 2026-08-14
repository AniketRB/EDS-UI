const TEAM_PLAYER_TAGS = Object.freeze(['helpful', 'supports-peers']);

export const isGrowthStateUpgrade = ({ previousState, currentState }) =>
  Boolean(
    previousState &&
      currentState &&
      Number(currentState.sortOrder) > Number(previousState.sortOrder),
  );

export const hasThreeCycleStateConsistency = ({ cycle, currentState, previousSnapshots }) => {
  if (!currentState || cycle.cycleNumber < 3) return false;
  const expectedCycleNumbers = [cycle.cycleNumber - 1, cycle.cycleNumber - 2];
  return expectedCycleNumbers.every((cycleNumber) =>
    previousSnapshots.some(
      (snapshot) =>
        snapshot.cycle.academicYearId === cycle.academicYearId &&
        snapshot.cycle.cycleNumber === cycleNumber &&
        snapshot.growthState?.id === currentState.id,
    ),
  );
};

export const hasThreeCycleTeamPlayerPattern = ({ studentId, cycle, observations }) => {
  if (cycle.cycleNumber < 3) return false;
  const cycleTags = observations
    .filter(
      (observation) =>
        observation.studentId === studentId &&
        observation.cycle.academicYearId === cycle.academicYearId,
    )
    .reduce((values, observation) => {
      const tags = values.get(observation.cycle.cycleNumber) ?? new Set();
      tags.add(observation.tag.slug);
      values.set(observation.cycle.cycleNumber, tags);
      return values;
    }, new Map());
  return [cycle.cycleNumber, cycle.cycleNumber - 1, cycle.cycleNumber - 2].every((cycleNumber) =>
    TEAM_PLAYER_TAGS.every((tag) => cycleTags.get(cycleNumber)?.has(tag)),
  );
};

export const growthTeamPlayerTagSlugs = TEAM_PLAYER_TAGS;
