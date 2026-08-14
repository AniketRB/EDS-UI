import {
  tenantGrowthLeaderFeatureSchema,
  tenantHousePointsSchema,
} from "../schemas/tenantHonourBoard.schemas.js";

export const HONOUR_BOARD_PERMISSIONS = Object.freeze({
  READ: "honour-board:read",
  MANAGE: "honour-board:manage",
  MANAGE_WALL: "wall:manage",
});

export const honourBoardRecognitionLabels = Object.freeze({
  AVAILABLE: "Available to feature",
  PENDING_REVIEW: "Awaiting Wall review",
  REQUESTED_CHANGES: "Wall changes requested",
  DECLINED: "Wall publication declined",
  PUBLISHED: "Featured on School Wall",
  ARCHIVED: "Archived from School Wall",
});

const administratorKinds = new Set(["PRINCIPAL", "SCHOOL_ADMIN"]);

const hasPermission = (context, permission) =>
  Array.isArray(context?.permissions) &&
  context.permissions.includes(permission);

export const getTenantHonourBoardFeature = (context) =>
  context?.features?.find((feature) => feature.key === "houseCup.enabled") ??
  null;

export const hasTenantHonourBoardAuthority = (context) =>
  administratorKinds.has(context?.user?.kind) &&
  getTenantHonourBoardFeature(context)?.enabled === true &&
  (hasPermission(context, HONOUR_BOARD_PERMISSIONS.READ) ||
    hasPermission(context, HONOUR_BOARD_PERMISSIONS.MANAGE));

export const canManageTenantHonourBoard = (context) =>
  hasTenantHonourBoardAuthority(context) &&
  hasPermission(context, HONOUR_BOARD_PERMISSIONS.MANAGE);

export const canFeatureTenantGrowthLeader = (context) =>
  canManageTenantHonourBoard(context) &&
  hasPermission(context, HONOUR_BOARD_PERMISSIONS.MANAGE_WALL) &&
  context?.features?.some(
    (feature) =>
      feature.key === "schoolWall.enabled" && feature.enabled === true,
  ) === true;

const finiteNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const projectRecognition = (value = {}) => ({
  state: String(value.state ?? "AVAILABLE"),
  featured: value.featured === true,
  wallPost: value.wallPost
    ? {
        id: value.wallPost.id,
        status: value.wallPost.status,
        public: value.wallPost.public === true,
        publishedAt: value.wallPost.publishedAt ?? null,
        reviewDeadlineAt: value.wallPost.reviewDeadlineAt ?? null,
      }
    : null,
});

export const projectTenantHonourBoard = (value = {}) => ({
  cultureOnly: value.cultureOnly === true,
  growthImpact: value.growthImpact === "NONE" ? "NONE" : value.growthImpact,
  houses: Array.isArray(value.houses)
    ? value.houses.map((house) => ({
        id: house.id,
        name: String(house.name ?? "House"),
        color: house.color ?? null,
        points: finiteNumber(house.points),
        rank: finiteNumber(house.rank, null),
        growthImpact: house.growthImpact ?? "NONE",
      }))
    : [],
  recentPointEntries: Array.isArray(value.recentPointEntries)
    ? value.recentPointEntries.map((entry) => ({
        id: entry.id,
        points: finiteNumber(entry.points),
        reason: String(entry.reason ?? ""),
        createdAt: entry.createdAt ?? null,
        house: entry.house
          ? {
              id: entry.house.id,
              name: String(entry.house.name ?? "House"),
              color: entry.house.color ?? null,
            }
          : null,
        actor: entry.actor
          ? {
              userId: entry.actor.id,
              fullName: String(entry.actor.fullName ?? "Administrator"),
              kind: entry.actor.kind ?? null,
            }
          : null,
      }))
    : [],
  topGrowthLeaders: {
    cycle: value.topGrowthLeaders?.cycle
      ? {
          id: value.topGrowthLeaders.cycle.id,
          cycleNumber: finiteNumber(value.topGrowthLeaders.cycle.cycleNumber),
          startsOn: value.topGrowthLeaders.cycle.startsOn ?? null,
          endsOn: value.topGrowthLeaders.cycle.endsOn ?? null,
          status: value.topGrowthLeaders.cycle.status ?? null,
          lastRecalculatedAt:
            value.topGrowthLeaders.cycle.lastRecalculatedAt ?? null,
        }
      : null,
    leaders: Array.isArray(value.topGrowthLeaders?.leaders)
      ? value.topGrowthLeaders.leaders.map((leader) => ({
          studentId: leader.studentId,
          userId: leader.userId,
          fullName: String(leader.fullName ?? "Student"),
          avatarUrl: leader.avatarUrl ?? null,
          rollNo: leader.rollNo ?? null,
          admissionNo: leader.admissionNo ?? null,
          class: leader.class
            ? {
                id: leader.class.id,
                displayName: String(leader.class.displayName ?? "Class"),
              }
            : null,
          score: finiteNumber(leader.score),
          direction: leader.direction ?? null,
          state: leader.state
            ? {
                label: String(leader.state.label ?? ""),
                color: leader.state.color ?? null,
              }
            : null,
          rank: finiteNumber(leader.rank),
          recognition: projectRecognition(leader.recognition),
        }))
      : [],
  },
});

export const buildTenantHousePointsPayload = (values) => {
  const parsed = tenantHousePointsSchema.parse(values);
  return { points: parsed.points, reason: parsed.reason };
};

export const getTenantHousePointsFingerprint = (houseId, payload) =>
  JSON.stringify({ houseId, ...payload });

export const buildTenantGrowthLeaderFeaturePayload = (cycleId) =>
  tenantGrowthLeaderFeatureSchema.parse({ cycleId });

export const getTenantGrowthLeaderFeatureFingerprint = (studentId, payload) =>
  JSON.stringify({ studentId, ...payload });

export const getTenantHonourBoardErrorStatus = (error) =>
  Number(error?.response?.status ?? error?.status ?? error?.statusCode ?? 0);

export const getTenantHonourBoardErrorMessage = (error) => {
  const status = getTenantHonourBoardErrorStatus(error);
  if (status === 404) {
    return (
      error?.response?.data?.message ||
      "The Honour Board is disabled or this school-scoped record is unavailable."
    );
  }
  if (status === 409) {
    return (
      error?.response?.data?.message ||
      "The action conflicts with the latest recognition or consent state. Reload and try again."
    );
  }
  return (
    error?.response?.data?.message ||
    error?.message ||
    "The Honour Board action could not be completed. Please try again."
  );
};

export const getHousePointsNotice = (result) => ({
  title: result.idempotentReplay
    ? "House points were already recorded"
    : "House points recorded",
  message: `${result.entry.points} culture-only points were added to ${result.house.name}. Growth scores were not changed.`,
});

export const getGrowthLeaderFeatureNotice = (result) => {
  const state = result.recognition?.state;
  if (state === "PUBLISHED") {
    return {
      title: result.idempotentReplay
        ? "Recognition is already featured"
        : "Recognition featured",
      message:
        "The consent-backed recognition is published on the School Wall. The student's score and rank remain private.",
    };
  }
  return {
    title: result.idempotentReplay
      ? "Recognition request already exists"
      : "Recognition sent for review",
    message:
      "The School Wall review and active-consent gates must complete before publication.",
  };
};

export const formatHonourBoardDate = (value, options = {}) => {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    ...options,
  }).format(date);
};

export const formatHonourBoardScore = (value) =>
  new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(finiteNumber(value));
