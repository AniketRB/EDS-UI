import { htmlToPlainText } from "./safe-content.js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DIRECTIONS = new Set(["UP", "STEADY", "NEEDS_ATTENTION"]);
const OBSERVATION_TYPES = new Set(["PRAISE", "CONCERN"]);
const OBSERVATION_POINT_STATUSES = new Set([
  "AWARDED",
  "NON_SCORING_CONCERN",
  "NO_POINTS",
  "LIMIT_REACHED",
]);
const POINT_EVENT_TYPES = new Set([
  "QUIZ_ATTEMPTED",
  "QUIZ_SCORE",
  "RESOURCE_ACKNOWLEDGED",
  "HOMEWORK_SUBMITTED",
  "SPARK_ATTEMPTED",
  "SPARK_STREAK_BADGE",
  "ECHO_SUBMITTED",
  "ECHO_ACKNOWLEDGED",
  "ECHO_DISCARDED",
  "ECHO_CLASS_PROMOTED",
  "ECHO_SCHOOL_PROMOTED",
  "ECHO_APPROVED",
  "ECHO_REMARKED",
  "ACHIEVEMENT_VERIFIED",
  "OBSERVATION_LOGGED",
  "BADGE_EARNED",
  "MANUAL_ADJUSTMENT",
  "REVERSAL",
]);
const DIMENSIONS = Object.freeze({
  ACAD: 0.35,
  ENGG: 0.3,
  COND: 0.2,
  PART: 0.15,
});
const FORBIDDEN_KEYS =
  /^(peer|peers|peerScores|rank|ranking|classRank|classAverage|atRisk|lowPerformer|studentId|schoolId|teacherUserId|actorUserId|sourceId|escalation|incident)$/i;

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const assertExactKeys = (value, allowed, label) => {
  if (Object.keys(value).some((key) => !allowed.has(key))) {
    throw new Error(`${label} contains an unexpected field`);
  }
};

const asString = (value) => {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized || null;
};

const asUuid = (value) => {
  const normalized = asString(value);
  return normalized && UUID_PATTERN.test(normalized) ? normalized : null;
};

const asDate = (value) => {
  const normalized = asString(value);
  return normalized && Number.isFinite(Date.parse(normalized))
    ? normalized
    : null;
};

const asHttpsUrl = (value) => {
  const normalized = asString(value);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
};

const asNumber = (value, minimum, maximum) => {
  const number = Number(value);
  return Number.isFinite(number) && number >= minimum && number <= maximum
    ? number
    : null;
};

const asInteger = (value, minimum = 0) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= minimum ? number : null;
};

const asSignedInteger = (value) => {
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
};

const assertNoPrivateComparisonFields = (value, depth = 0) => {
  if (depth > 8 || value === null || value === undefined) return;
  if (Array.isArray(value)) {
    value.forEach((item) => assertNoPrivateComparisonFields(item, depth + 1));
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.test(key)) {
      throw new Error("Growth response contains a disallowed comparison field");
    }
    assertNoPrivateComparisonFields(nested, depth + 1);
  }
};

const unwrap = (responseValue) => {
  if (!isRecord(responseValue) || responseValue.success !== true) {
    throw new Error(
      asString(responseValue?.message) || "Growth request was not successful",
    );
  }
  if (!isRecord(responseValue.data)) {
    throw new Error("Growth response data is missing");
  }
  assertNoPrivateComparisonFields(responseValue.data);
  return responseValue.data;
};

const normalizeState = (value) => {
  if (value === null || value === undefined) return null;
  const state = isRecord(value) ? value : {};
  const code = asString(state.code);
  const label = htmlToPlainText(state.label);
  const color = asString(state.color);
  if (!code || !label) throw new Error("Growth state is invalid");
  return {
    code,
    label,
    color: color && /^#[0-9a-f]{6}$/i.test(color) ? color : null,
  };
};

const normalizeDimension = (value) => {
  const dimension = isRecord(value) ? value : {};
  const code = asString(dimension.code);
  const name = htmlToPlainText(dimension.name);
  const signal = asNumber(dimension.value, 0, 100);
  const weight = asNumber(dimension.weight, 0, 1);
  if (
    !code ||
    !Object.hasOwn(DIMENSIONS, code) ||
    !name ||
    signal === null ||
    weight === null ||
    Math.abs(weight - DIMENSIONS[code]) > 0.000001
  ) {
    throw new Error("A Growth dimension is invalid");
  }
  return {
    code,
    name,
    value: signal,
    weight,
    insight: htmlToPlainText(dimension.insight) || null,
    actionableTip: htmlToPlainText(dimension.actionableTip) || null,
  };
};

const normalizeSnapshot = (value) => {
  const snapshot = isRecord(value) ? value : {};
  const id = asUuid(snapshot.id);
  const version = asInteger(snapshot.version, 1);
  const score = asNumber(snapshot.score, 1, 5);
  const direction = asString(snapshot.direction);
  const computedAt = asDate(snapshot.computedAt);
  const cycle = isRecord(snapshot.cycle) ? snapshot.cycle : {};
  const cycleId = asUuid(cycle.id);
  const cycleNumber = asInteger(cycle.cycleNumber, 1);
  const startsOn = asDate(cycle.startsOn);
  const endsOn = asDate(cycle.endsOn);
  const status = asString(cycle.status);
  if (
    !id ||
    version === null ||
    score === null ||
    !DIRECTIONS.has(direction) ||
    !computedAt ||
    !cycleId ||
    cycleNumber === null ||
    !startsOn ||
    !endsOn ||
    !status ||
    !Array.isArray(snapshot.dimensions)
  ) {
    throw new Error("Growth snapshot is invalid");
  }
  const dimensions = snapshot.dimensions.map(normalizeDimension);
  if (
    dimensions.length !== Object.keys(DIMENSIONS).length ||
    new Set(dimensions.map((dimension) => dimension.code)).size !==
      dimensions.length
  ) {
    throw new Error("A Growth snapshot requires four unique dimensions");
  }
  return {
    id,
    version,
    score,
    direction,
    computedAt,
    summary: htmlToPlainText(snapshot.summary) || null,
    state: normalizeState(snapshot.state),
    cycle: { id: cycleId, cycleNumber, startsOn, endsOn, status },
    dimensions,
  };
};

const normalizeTimelineItem = (value) => {
  const item = isRecord(value) ? value : {};
  const id = asString(item.id);
  const type = asString(item.type);
  const occurredAt = asDate(item.occurredAt);
  const cycleId = asUuid(item.cycleId);
  if (
    !id ||
    !["CYCLE_SCORE", "CONCERN_NOTE"].includes(type) ||
    !occurredAt ||
    !cycleId
  ) {
    throw new Error("Growth timeline item is invalid");
  }
  if (type === "CONCERN_NOTE") {
    return { id, type, occurredAt, cycleId, message: "A concern was noted." };
  }
  const score = asNumber(item.score, 1, 5);
  if (score === null) throw new Error("Growth timeline score is invalid");
  return {
    id,
    type,
    occurredAt,
    cycleId,
    message: htmlToPlainText(item.message) || "A Growth snapshot is ready.",
    score,
  };
};

export const normalizeOwnGrowthResponse = (responseValue) => {
  const data = unwrap(responseValue);
  const profile = isRecord(data.profile) ? data.profile : {};
  const currentScore =
    profile.currentScore === null ? null : asNumber(profile.currentScore, 1, 5);
  const personalBestScore =
    profile.personalBestScore === null
      ? null
      : asNumber(profile.personalBestScore, 1, 5);
  const accumulatedPoints = asSignedInteger(profile.accumulatedPoints);
  if (
    currentScore === null &&
    profile.currentScore !== null &&
    profile.currentScore !== undefined
  ) {
    throw new Error("Current Growth score is invalid");
  }
  if (
    personalBestScore === null &&
    profile.personalBestScore !== null &&
    profile.personalBestScore !== undefined
  ) {
    throw new Error("Personal best Growth score is invalid");
  }
  if (accumulatedPoints === null) {
    throw new Error("Accumulated Growth points are invalid");
  }
  if (!Array.isArray(data.history) || !Array.isArray(data.timeline)) {
    throw new Error("Growth history is incomplete");
  }
  const history = data.history.map(normalizeSnapshot);
  const current =
    data.current === null ? null : normalizeSnapshot(data.current);
  if (
    (current && history[0]?.id !== current.id) ||
    (!current && history.length)
  ) {
    throw new Error("Current Growth snapshot does not match history");
  }
  return {
    profile: {
      currentScore,
      currentState: htmlToPlainText(profile.currentState) || null,
      personalBestScore,
      accumulatedPoints,
    },
    current,
    history,
    timeline: data.timeline.map(normalizeTimelineItem),
    privacy:
      htmlToPlainText(data.privacy) ||
      "This view contains only your own Growth information.",
  };
};

const normalizePointCycle = (value) => {
  if (value === null || value === undefined) return null;
  const cycle = isRecord(value) ? value : {};
  const cycleNumber = asInteger(cycle.cycleNumber, 1);
  const startsOn = asDate(cycle.startsOn);
  const endsOn = asDate(cycle.endsOn);
  if (cycleNumber === null || !startsOn || !endsOn) {
    throw new Error("Points history cycle is invalid");
  }
  return { cycleNumber, startsOn, endsOn };
};

const normalizePointScoring = (value) => {
  if (value === null || value === undefined) return null;
  const scoring = isRecord(value) ? value : {};
  const category = htmlToPlainText(scoring.category);
  const maximumPoints = asNumber(scoring.maximumPoints, 1, 100000);
  const growthWeight = asNumber(scoring.growthWeight, 0, 100);
  const growthContribution = asNumber(scoring.growthContribution, 0, 100);
  const growthDimension = asString(scoring.growthDimension);
  if (
    !category ||
    maximumPoints === null ||
    growthWeight === null ||
    growthContribution === null ||
    !Object.hasOwn(DIMENSIONS, growthDimension)
  ) {
    throw new Error("Points history scoring provenance is invalid");
  }
  return {
    category,
    maximumPoints,
    growthWeight,
    growthContribution,
    growthDimension,
  };
};

const normalizePointItem = (value) => {
  const item = isRecord(value) ? value : {};
  const id = asUuid(item.id);
  const type = asString(item.type);
  const label = htmlToPlainText(item.label);
  const source = htmlToPlainText(item.source);
  const scope = htmlToPlainText(item.scope);
  const points = asSignedInteger(item.points);
  const occurredAt = asDate(item.occurredAt);
  if (
    !id ||
    !POINT_EVENT_TYPES.has(type) ||
    !label ||
    !source ||
    !scope ||
    points === null ||
    points === 0 ||
    !occurredAt
  ) {
    throw new Error("A points history entry is invalid");
  }
  return {
    id,
    type,
    label,
    source,
    scope,
    points,
    occurredAt,
    cycle: normalizePointCycle(item.cycle),
    scoring: normalizePointScoring(item.scoring),
  };
};

export const normalizeOwnPointHistoryResponse = (responseValue) => {
  const data = unwrap(responseValue);
  const summary = isRecord(data.summary) ? data.summary : {};
  const pagination = isRecord(data.pagination) ? data.pagination : {};
  const balance = asSignedInteger(summary.balance);
  const earned = asInteger(summary.earned);
  const reversed = asInteger(summary.reversed);
  const entries = asInteger(summary.entries);
  const page = asInteger(pagination.page, 1);
  const limit = asInteger(pagination.limit, 1);
  const total = asInteger(pagination.total);
  const totalPages = asInteger(pagination.totalPages, 1);
  if (
    balance === null ||
    earned === null ||
    reversed === null ||
    entries === null ||
    earned - reversed !== balance ||
    !Array.isArray(data.items) ||
    page === null ||
    limit === null ||
    total === null ||
    totalPages === null ||
    entries !== total ||
    typeof pagination.hasNext !== "boolean" ||
    typeof pagination.hasPrevious !== "boolean"
  ) {
    throw new Error("Points history is incomplete");
  }
  return {
    summary: { balance, earned, reversed, entries },
    items: data.items.map(normalizePointItem),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: pagination.hasNext,
      hasPrevious: pagination.hasPrevious,
    },
    privacy:
      htmlToPlainText(data.privacy) ||
      "Only your own points ledger is included.",
  };
};

const normalizeObservationCategory = (value, type) => {
  const category = isRecord(value) ? value : {};
  assertExactKeys(
    category,
    new Set(["label", "minPoints", "maxPoints", "awardedPoints"]),
    "Observation category",
  );
  const label = htmlToPlainText(category.label);
  const minPoints = asInteger(category.minPoints);
  const maxPoints = asInteger(category.maxPoints);
  const awardedPoints = asInteger(category.awardedPoints);
  if (
    !label ||
    minPoints === null ||
    maxPoints === null ||
    awardedPoints === null ||
    minPoints > 10 ||
    maxPoints > 10 ||
    awardedPoints > 10 ||
    maxPoints < minPoints ||
    (type === "CONCERN" &&
      (minPoints !== 0 || maxPoints !== 0 || awardedPoints !== 0))
  ) {
    throw new Error("An observation category is invalid");
  }
  return { label, minPoints, maxPoints, awardedPoints };
};

const normalizeObservationItem = (value) => {
  const item = isRecord(value) ? value : {};
  assertExactKeys(
    item,
    new Set([
      "id",
      "type",
      "feedback",
      "rating",
      "awardedPoints",
      "pointStatus",
      "categories",
      "teacher",
      "cycle",
      "createdAt",
    ]),
    "Observation",
  );
  const id = asUuid(item.id);
  const type = asString(item.type);
  const feedback = htmlToPlainText(item.feedback);
  const rating = asInteger(item.rating);
  const awardedPoints = asInteger(item.awardedPoints);
  const pointStatus = asString(item.pointStatus);
  const teacher = isRecord(item.teacher) ? item.teacher : {};
  assertExactKeys(
    teacher,
    new Set(["fullName", "avatarUrl"]),
    "Observation teacher",
  );
  assertExactKeys(
    isRecord(item.cycle) ? item.cycle : {},
    new Set(["cycleNumber", "startsOn", "endsOn"]),
    "Observation cycle",
  );
  const teacherName = htmlToPlainText(teacher.fullName);
  const cycle = normalizePointCycle(item.cycle);
  const createdAt = asDate(item.createdAt);
  if (
    !id ||
    !OBSERVATION_TYPES.has(type) ||
    !feedback ||
    rating === null ||
    rating > 10 ||
    awardedPoints === null ||
    !OBSERVATION_POINT_STATUSES.has(pointStatus) ||
    !teacherName ||
    !cycle ||
    !createdAt ||
    !Array.isArray(item.categories) ||
    item.categories.length < 1 ||
    item.categories.length > 10
  ) {
    throw new Error("An observation history entry is invalid");
  }
  const categories = item.categories.map((category) =>
    normalizeObservationCategory(category, type),
  );
  if (
    categories.reduce((sum, category) => sum + category.awardedPoints, 0) !==
      awardedPoints ||
    (pointStatus === "AWARDED") !== awardedPoints > 0 ||
    (type === "CONCERN") !== (pointStatus === "NON_SCORING_CONCERN")
  ) {
    throw new Error("Observation points do not reconcile");
  }
  const rawAvatar = asString(teacher.avatarUrl);
  const avatarUrl = asHttpsUrl(rawAvatar);
  if (rawAvatar && !avatarUrl) {
    throw new Error("Observation teacher avatar is invalid");
  }
  return {
    id,
    type,
    feedback,
    rating,
    awardedPoints,
    pointStatus,
    categories,
    teacher: { fullName: teacherName, avatarUrl },
    cycle,
    createdAt,
  };
};

export const normalizeOwnObservationsResponse = (responseValue) => {
  const data = unwrap(responseValue);
  assertExactKeys(
    data,
    new Set(["items", "pagination", "privacy"]),
    "Observation history",
  );
  const pagination = isRecord(data.pagination) ? data.pagination : {};
  assertExactKeys(
    pagination,
    new Set(["page", "limit", "total", "totalPages", "hasNext", "hasPrevious"]),
    "Observation pagination",
  );
  const page = asInteger(pagination.page, 1);
  const limit = asInteger(pagination.limit, 1);
  const total = asInteger(pagination.total);
  const totalPages = asInteger(pagination.totalPages, 1);
  if (
    !Array.isArray(data.items) ||
    page === null ||
    limit === null ||
    total === null ||
    totalPages === null ||
    data.items.length > limit ||
    typeof pagination.hasNext !== "boolean" ||
    typeof pagination.hasPrevious !== "boolean"
  ) {
    throw new Error("Observation history is incomplete");
  }
  return {
    items: data.items.map(normalizeObservationItem),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: pagination.hasNext,
      hasPrevious: pagination.hasPrevious,
    },
    privacy:
      htmlToPlainText(data.privacy) ||
      "Only observations recorded for your own student profile are included.",
  };
};

export const directionLabel = (direction) =>
  ({ UP: "Moving up", STEADY: "Steady", NEEDS_ATTENTION: "Needs attention" })[
    direction
  ] || "Steady";
