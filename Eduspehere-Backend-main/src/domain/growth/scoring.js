const NEUTRAL_SIGNAL = 50;

export const GROWTH_WEIGHTS = Object.freeze({
  ACAD: 0.35,
  ENGG: 0.3,
  COND: 0.2,
  PART: 0.15,
});

const round = (value, places = 2) => {
  const factor = 10 ** places;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
};

export const clampSignal = (value) => Math.min(100, Math.max(0, Number(value) || 0));

export const median = (values) => {
  if (!values.length) return 0;
  const ordered = values.map(Number).sort((left, right) => left - right);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
};

export const scoreAcademic = ({ opportunities = 0, attempts = [], minimumAttempts = 2 }) => {
  const totalOpportunities = Math.max(0, Number(opportunities) || 0);
  const validAttempts = attempts.filter(
    (attempt) => Number(attempt?.maxScore) > 0 && Number(attempt?.score) >= 0,
  );

  if (totalOpportunities === 0) {
    return {
      value: NEUTRAL_SIGNAL,
      neutral: true,
      insight: 'No quiz opportunities were available in this cycle.',
      actionableTip: 'Your Academic signal will begin when quizzes are available.',
      inputs: { opportunities: 0, attempts: 0, minimumAttempts },
    };
  }

  if (validAttempts.length < minimumAttempts) {
    return {
      value: NEUTRAL_SIGNAL,
      neutral: true,
      insight: `At least ${minimumAttempts} quiz attempts are needed for an Academic signal.`,
      actionableTip: 'Keep attempting available quizzes to build a reliable Academic signal.',
      inputs: {
        opportunities: totalOpportunities,
        attempts: validAttempts.length,
        minimumAttempts,
      },
    };
  }

  const attemptRate = clampSignal((validAttempts.length / totalOpportunities) * 100);
  const averageScore =
    validAttempts.reduce(
      (sum, attempt) => sum + clampSignal((Number(attempt.score) / Number(attempt.maxScore)) * 100),
      0,
    ) / validAttempts.length;
  const value = clampSignal((attemptRate + averageScore) / 2);

  return {
    value: round(value),
    neutral: false,
    insight: 'Academic progress combines quiz participation and average results.',
    actionableTip: 'Attempt every available quiz and review feedback after the key unlocks.',
    inputs: {
      opportunities: totalOpportunities,
      attempts: validAttempts.length,
      attemptRate: round(attemptRate),
      averageScore: round(averageScore),
      minimumAttempts,
    },
  };
};

export const scoreEngagement = ({ channels = [] }) => {
  const availableChannels = channels
    .filter((channel) => Number(channel?.opportunities) > 0)
    .map((channel) => ({
      code: channel.code,
      opportunities: Number(channel.opportunities),
      participations: Math.max(0, Number(channel.participations) || 0),
      rate: clampSignal(
        (Math.max(0, Number(channel.participations) || 0) / Number(channel.opportunities)) * 100,
      ),
    }));

  if (!availableChannels.length) {
    return {
      value: NEUTRAL_SIGNAL,
      neutral: true,
      insight: 'No engagement opportunities were available in this cycle.',
      actionableTip: 'Your Engagement signal will begin when activities are available.',
      inputs: { channels: [] },
    };
  }

  const value =
    availableChannels.reduce((sum, channel) => sum + channel.rate, 0) / availableChannels.length;
  return {
    value: round(value),
    neutral: false,
    insight: 'Engagement reflects participation, not whether an answer was correct.',
    actionableTip: 'Keep up with quizzes, resources, and Spark prompts that are available to you.',
    inputs: {
      channels: availableChannels.map((channel) => ({
        ...channel,
        rate: round(channel.rate),
      })),
    },
  };
};

export const scoreConduct = ({
  praiseCountsByTeacher = [],
  maxPraisePerTeacher = 2,
  echoBonus = 0,
  incidentCount = 0,
  penaltyPerIncident = -5,
  maximumPenalty = -15,
}) => {
  const cappedPraise = praiseCountsByTeacher.map((count) =>
    Math.min(maxPraisePerTeacher, Math.max(0, Number(count) || 0)),
  );
  const smoothedPraiseBonus = median(cappedPraise) * 10;
  const rawPenalty = Math.max(0, Number(incidentCount) || 0) * Number(penaltyPerIncident);
  const incidentPenalty = Math.max(Number(maximumPenalty), rawPenalty);
  const value = clampSignal(
    NEUTRAL_SIGNAL + smoothedPraiseBonus + Number(echoBonus) + incidentPenalty,
  );

  return {
    value: round(value),
    neutral: cappedPraise.length === 0 && Number(echoBonus) === 0 && Number(incidentCount) === 0,
    insight:
      incidentCount > 0
        ? 'Your Conduct signal includes a formally acknowledged concern.'
        : 'Conduct begins from a neutral baseline and recognises consistent positive actions.',
    actionableTip: 'Keep showing respectful, helpful, and consistent choices.',
    inputs: {
      teacherPraiseCounts: cappedPraise,
      praiseMedian: round(median(cappedPraise)),
      praiseBonus: round(smoothedPraiseBonus),
      echoBonus: Number(echoBonus),
      incidentCount: Number(incidentCount),
      incidentPenalty,
    },
  };
};

export const scoreParticipation = ({
  achievementEntries = null,
  verifiedAchievements = 0,
  maximumAchievements = 3,
  hasGoldBoost = false,
  goldBoost = 20,
}) => {
  if (Array.isArray(achievementEntries)) {
    const contributions = achievementEntries.map((entry) => ({
      sourceId: entry.sourceId ?? null,
      categoryId: entry.categoryId ?? null,
      categoryName: entry.categoryName ?? 'Achievement',
      awardedPoints: Math.max(0, Number(entry.awardedPoints) || 0),
      maximumPoints: Math.max(1, Number(entry.maximumPoints) || 1),
      growthWeight: Math.max(0, Number(entry.growthWeight) || 0),
      contribution: Math.max(0, Number(entry.contribution) || 0),
    }));
    const achievementSignal = clampSignal(
      contributions.reduce((sum, entry) => sum + entry.contribution, 0),
    );
    return {
      value: round(clampSignal(achievementSignal + (hasGoldBoost ? goldBoost : 0))),
      neutral: contributions.length === 0 && !hasGoldBoost,
      insight: hasGoldBoost
        ? 'Weighted achievement points and your Gold milestone strengthened this signal.'
        : 'Participation uses the awarded points and configured Growth weight of each verified achievement.',
      actionableTip: 'Add evidence-backed achievements and review how each category contributes.',
      inputs: {
        achievementPoints: contributions.reduce((sum, entry) => sum + entry.awardedPoints, 0),
        achievementSignal: round(achievementSignal),
        achievements: contributions,
        goldBoost: hasGoldBoost ? goldBoost : 0,
      },
    };
  }
  const cappedAchievements = Math.min(
    maximumAchievements,
    Math.max(0, Number(verifiedAchievements) || 0),
  );
  const achievementSignal = (cappedAchievements / maximumAchievements) * 100;
  const value = clampSignal(achievementSignal + (hasGoldBoost ? goldBoost : 0));

  return {
    value: round(value),
    neutral: false,
    insight: hasGoldBoost
      ? 'Verified achievements and your Gold milestone strengthened this signal.'
      : 'Participation recognises verified achievements from this cycle.',
    actionableTip: 'Add evidence for achievements so your Class Teacher can verify them.',
    inputs: {
      verifiedAchievements: Number(verifiedAchievements),
      weightedAchievements: cappedAchievements,
      maximumAchievements,
      goldBoost: hasGoldBoost ? goldBoost : 0,
    },
  };
};

export const calculateGrowthScore = ({ dimensions, weights = GROWTH_WEIGHTS }) => {
  const weightTotal = Object.values(weights).reduce((sum, weight) => sum + Number(weight), 0);
  if (Math.abs(weightTotal - 1) > 0.000001) {
    throw new Error('Growth dimension weights must sum to 1');
  }

  const weightedTotal = Object.entries(weights).reduce((sum, [code, weight]) => {
    if (!dimensions[code]) throw new Error(`Missing Growth dimension: ${code}`);
    return sum + clampSignal(dimensions[code].value) * Number(weight);
  }, 0);
  return {
    overallScore: round(1 + (4 * weightedTotal) / 100),
    weightedTotal: round(weightedTotal),
  };
};

export const growthDirection = (currentScore, previousScore) => {
  if (previousScore === null || previousScore === undefined) return 'STEADY';
  const delta = Number(currentScore) - Number(previousScore);
  if (delta > 0.1) return 'UP';
  if (delta < -0.1) return 'NEEDS_ATTENTION';
  return 'STEADY';
};
