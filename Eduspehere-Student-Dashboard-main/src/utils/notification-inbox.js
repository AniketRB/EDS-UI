import { htmlToPlainText } from "./safe-content.js";

export const NOTIFICATION_CATEGORIES = Object.freeze([
  "ACADEMIC",
  "SPARK_ECHO",
  "SCHOOL_NOTICE",
  "TEACHER_UPDATE",
  "SYSTEM",
]);

export const NOTIFICATION_READ_STATES = Object.freeze([
  "ALL",
  "READ",
  "UNREAD",
]);

const CATEGORY_SET = new Set(NOTIFICATION_CATEGORIES);
const READ_STATE_SET = new Set(NOTIFICATION_READ_STATES);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
  const normalized = asString(value);
  return normalized && Number.isFinite(Date.parse(normalized))
    ? normalized
    : null;
};

const unwrapSuccess = (responseValue) => {
  if (!isRecord(responseValue) || responseValue.success !== true) {
    throw new Error(
      asString(responseValue?.message) || "Notifications could not be loaded"
    );
  }
  if (!isRecord(responseValue.data)) {
    throw new Error("Notification response data is missing");
  }
  return responseValue.data;
};

const normalizePagination = (value) => {
  const pagination = isRecord(value) ? value : {};
  const page = Number(pagination.page);
  const limit = Number(pagination.limit);
  const total = Number(pagination.total);
  const totalPages = Number(pagination.totalPages);
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    !Number.isInteger(total) ||
    total < 0 ||
    !Number.isInteger(totalPages) ||
    totalPages < 1
  ) {
    throw new Error("Notification pagination data is invalid");
  }
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: pagination.hasNext === true,
    hasPrevious: pagination.hasPrevious === true,
  };
};

const normalizeNotification = (value) => {
  const item = isRecord(value) ? value : {};
  const actor = isRecord(item.actor) ? item.actor : {};
  const recipientId = asUuid(item.recipientId);
  const id = asUuid(item.id);
  const category = asString(item.category);
  const title = htmlToPlainText(item.title);
  const body = htmlToPlainText(item.body);
  const createdAt = asDate(item.createdAt);
  const actorName = htmlToPlainText(actor.fullName);
  const actorKind = asString(actor.kind);
  if (
    !recipientId ||
    !id ||
    !CATEGORY_SET.has(category) ||
    !title ||
    !body ||
    !createdAt ||
    !actorName ||
    !actorKind
  ) {
    throw new Error("A notification item is invalid");
  }
  return {
    recipientId,
    id,
    category,
    title,
    body,
    urgent: item.urgent === true,
    requiresAcknowledgement: item.requiresAcknowledgement === true,
    actor: {
      fullName: actorName,
      kind: actorKind,
      avatarUrl: asString(actor.avatarUrl),
    },
    sourceType: asString(item.sourceType),
    sourceId: asUuid(item.sourceId),
    createdAt,
    archivedAt: asDate(item.archivedAt),
    readAt: asDate(item.readAt),
    acknowledgedAt: asDate(item.acknowledgedAt),
  };
};

export const normalizeNotificationListResponse = (responseValue) => {
  const data = unwrapSuccess(responseValue);
  if (!Array.isArray(data.items)) {
    throw new Error("Notification items are missing");
  }
  return {
    items: data.items.map(normalizeNotification),
    pagination: normalizePagination(data.pagination),
  };
};

export const buildNotificationQuery = ({
  page = 1,
  limit = 20,
  category = "",
  readState = "ALL",
  urgent = false,
} = {}) => {
  const normalizedPage = Number(page);
  const normalizedLimit = Number(limit);
  if (!Number.isInteger(normalizedPage) || normalizedPage < 1) {
    throw new Error("Notification page must be a positive integer");
  }
  if (
    !Number.isInteger(normalizedLimit) ||
    normalizedLimit < 1 ||
    normalizedLimit > 100
  ) {
    throw new Error("Notification limit must be between 1 and 100");
  }
  if (category && !CATEGORY_SET.has(category)) {
    throw new Error("Notification category is invalid");
  }
  if (!READ_STATE_SET.has(readState)) {
    throw new Error("Notification read state is invalid");
  }

  const params = new URLSearchParams({
    page: String(normalizedPage),
    limit: String(normalizedLimit),
    readState,
  });
  if (category) params.set("category", category);
  if (urgent) params.set("urgent", "true");
  return params.toString();
};
