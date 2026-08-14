import { buildEchoSubmissionBody } from "../schemas/echo.schemas.js";
import { API_ENDPOINTS } from "./api.constants.js";
import { htmlToPlainText } from "./safe-content.js";

export const ECHO_DISPLAY_STATUSES = Object.freeze([
  "UNDER_REVIEW",
  "NOT_FEATURED",
  "ACKNOWLEDGED",
  "PUBLISHED",
]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._~-]{1,160}$/;
const FEED_STATUSES = new Set(["APPROVED", "FEATURED"]);
const ECHO_CATEGORIES = new Set([
  "SUGGESTION",
  "REFLECTION",
  "ON_MY_MIND",
  "SHOUTOUT",
  // Retained so historical Echo records remain readable after the category migration.
  "FREE_THOUGHT",
]);
const FORBIDDEN_KEYS =
  /^(archiveReason|moderationReason|reason|moderatedByUserId|idempotencyKey|requestHash|schoolId|studentId|admissionNo|rejectionReason|rejectedAt)$/i;

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const asString = (value) => {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized || null;
};

export const getEchoSubmissionErrorMessage = (error) => {
  const message = error?.message || error?.errors?.[0]?.message || "";
  const minimumGrade = message.match(/Grade (-?\d+) onward/i)?.[1];
  if (minimumGrade !== undefined) {
    return `Echo submissions begin in Grade ${minimumGrade}. You can continue viewing your school’s Echoes below.`;
  }
  if (/current active class enrollment/i.test(message)) {
    return "A current active class enrollment is required before submitting an Echo.";
  }
  if (/not enabled/i.test(message)) {
    return "Echo is not currently available for this school.";
  }
  const dailyLimit = message.match(/daily Echo limit of (\d+)/i)?.[1];
  if (dailyLimit) {
    return `You have used today’s ${dailyLimit} Echo submissions. You can submit again tomorrow.`;
  }
  return "Your Echo could not be submitted. Your draft is still here; try again.";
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

const asWebUrl = (value) => {
  const normalized = asString(value);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    return ["http:", "https:"].includes(url.protocol) ? normalized : null;
  } catch {
    return null;
  }
};

const assertNoPrivateModerationFields = (value, depth = 0) => {
  if (value === null || value === undefined) return;
  if (depth > 8) throw new Error("Echo response is too deeply nested");
  if (Array.isArray(value)) {
    value.forEach((item) => assertNoPrivateModerationFields(item, depth + 1));
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.test(key)) {
      throw new Error("Echo response contains private moderation data");
    }
    assertNoPrivateModerationFields(nested, depth + 1);
  }
};

const unwrap = (responseValue, fallback) => {
  if (!isRecord(responseValue) || responseValue.success !== true) {
    throw new Error(asString(responseValue?.message) || fallback);
  }
  if (!isRecord(responseValue.data)) throw new Error(fallback);
  assertNoPrivateModerationFields(responseValue.data);
  return responseValue.data;
};

const normalizeClassSection = (value) => {
  const classSection = isRecord(value) ? value : {};
  const id = asUuid(classSection.id);
  const displayName = htmlToPlainText(classSection.displayName);
  if (!id || !displayName) throw new Error("Echo class is invalid");
  return { displayName };
};

const normalizeRemark = (value) => {
  if (value === null || value === undefined) return null;
  const remark = isRecord(value) ? value : {};
  const text = htmlToPlainText(remark.text);
  const createdAt = asDate(remark.createdAt);
  const teacher = isRecord(remark.teacher) ? remark.teacher : {};
  const teacherId = asUuid(teacher.id);
  const teacherName = htmlToPlainText(teacher.fullName);
  if (!text || text.length > 200 || !createdAt || !teacherId || !teacherName) {
    throw new Error("Echo teacher remark is invalid");
  }
  return { text, createdAt, teacherName };
};

const normalizeConductBonus = (value) => {
  const bonus = asInteger(value);
  if (bonus === null || bonus > 300) throw new Error("Echo points are invalid");
  return bonus;
};

const normalizeOwnEcho = (value) => {
  const echo = isRecord(value) ? value : {};
  if (Object.hasOwn(echo, "status") || Object.hasOwn(echo, "student")) {
    throw new Error("Own Echo response exposes a non-neutral field");
  }
  const id = asUuid(echo.id);
  const text = htmlToPlainText(echo.text);
  const category = asString(echo.category) || "REFLECTION";
  const displayStatus = asString(echo.displayStatus);
  const createdAt = asDate(echo.createdAt);
  const moderatedAt = asDate(echo.moderatedAt);
  const conductBonus = normalizeConductBonus(echo.conductBonus);
  const remark = normalizeRemark(echo.remark);
  if (
    !id ||
    !text ||
    !ECHO_CATEGORIES.has(category) ||
    text.length > 3000 ||
    !ECHO_DISPLAY_STATUSES.includes(displayStatus) ||
    !createdAt ||
    (echo.moderatedAt && !moderatedAt) ||
    (displayStatus !== "UNDER_REVIEW" && !moderatedAt)
  ) {
    throw new Error("Own Echo is invalid");
  }
  return {
    id,
    text,
    category,
    displayStatus,
    conductBonus,
    createdAt,
    moderatedAt,
    classSection: normalizeClassSection(echo.classSection),
    remark,
  };
};

const normalizeFeedEcho = (value) => {
  const echo = isRecord(value) ? value : {};
  const id = asUuid(echo.id);
  const text = htmlToPlainText(echo.text);
  const category = asString(echo.category) || "REFLECTION";
  const status = asString(echo.status);
  const createdAt = asDate(echo.createdAt);
  const moderatedAt = asDate(echo.moderatedAt);
  const conductBonus = normalizeConductBonus(echo.conductBonus);
  const remark = normalizeRemark(echo.remark);
  const student = isRecord(echo.student) ? echo.student : {};
  const user = isRecord(student.user) ? student.user : {};
  const studentProfileId = asUuid(student.id);
  const userId = asUuid(user.id);
  const studentName = htmlToPlainText(user.fullName);
  const avatarUrl = user.avatarUrl ? asWebUrl(user.avatarUrl) : null;
  if (
    !id ||
    !text ||
    !ECHO_CATEGORIES.has(category) ||
    text.length > 3000 ||
    !FEED_STATUSES.has(status) ||
    !createdAt ||
    !moderatedAt ||
    !studentProfileId ||
    !userId ||
    !studentName ||
    (user.avatarUrl && !avatarUrl)
  ) {
    throw new Error("School Echo feed item is invalid");
  }
  return {
    id,
    text,
    category,
    displayStatus: "PUBLISHED",
    conductBonus,
    createdAt,
    moderatedAt,
    studentName,
    avatarUrl,
    classSection: normalizeClassSection(echo.classSection),
    remark,
  };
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
    throw new Error("Echo pagination is invalid");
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

export const normalizeEchoSubmissionResponse = (responseValue) => {
  const data = unwrap(responseValue, "Echo could not be submitted");
  if (typeof data.idempotentReplay !== "boolean") {
    throw new Error("Echo submission replay state is invalid");
  }
  return {
    echo: normalizeOwnEcho(data.echo),
    idempotentReplay: data.idempotentReplay,
  };
};

export const normalizeOwnEchoListResponse = (responseValue) => {
  const data = unwrap(responseValue, "Your Echoes could not be loaded");
  if (!Array.isArray(data.items) || data.items.length > 100) {
    throw new Error("Own Echo list is invalid");
  }
  return {
    items: data.items.map(normalizeOwnEcho),
    pagination: normalizePagination(data.pagination),
  };
};

export const normalizeEchoFeedResponse = (responseValue) => {
  const data = unwrap(responseValue, "School Echoes could not be loaded");
  if (!Array.isArray(data.items) || data.items.length > 100) {
    throw new Error("School Echo feed is invalid");
  }
  return {
    items: data.items.map(normalizeFeedEcho),
    pagination: normalizePagination(data.pagination),
  };
};

export const createEchoIdempotencyKey = (cryptoRef = globalThis.crypto) => {
  if (typeof cryptoRef?.randomUUID === "function") {
    return cryptoRef.randomUUID();
  }
  if (typeof cryptoRef?.getRandomValues !== "function") {
    throw new Error("Secure retry key generation is unavailable");
  }
  const bytes = cryptoRef.getRandomValues(new Uint8Array(24));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

export const buildEchoSubmissionTransport = ({ values, idempotencyKey }) => {
  if (!IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey || "")) {
    throw new Error("A valid Echo retry key is required");
  }
  return {
    url: API_ENDPOINTS.SCHOOL.ECHO.INDEX,
    body: buildEchoSubmissionBody(values),
    headers: { "Idempotency-Key": idempotencyKey },
  };
};

export const buildEchoListQuery = (page = 1) => {
  if (!Number.isInteger(page) || page < 1)
    throw new Error("Echo page is invalid");
  return new URLSearchParams({ page: String(page), limit: "10" }).toString();
};

const echoViewCopy = Object.freeze({
  mine: Object.freeze({
    title: "My Echoes",
    subtitle: "Your submitted reflections and their current review status.",
    loading: "Loading your Echoes...",
    error: "Your Echo history could not be loaded.",
    emptyTitle: "No Echoes yet",
    emptyDescription:
      "Your named reflections will appear here after you submit them.",
  }),
  class: Object.freeze({
    title: "Class Echoes",
    subtitle:
      "Reflections approved by your Class Teacher for your current class.",
    loading: "Loading class Echoes...",
    error: "Your class Echo feed could not be loaded.",
    emptyTitle: "No class Echoes yet",
    emptyDescription:
      "Reflections will appear here after your Class Teacher approves them for your current class.",
  }),
  school: Object.freeze({
    title: "School Echoes",
    subtitle:
      "Reflections approved by the Principal for members of your school.",
    loading: "Loading school Echoes...",
    error: "Your school Echo feed could not be loaded.",
    emptyTitle: "No school Echoes yet",
    emptyDescription:
      "Reflections will appear here after the Principal publishes them to the school.",
  }),
});

export const getEchoViewCopy = (view) => {
  const copy = echoViewCopy[view];
  if (!copy) throw new Error("Echo view is invalid");
  return copy;
};
