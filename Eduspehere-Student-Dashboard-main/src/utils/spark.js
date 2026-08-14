import { buildSparkResponseBody } from "../schemas/spark.schemas.js";
import { API_ENDPOINTS } from "./api.constants.js";
import { htmlToPlainText } from "./safe-content.js";

export const SPARK_AVAILABILITY = Object.freeze(["UPCOMING", "LIVE", "CLOSED"]);
export const SPARK_DISPLAY_STATUSES = Object.freeze(["SUBMITTED", "FEATURED"]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FORBIDDEN_KEYS =
  /^(status|student|studentId|admissionNo|creator|createdByUserId|schoolId|requestHash|selectedForWall|nominator|nominatedAt|moderator|moderatedAt|correct|correctness|isCorrect|score|scores|points|rank|ranking|leaderboard|peer|peers|peerResponses|_count)$/i;
const TODAY_KEYS = new Set([
  "prompt",
  "ownResponse",
  "classResponseRate",
  "streak",
  "participationCalendar",
  "classSection",
]);
const PROMPT_KEYS = new Set([
  "id",
  "promptText",
  "promptDate",
  "launchAt",
  "deadlineAt",
  "availability",
  "classSection",
  "type",
  "imageUrl",
  "options",
]);
const OWN_RESPONSE_KEYS = new Set([
  "id",
  "text",
  "autoTag",
  "displayStatus",
  "submittedAt",
  "selectedOptionId",
]);
const CLASS_SECTION_KEYS = new Set(["id", "displayName"]);
const RATE_KEYS = new Set(["responded", "total", "percentage"]);
const STREAK_KEYS = new Set([
  "currentStreak",
  "bestStreak",
  "lastParticipationDate",
  "goldBadgeEarned",
]);
const CALENDAR_KEYS = new Set(["from", "to", "dates"]);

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

const asCalendarDate = (value) => {
  const normalized = asString(value);
  if (!normalized || !/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;
  const date = new Date(`${normalized}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === normalized
    ? normalized
    : null;
};

const asHttpsUrl = (value) => {
  if (value === null || value === undefined) return null;
  const normalized = asString(value);
  try {
    const url = new URL(normalized);
    return url.protocol === "https:" ? normalized : null;
  } catch {
    return null;
  }
};

const asInteger = (value, minimum = 0) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= minimum ? number : null;
};

const assertAllowedKeys = (value, keys, label) => {
  if (Object.keys(value).some((key) => !keys.has(key))) {
    throw new Error(`${label} contains an unexpected field`);
  }
};

const assertNoForbiddenFields = (value, depth = 0) => {
  if (value === null || value === undefined) return;
  if (depth > 7) throw new Error("Spark response is too deeply nested");
  if (Array.isArray(value)) {
    value.forEach((item) => assertNoForbiddenFields(item, depth + 1));
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.test(key)) {
      throw new Error("Spark response contains a forbidden comparison field");
    }
    assertNoForbiddenFields(nested, depth + 1);
  }
};

const unwrap = (responseValue, fallback) => {
  if (!isRecord(responseValue) || responseValue.success !== true) {
    throw new Error(asString(responseValue?.message) || fallback);
  }
  if (!isRecord(responseValue.data)) throw new Error(fallback);
  assertNoForbiddenFields(responseValue.data);
  return responseValue.data;
};

const normalizeClassSection = (value, { optional = false } = {}) => {
  if (value === null || value === undefined) {
    if (optional) return null;
    throw new Error("Spark class is missing");
  }
  const classSection = isRecord(value) ? value : {};
  assertAllowedKeys(classSection, CLASS_SECTION_KEYS, "Spark class");
  const id = asUuid(classSection.id);
  const displayName = htmlToPlainText(classSection.displayName);
  if (!id || !displayName) throw new Error("Spark class is invalid");
  return { displayName };
};

const normalizePrompt = (value) => {
  if (value === null || value === undefined) return null;
  const prompt = isRecord(value) ? value : {};
  assertAllowedKeys(prompt, PROMPT_KEYS, "Spark prompt");
  const id = asUuid(prompt.id);
  const promptText = htmlToPlainText(prompt.promptText);
  const promptDate = asDate(prompt.promptDate);
  const launchAt = asDate(prompt.launchAt);
  const deadlineAt = asDate(prompt.deadlineAt);
  const availability = asString(prompt.availability);
  const type = asString(prompt.type) || "TEXT";
  const imageUrl = asHttpsUrl(prompt.imageUrl);
  const options = Array.isArray(prompt.options)
    ? prompt.options.map((option) => {
        const item = isRecord(option) ? option : {};
        const id = asString(item.id);
        const text = htmlToPlainText(item.text) || null;
        const optionImageUrl = asHttpsUrl(item.imageUrl);
        if (
          !id ||
          !/^[A-Za-z0-9_-]{1,64}$/.test(id) ||
          (!text && !optionImageUrl)
        ) {
          throw new Error("Spark option is invalid");
        }
        return { id, text, imageUrl: optionImageUrl };
      })
    : [];
  const optionIds = options.map(({ id: optionId }) => optionId);
  if (
    !id ||
    !promptText ||
    promptText.length > 1000 ||
    !promptDate ||
    !launchAt ||
    !deadlineAt ||
    new Date(launchAt) >= new Date(deadlineAt) ||
    !SPARK_AVAILABILITY.includes(availability) ||
    !["TEXT", "MCQ", "IMAGE"].includes(type) ||
    (prompt.imageUrl && !imageUrl) ||
    options.length > 8 ||
    new Set(optionIds).size !== optionIds.length ||
    (type === "TEXT" && (imageUrl || options.length)) ||
    (type === "MCQ" && options.length < 2) ||
    (type === "IMAGE" && (!imageUrl || options.length === 1))
  ) {
    throw new Error("Spark prompt is invalid");
  }
  return {
    id,
    promptText,
    promptDate,
    launchAt,
    deadlineAt,
    availability,
    type,
    imageUrl,
    options,
    classSection: normalizeClassSection(prompt.classSection, {
      optional: true,
    }),
  };
};

const normalizeOwnResponse = (value) => {
  if (value === null || value === undefined) return null;
  const response = isRecord(value) ? value : {};
  assertAllowedKeys(response, OWN_RESPONSE_KEYS, "Own Spark response");
  const id = asUuid(response.id);
  const text = htmlToPlainText(response.text);
  const autoTag = htmlToPlainText(response.autoTag) || null;
  const displayStatus = asString(response.displayStatus);
  const submittedAt = asDate(response.submittedAt);
  const selectedOptionId = response.selectedOptionId
    ? asString(response.selectedOptionId)
    : null;
  if (
    !id ||
    !text ||
    text.length > 2000 ||
    (autoTag && autoTag.length > 80) ||
    !SPARK_DISPLAY_STATUSES.includes(displayStatus) ||
    !submittedAt
  ) {
    throw new Error("Own Spark response is invalid");
  }
  return {
    id,
    text,
    autoTag,
    displayStatus,
    submittedAt,
    selectedOptionId,
  };
};

const normalizeClassResponseRate = (value) => {
  const rate = isRecord(value) ? value : {};
  assertAllowedKeys(rate, RATE_KEYS, "Spark class response rate");
  const responded = asInteger(rate.responded);
  const total = asInteger(rate.total);
  const percentage = asInteger(rate.percentage);
  const expectedPercentage =
    total === 0 ? 0 : Math.round((responded / total) * 100);
  if (
    responded === null ||
    total === null ||
    percentage === null ||
    responded > total ||
    percentage > 100 ||
    percentage !== expectedPercentage
  ) {
    throw new Error("Spark class response rate is invalid");
  }
  return { responded, total, percentage };
};

const normalizeStreak = (value) => {
  const streak = isRecord(value) ? value : {};
  assertAllowedKeys(streak, STREAK_KEYS, "Spark streak");
  const currentStreak = asInteger(streak.currentStreak);
  const bestStreak = asInteger(streak.bestStreak);
  const lastParticipationDate = asDate(streak.lastParticipationDate);
  if (
    currentStreak === null ||
    bestStreak === null ||
    bestStreak < currentStreak ||
    (streak.lastParticipationDate && !lastParticipationDate) ||
    typeof streak.goldBadgeEarned !== "boolean"
  ) {
    throw new Error("Spark streak is invalid");
  }
  return {
    currentStreak,
    bestStreak,
    lastParticipationDate,
    goldBadgeEarned: streak.goldBadgeEarned,
  };
};

const normalizeParticipationCalendar = (value) => {
  const calendar = isRecord(value) ? value : {};
  assertAllowedKeys(calendar, CALENDAR_KEYS, "Spark participation calendar");
  const from = asCalendarDate(calendar.from);
  const to = asCalendarDate(calendar.to);
  const dates = Array.isArray(calendar.dates)
    ? calendar.dates.map(asCalendarDate)
    : null;
  const rangeDays =
    from && to
      ? Math.round(
          (new Date(`${to}T00:00:00.000Z`) -
            new Date(`${from}T00:00:00.000Z`)) /
            (24 * 60 * 60 * 1000),
        ) + 1
      : 0;
  if (
    !from ||
    !to ||
    from > to ||
    rangeDays < 1 ||
    rangeDays > 365 ||
    !dates ||
    dates.some((date) => !date || date < from || date > to) ||
    new Set(dates).size !== dates.length ||
    dates.some((date, index) => index > 0 && dates[index - 1] >= date)
  ) {
    throw new Error("Spark participation calendar is invalid");
  }
  return { from, to, dates };
};

export const normalizeSparkTodayResponse = (responseValue) => {
  const data = unwrap(responseValue, "Today's Spark could not be loaded");
  assertAllowedKeys(data, TODAY_KEYS, "Spark today response");
  const prompt = normalizePrompt(data.prompt);
  const ownResponse = normalizeOwnResponse(data.ownResponse);
  if (!prompt && ownResponse) {
    throw new Error("Spark response cannot exist without a prompt");
  }
  return {
    prompt,
    ownResponse,
    classResponseRate: normalizeClassResponseRate(data.classResponseRate),
    streak: normalizeStreak(data.streak),
    participationCalendar: normalizeParticipationCalendar(
      data.participationCalendar,
    ),
    classSection: normalizeClassSection(data.classSection),
  };
};

export const normalizeSparkSubmissionResponse = (
  responseValue,
  expectedResponse,
) => {
  const data = unwrap(responseValue, "Spark response could not be submitted");
  assertAllowedKeys(
    data,
    new Set(["response", "streak", "goldBadgeEarnedNow", "idempotentReplay"]),
    "Spark submission response",
  );
  const response = normalizeOwnResponse(data.response);
  const normalizedExpectedText = expectedResponse.text
    ? htmlToPlainText(expectedResponse.text)
    : null;
  if (
    !response ||
    (normalizedExpectedText && response.text !== normalizedExpectedText) ||
    (expectedResponse.selectedOptionId &&
      response.selectedOptionId !== expectedResponse.selectedOptionId) ||
    typeof data.goldBadgeEarnedNow !== "boolean" ||
    typeof data.idempotentReplay !== "boolean"
  ) {
    throw new Error("Spark submission response is invalid");
  }
  return {
    response,
    streak: normalizeStreak(data.streak),
    goldBadgeEarnedNow: data.goldBadgeEarnedNow,
    idempotentReplay: data.idempotentReplay,
  };
};

export const buildSparkSubmissionTransport = ({ promptId, values }) => {
  if (!asUuid(promptId)) throw new Error("Spark prompt ID is invalid");
  return {
    url: API_ENDPOINTS.SCHOOL.SPARK.RESPONSES(promptId),
    body: buildSparkResponseBody(values),
  };
};

export const isSparkSubmissionOpen = (prompt, now = new Date()) =>
  Boolean(
    prompt &&
    prompt.availability === "LIVE" &&
    now >= new Date(prompt.launchAt) &&
    now < new Date(prompt.deadlineAt),
  );
