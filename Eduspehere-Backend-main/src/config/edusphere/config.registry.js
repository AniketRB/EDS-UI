import { CustomError } from '@/services/core/CustomResponse.js';

const definition = ({
  key,
  valueType,
  defaultValue,
  description,
  featureDependency = null,
  optionSource = null,
  editable = true,
  audited = false,
  validate,
}) =>
  Object.freeze({
    key,
    scope: 'SCHOOL',
    valueType,
    defaultValue,
    description,
    featureDependency,
    optionSource,
    editable,
    audited,
    validate,
  });

const positiveInteger = (value) => Number.isInteger(value) && value > 0;
const percentage = (value) => typeof value === 'number' && value >= 0 && value <= 100;
const boundedInteger = (minimum, maximum) => (value) =>
  Number.isInteger(value) && value >= minimum && value <= maximum;

export const CONFIG_DEFINITIONS = Object.freeze([
  definition({
    key: 'growth.cycle.lengthDays',
    valueType: 'NUMBER',
    defaultValue: 15,
    description: 'Number of calendar days in a Growth cycle.',
    featureDependency: 'growth.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === 15,
  }),
  definition({
    key: 'growth.weights.academic',
    valueType: 'NUMBER',
    defaultValue: 0.35,
    description: 'Academic dimension weight.',
    featureDependency: 'growth.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === 0.35,
  }),
  definition({
    key: 'growth.weights.engagement',
    valueType: 'NUMBER',
    defaultValue: 0.3,
    description: 'Engagement dimension weight.',
    featureDependency: 'growth.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === 0.3,
  }),
  definition({
    key: 'growth.weights.conduct',
    valueType: 'NUMBER',
    defaultValue: 0.2,
    description: 'Conduct and observation dimension weight.',
    featureDependency: 'growth.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === 0.2,
  }),
  definition({
    key: 'growth.weights.participation',
    valueType: 'NUMBER',
    defaultValue: 0.15,
    description: 'Participation and Growth dimension weight.',
    featureDependency: 'growth.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === 0.15,
  }),
  definition({
    key: 'growth.observations.maxWeightedPerTeacherStudentCycle',
    valueType: 'NUMBER',
    defaultValue: 2,
    description: 'Maximum weighted observations by one teacher for one student per cycle.',
    featureDependency: 'growth.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === 2,
  }),
  definition({
    key: 'growth.achievements.maxWeightedPerCycle',
    valueType: 'NUMBER',
    defaultValue: 3,
    description: 'Maximum verified achievements contributing in one cycle.',
    featureDependency: 'growth.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === 3,
  }),
  definition({
    key: 'growth.quiz.minimumAttemptsForAcademicSignal',
    valueType: 'NUMBER',
    defaultValue: 2,
    description: 'Minimum quiz attempts before Academic signal contributes.',
    featureDependency: 'growth.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === 2,
  }),
  definition({
    key: 'growth.tier3.penaltyPerIncident',
    valueType: 'NUMBER',
    defaultValue: -5,
    description: 'Conduct impact of a confirmed Tier 3 incident.',
    featureDependency: 'growth.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === -5,
  }),
  definition({
    key: 'growth.tier3.maximumPenaltyPerCycle',
    valueType: 'NUMBER',
    defaultValue: -15,
    description: 'Maximum Tier 3 Conduct impact in one cycle.',
    featureDependency: 'growth.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === -15,
  }),
  definition({
    key: 'growth.tier3.cleanCyclesToResolve',
    valueType: 'NUMBER',
    defaultValue: 2,
    description: 'Clean cycles required to resolve a Tier 3 incident.',
    featureDependency: 'growth.enabled',
    audited: true,
    validate: positiveInteger,
  }),
  definition({
    key: 'echo.participation.minimumGrade',
    valueType: 'NUMBER',
    defaultValue: 9,
    description: 'Lowest grade number whose students may participate in Echo.',
    featureDependency: 'echo.enabled',
    optionSource: 'CURRENT_CLASS_GRADES',
    audited: true,
    validate: boundedInteger(-2, 12),
  }),
  definition({
    key: 'echo.participation.maxSubmissionsPerDay',
    valueType: 'NUMBER',
    defaultValue: 5,
    description:
      'Maximum named Echoes one student may submit per school-local day. Allowed range: 1–10.',
    featureDependency: 'echo.enabled',
    audited: true,
    validate: boundedInteger(1, 10),
  }),
  definition({
    key: 'echo.points.submission',
    valueType: 'NUMBER',
    defaultValue: 1,
    description: 'Points awarded immediately when a student submits an Echo. Allowed range: 0–100.',
    featureDependency: 'echo.enabled',
    audited: true,
    validate: boundedInteger(0, 100),
  }),
  definition({
    key: 'echo.points.classWallPromotion',
    valueType: 'NUMBER',
    defaultValue: 10,
    description:
      'Additional points awarded when the assigned Class Teacher promotes an Echo to the Class Wall. Allowed range: 0–100.',
    featureDependency: 'echo.enabled',
    audited: true,
    validate: boundedInteger(0, 100),
  }),
  definition({
    key: 'echo.points.schoolWallPromotion',
    valueType: 'NUMBER',
    defaultValue: 10,
    description:
      'Additional points awarded when a Principal or School Admin promotes a class-approved Echo to the School Wall. Allowed range: 0–100.',
    featureDependency: 'echo.enabled',
    audited: true,
    validate: boundedInteger(0, 100),
  }),
  definition({
    key: 'moderation.echo.windowHours',
    valueType: 'NUMBER',
    defaultValue: 48,
    description: 'Echo moderation service-level window.',
    featureDependency: 'echo.enabled',
    audited: true,
    validate: positiveInteger,
  }),
  definition({
    key: 'moderation.wall.windowHours',
    valueType: 'NUMBER',
    defaultValue: 48,
    description: 'Teacher School Wall post review window.',
    featureDependency: 'schoolWall.enabled',
    audited: true,
    validate: positiveInteger,
  }),
  definition({
    key: 'moderation.tier2.escalationHours',
    valueType: 'NUMBER',
    defaultValue: 48,
    description: 'Time before an untouched Tier 2 concern escalates to the Principal.',
    featureDependency: 'growth.enabled',
    audited: true,
    validate: positiveInteger,
  }),
  definition({
    key: 'moderation.tier3.parentNotificationHours',
    valueType: 'NUMBER',
    defaultValue: 24,
    description: 'Maximum delay before notifying a parent about a Tier 3 incident.',
    featureDependency: 'growth.enabled',
    audited: true,
    validate: positiveInteger,
  }),
  definition({
    key: 'quiz.notifications.preOpenMinutes',
    valueType: 'NUMBER',
    defaultValue: 5,
    description: 'Minutes before a scheduled quiz opens when students receive a reminder.',
    featureDependency: 'quiz.enabled',
    audited: true,
    validate: boundedInteger(1, 60),
  }),
  definition({
    key: 'resources.acknowledgement.reminderThresholdPercent',
    valueType: 'NUMBER',
    defaultValue: 70,
    description: 'Acknowledgement percentage below which an unread reminder is allowed.',
    audited: false,
    validate: percentage,
  }),
  definition({
    key: 'resources.acknowledgement.reminderWindowHours',
    valueType: 'NUMBER',
    defaultValue: 48,
    description: 'Delay before a resource acknowledgement reminder is eligible.',
    audited: false,
    validate: positiveInteger,
  }),
  definition({
    key: 'spark.wall.picksPerClassWeek',
    valueType: 'NUMBER',
    defaultValue: 3,
    description: 'Maximum Spark Wall picks for a class in one week.',
    featureDependency: 'spark.enabled',
    audited: true,
    validate: positiveInteger,
  }),
  definition({
    key: 'spark.goldBadge.streakDays',
    valueType: 'NUMBER',
    defaultValue: 20,
    description: 'Spark streak required for the Gold badge.',
    featureDependency: 'spark.enabled',
    audited: true,
    validate: positiveInteger,
  }),
  definition({
    key: 'spark.privateBadge.streakDays',
    valueType: 'NUMBER',
    defaultValue: 5,
    description: 'Spark streak required for the private student and parent milestone badge.',
    featureDependency: 'spark.enabled',
    editable: false,
    audited: true,
    validate: (value) => value === 5,
  }),
  definition({
    key: 'spark.streakRisk.reminderWindowMinutes',
    valueType: 'NUMBER',
    defaultValue: 180,
    description:
      'Evening minutes before a Spark deadline when one private streak-risk reminder is eligible.',
    featureDependency: 'spark.enabled',
    audited: true,
    validate: boundedInteger(60, 360),
  }),
  definition({
    key: 'drop.rateLimit.windowHours',
    valueType: 'NUMBER',
    defaultValue: 6,
    description: 'Anonymous Drop rate-limit window.',
    featureDependency: 'drop.enabled',
    audited: true,
    validate: positiveInteger,
  }),
  definition({
    key: 'drop.rateLimit.maxSubmissions',
    valueType: 'NUMBER',
    defaultValue: 1,
    description: 'Maximum anonymous Drop submissions per ephemeral device token window.',
    featureDependency: 'drop.enabled',
    audited: true,
    validate: positiveInteger,
  }),
  definition({
    key: 'registration.selfSignup.enabled',
    valueType: 'BOOLEAN',
    defaultValue: false,
    description: 'Whether a school accepts controlled self-signup requests.',
    audited: true,
    validate: (value) => typeof value === 'boolean',
  }),
  definition({
    key: 'registration.inviteOnly.enabled',
    valueType: 'BOOLEAN',
    defaultValue: true,
    description: 'Whether school-issued invitations are required.',
    audited: true,
    validate: (value) => typeof value === 'boolean',
  }),
]);

export const FEATURE_DEFINITIONS = Object.freeze(
  [
    {
      key: 'growth.enabled',
      enabled: true,
      launchReady: true,
      description:
        'Fifteen-day append-only Growth cycles with protected observation and incident workflows.',
    },
    {
      key: 'spark.enabled',
      enabled: true,
      launchReady: true,
      description: 'Daily Spark participation with blind, moderated weekly Wall selection.',
    },
    {
      key: 'spark.perClass',
      enabled: true,
      launchReady: true,
      description: 'Class-specific Spark prompts and relationship-scoped moderation.',
    },
    {
      key: 'echo.enabled',
      enabled: true,
      launchReady: true,
      description: 'Named, moderated student reflections.',
    },
    {
      key: 'drop.enabled',
      enabled: true,
      launchReady: true,
      description:
        'Anonymous safety channel with ephemeral rate limiting and audited administration.',
    },
    {
      key: 'quiz.enabled',
      enabled: true,
      launchReady: true,
      description: 'Secure mapped-teacher quizzes with locked answer keys and auto-scoring.',
    },
    {
      key: 'classWall.enabled',
      enabled: true,
      launchReady: true,
      description: 'Class-scoped collaboration wall.',
    },
    {
      key: 'schoolWall.enabled',
      enabled: true,
      launchReady: true,
      description: 'Public approved School Wall.',
    },
    {
      key: 'houseCup.enabled',
      enabled: true,
      launchReady: true,
      description: 'Culture-only House Cup points and administrator recognition.',
    },
    {
      key: 'skillsMatrix.enabled',
      enabled: true,
      launchReady: true,
      description: 'Verified per-student skills matrix.',
    },
  ].map((feature) => Object.freeze({ launchReady: false, ...feature })),
);

const definitionsByKey = new Map(CONFIG_DEFINITIONS.map((item) => [item.key, item]));

export const getConfigDefinition = (key) => definitionsByKey.get(key) ?? null;

export const validateConfigValue = (key, value) => {
  const configDefinition = getConfigDefinition(key);
  if (!configDefinition) throw new CustomError(`Unsupported configuration key: ${key}`, 400);
  if (!configDefinition.validate(value)) {
    throw new CustomError(`Invalid value for configuration key: ${key}`, 400);
  }
  return configDefinition;
};

export const getDefaultConfigRows = () =>
  CONFIG_DEFINITIONS.map((item) => ({
    scope: item.scope,
    key: item.key,
    value: item.defaultValue,
    valueType: item.valueType,
    description: item.description,
    isSecret: false,
  }));

export const assertGrowthWeightsSumToOne = (rows) => {
  const weightPrefix = 'growth.weights.';
  const weights = rows.filter((row) => row.key.startsWith(weightPrefix));
  const total = weights.reduce((sum, row) => sum + Number(row.value), 0);
  if (Math.abs(total - 1) > 0.000001) {
    throw new CustomError('Growth dimension weights must sum to 1', 400);
  }
  return true;
};
