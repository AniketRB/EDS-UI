import { buildAchievementSubmissionBody } from "../schemas/achievement.schemas.js";
import { API_ENDPOINTS } from "./api.constants.js";
import { htmlToPlainText } from "./safe-content.js";

export const ACHIEVEMENT_DISPLAY_STATUSES = Object.freeze([
  "ALL",
  "UNDER_REVIEW",
  "ADDITIONAL_REVIEW",
  "NOT_VERIFIED",
  "VERIFIED",
]);
export const ACHIEVEMENT_REVIEW_DISPLAY_STATUSES = Object.freeze([
  "UNDER_REVIEW",
  "ADDITIONAL_REVIEW",
  "NOT_VERIFIED",
]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._~-]{1,160}$/;
const DISPLAY_STATUSES = new Set(ACHIEVEMENT_DISPLAY_STATUSES.slice(1));
const QUERY_STATUS_BY_DISPLAY = Object.freeze({
  ALL: "ALL",
  UNDER_REVIEW: "SUBMITTED",
  ADDITIONAL_REVIEW: "NEEDS_SECOND_APPROVAL",
  NOT_VERIFIED: "DECLINED",
  VERIFIED: "VERIFIED",
});
const FORBIDDEN_KEYS =
  /^(status|student|studentId|studentUserId|submittedByUserId|loggedBy|loggedByTeacherId|verifiedBy|verifiedByTeacherId|secondApprover|secondApproverUserId|anomaly|anomalies|anomalyFlag|anomalyFlags|anomalyDetails|declineReason|reason|requestHash|idempotencyKey|schoolId)$/i;
const OWN_ACHIEVEMENT_KEYS = new Set([
  "id",
  "title",
  "category",
  "categoryId",
  "pointRange",
  "growthWeight",
  "awardedPoints",
  "description",
  "evidenceUrl",
  "displayStatus",
  "createdAt",
  "updatedAt",
  "verifiedAt",
  "classSection",
  "submittedBy",
]);

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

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
  if (value === null || value === undefined) return null;
  const normalized = asString(value);
  return normalized && Number.isFinite(Date.parse(normalized))
    ? normalized
    : null;
};

const asInteger = (value, minimum = 0) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= minimum ? number : null;
};

const asHttpsUrl = (value) => {
  const normalized = asString(value);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    return url.protocol === "https:" && !url.username && !url.password
      ? normalized
      : null;
  } catch {
    return null;
  }
};

const assertNoPrivateFields = (value, depth = 0) => {
  if (value === null || value === undefined) return;
  if (depth > 7) throw new Error("Achievement response is too deeply nested");
  if (Array.isArray(value)) {
    value.forEach((item) => assertNoPrivateFields(item, depth + 1));
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.test(key)) {
      throw new Error("Achievement response contains private workflow data");
    }
    assertNoPrivateFields(nested, depth + 1);
  }
};

const assertAllowedKeys = (value, allowedKeys, label) => {
  if (Object.keys(value).some((key) => !allowedKeys.has(key))) {
    throw new Error(`${label} contains an unexpected field`);
  }
};

const unwrap = (responseValue, fallback) => {
  if (!isRecord(responseValue) || responseValue.success !== true) {
    throw new Error(asString(responseValue?.message) || fallback);
  }
  if (!isRecord(responseValue.data)) throw new Error(fallback);
  assertNoPrivateFields(responseValue.data);
  return responseValue.data;
};

const normalizeClassSection = (value) => {
  if (value === null || value === undefined) return null;
  const classSection = isRecord(value) ? value : {};
  assertAllowedKeys(
    classSection,
    new Set(["id", "displayName"]),
    "Achievement class",
  );
  const id = asUuid(classSection.id);
  const displayName = htmlToPlainText(classSection.displayName);
  if (!id || !displayName) throw new Error("Achievement class is invalid");
  return { displayName };
};

const normalizeSubmitter = (value) => {
  const submitter = isRecord(value) ? value : {};
  assertAllowedKeys(
    submitter,
    new Set(["fullName", "kind"]),
    "Achievement submitter",
  );
  const fullName = htmlToPlainText(submitter.fullName);
  const kind = asString(submitter.kind);
  if (!fullName || !["STUDENT", "TEACHER"].includes(kind)) {
    throw new Error("Achievement submitter is invalid");
  }
  return { fullName, kind };
};

const normalizeOwnAchievement = (value) => {
  const achievement = isRecord(value) ? value : {};
  assertAllowedKeys(achievement, OWN_ACHIEVEMENT_KEYS, "Own achievement");
  const id = asUuid(achievement.id);
  const title = htmlToPlainText(achievement.title);
  const category = htmlToPlainText(achievement.category);
  const categoryId = asUuid(achievement.categoryId);
  const pointRange = isRecord(achievement.pointRange)
    ? {
        min: asInteger(achievement.pointRange.min),
        max: asInteger(achievement.pointRange.max),
      }
    : null;
  const growthWeight = Number(achievement.growthWeight);
  const awardedPoints = asInteger(achievement.awardedPoints);
  const description = htmlToPlainText(achievement.description) || null;
  const evidenceUrl = asHttpsUrl(achievement.evidenceUrl);
  const displayStatus = asString(achievement.displayStatus);
  const createdAt = asDate(achievement.createdAt);
  const updatedAt = asDate(achievement.updatedAt);
  const verifiedAt = asDate(achievement.verifiedAt);
  if (
    !id ||
    !title ||
    title.length > 180 ||
    !category ||
    !categoryId ||
    !pointRange ||
    pointRange.min === null ||
    pointRange.max === null ||
    pointRange.max < pointRange.min ||
    !Number.isFinite(growthWeight) ||
    growthWeight <= 0 ||
    growthWeight > 100 ||
    (achievement.awardedPoints !== null && awardedPoints === null) ||
    category.length > 120 ||
    (description && description.length > 4000) ||
    !evidenceUrl ||
    !DISPLAY_STATUSES.has(displayStatus) ||
    !createdAt ||
    !updatedAt ||
    (achievement.verifiedAt && !verifiedAt) ||
    (displayStatus === "VERIFIED" && !verifiedAt) ||
    (displayStatus !== "VERIFIED" && verifiedAt)
  ) {
    throw new Error("Own achievement is invalid");
  }
  return {
    id,
    title,
    category,
    categoryId,
    pointRange,
    growthWeight,
    awardedPoints,
    description,
    evidenceUrl,
    displayStatus,
    createdAt,
    updatedAt,
    verifiedAt,
    classSection: normalizeClassSection(achievement.classSection),
    submittedBy: normalizeSubmitter(achievement.submittedBy),
  };
};

export const normalizeAchievementCategoriesResponse = (responseValue) => {
  const data = unwrap(
    responseValue,
    "Achievement categories could not be loaded",
  );
  if (!Array.isArray(data.items) || data.items.length > 200) {
    throw new Error("Achievement categories are invalid");
  }
  return data.items.map((value) => {
    const category = isRecord(value) ? value : {};
    const id = asUuid(category.id);
    const name = htmlToPlainText(category.name);
    const minPoints = asInteger(category.minPoints);
    const maxPoints = asInteger(category.maxPoints, 1);
    const growthWeight = Number(category.growthWeight);
    if (
      !id ||
      !name ||
      minPoints === null ||
      maxPoints === null ||
      maxPoints < minPoints ||
      !Number.isFinite(growthWeight) ||
      growthWeight <= 0 ||
      growthWeight > 100 ||
      category.isActive !== true
    ) {
      throw new Error("Achievement category is invalid");
    }
    return { id, name, minPoints, maxPoints, growthWeight };
  });
};

const normalizePagination = (value) => {
  const pagination = isRecord(value) ? value : {};
  const page = asInteger(pagination.page, 1);
  const limit = asInteger(pagination.limit, 1);
  const total = asInteger(pagination.total);
  const totalPages = asInteger(pagination.totalPages, 1);
  if (
    page === null ||
    limit === null ||
    total === null ||
    totalPages === null ||
    typeof pagination.hasNext !== "boolean" ||
    typeof pagination.hasPrevious !== "boolean"
  ) {
    throw new Error("Achievement pagination is invalid");
  }
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: pagination.hasNext,
    hasPrevious: pagination.hasPrevious,
  };
};

export const normalizeAchievementSubmissionResponse = (responseValue) => {
  const data = unwrap(responseValue, "Achievement could not be submitted");
  if (typeof data.idempotentReplay !== "boolean") {
    throw new Error("Achievement replay state is invalid");
  }
  return {
    achievement: normalizeOwnAchievement(data.achievement),
    idempotentReplay: data.idempotentReplay,
  };
};

export const normalizeOwnAchievementListResponse = (
  responseValue,
  { expectedDisplayStatus = "ALL" } = {},
) => {
  const data = unwrap(responseValue, "Achievements could not be loaded");
  if (!Array.isArray(data.items) || data.items.length > 100) {
    throw new Error("Achievement list is invalid");
  }
  if (!Object.hasOwn(QUERY_STATUS_BY_DISPLAY, expectedDisplayStatus)) {
    throw new Error("Achievement display filter is invalid");
  }
  const items = data.items.map(normalizeOwnAchievement);
  if (
    expectedDisplayStatus !== "ALL" &&
    items.some((item) => item.displayStatus !== expectedDisplayStatus)
  ) {
    throw new Error(
      "Achievement list does not match the requested review state",
    );
  }
  return {
    items,
    pagination: normalizePagination(data.pagination),
  };
};

export const createAchievementIdempotencyKey = (
  cryptoRef = globalThis.crypto,
) => {
  if (typeof cryptoRef?.randomUUID === "function") {
    return cryptoRef.randomUUID();
  }
  if (typeof cryptoRef?.getRandomValues !== "function") {
    throw new Error("Secure achievement retry key generation is unavailable");
  }
  const bytes = cryptoRef.getRandomValues(new Uint8Array(24));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

export const buildAchievementSubmissionTransport = ({
  values,
  idempotencyKey,
}) => {
  if (!IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey || "")) {
    throw new Error("A valid achievement retry key is required");
  }
  return {
    url: API_ENDPOINTS.SCHOOL.ACHIEVEMENTS.INDEX,
    body: buildAchievementSubmissionBody(values),
    headers: { "Idempotency-Key": idempotencyKey },
  };
};

export const buildAchievementListQuery = ({
  page = 1,
  displayStatus = "ALL",
} = {}) => {
  if (!Number.isInteger(page) || page < 1) {
    throw new Error("Achievement page is invalid");
  }
  if (!Object.hasOwn(QUERY_STATUS_BY_DISPLAY, displayStatus)) {
    throw new Error("Achievement display filter is invalid");
  }
  return new URLSearchParams({
    status: QUERY_STATUS_BY_DISPLAY[displayStatus],
    page: String(page),
    limit: "10",
  }).toString();
};
