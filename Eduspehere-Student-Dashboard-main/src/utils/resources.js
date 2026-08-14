import { htmlToPlainText } from "./safe-content.js";

export const RESOURCE_TYPES = Object.freeze([
  "NOTE",
  "HOMEWORK",
  "LINK",
  "VIDEO",
  "FILE",
  "REFLECTION",
  "OPINION",
  "OBSERVATION",
  "POLL",
  "SURVEY",
]);
export const RESPONSE_ACTIVITY_TYPES = Object.freeze([
  "HOMEWORK",
  "REFLECTION",
  "OPINION",
  "OBSERVATION",
  "POLL",
  "SURVEY",
]);
export const RESOURCE_STATES = Object.freeze(["ACTIVE", "ARCHIVED"]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TARGET_TYPES = new Set([
  "WHOLE_CLASS",
  "INDIVIDUAL_STUDENTS",
  "ALL_MY_CLASSES",
]);
const SUBMISSION_STATUSES = new Set(["SUBMITTED", "LATE", "REVIEWED"]);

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

const unwrap = (responseValue, fallback) => {
  if (!isRecord(responseValue) || responseValue.success !== true) {
    throw new Error(asString(responseValue?.message) || fallback);
  }
  if (!isRecord(responseValue.data))
    throw new Error("Resource response data is missing");
  return responseValue.data;
};

const normalizeClassSection = (value) => {
  if (value === null || value === undefined) return null;
  const section = isRecord(value) ? value : {};
  const id = asUuid(section.id);
  const displayName = htmlToPlainText(section.displayName);
  if (!id || !displayName) throw new Error("Resource class is invalid");
  return { id, displayName };
};

const normalizeClassSubject = (value) => {
  if (value === null || value === undefined) return null;
  const classSubject = isRecord(value) ? value : {};
  const subject = isRecord(classSubject.subject) ? classSubject.subject : {};
  const id = asUuid(classSubject.id);
  const subjectId = asUuid(subject.id);
  const name = htmlToPlainText(subject.name);
  if (!id || !subjectId || !name)
    throw new Error("Resource subject is invalid");
  return {
    id,
    subject: {
      id: subjectId,
      name,
      code: htmlToPlainText(subject.code) || null,
    },
  };
};

const normalizeSubmission = (value, expectedResourceId = null) => {
  if (value === null || value === undefined) return null;
  const submission = isRecord(value) ? value : {};
  const id = asUuid(submission.id);
  const status = asString(submission.status);
  const resourceId = submission.resourceId
    ? asUuid(submission.resourceId)
    : null;
  const submittedAt = asDate(submission.submittedAt);
  const reviewedAt = asDate(submission.reviewedAt);
  const response = htmlToPlainText(submission.response) || null;
  const pollOptionId = asString(submission.pollOptionId);
  if (
    !id ||
    !SUBMISSION_STATUSES.has(status) ||
    !submittedAt ||
    (expectedResourceId && resourceId !== expectedResourceId) ||
    (status === "REVIEWED" && !reviewedAt)
  ) {
    throw new Error("Learning activity response is invalid");
  }
  const attachmentUrl = submission.attachmentUrl
    ? asWebUrl(submission.attachmentUrl)
    : null;
  if (submission.attachmentUrl && !attachmentUrl) {
    throw new Error("Learning activity response link is unsafe");
  }
  if (!response && !attachmentUrl && !pollOptionId) {
    throw new Error("Learning activity response content is missing");
  }
  return {
    id,
    status,
    response,
    pollOptionId,
    attachmentUrl,
    submittedAt,
    reviewedAt,
    feedback: htmlToPlainText(submission.feedback) || null,
  };
};

const normalizeResource = (value) => {
  const resource = isRecord(value) ? value : {};
  const id = asUuid(resource.id);
  const type = asString(resource.type);
  const targetType = asString(resource.targetType);
  const title = htmlToPlainText(resource.title);
  const createdAt = asDate(resource.createdAt);
  const updatedAt = asDate(resource.updatedAt);
  const creator = isRecord(resource.creator) ? resource.creator : {};
  const creatorName = htmlToPlainText(creator.fullName);
  const deadline = asDate(resource.deadline);
  const acknowledgedAt = asDate(resource.acknowledgedAt);
  const pollOptions = Array.isArray(resource.pollOptions)
    ? resource.pollOptions.map((option) => ({
        id: asString(option?.id),
        label: htmlToPlainText(option?.label),
      }))
    : [];
  if (
    !id ||
    !RESOURCE_TYPES.includes(type) ||
    !TARGET_TYPES.has(targetType) ||
    !title ||
    !createdAt ||
    !updatedAt ||
    !creatorName ||
    typeof resource.archived !== "boolean"
  ) {
    throw new Error("Student resource is invalid");
  }
  const attachmentUrl = resource.attachmentUrl
    ? asWebUrl(resource.attachmentUrl)
    : null;
  const body = htmlToPlainText(resource.body) || null;
  if (resource.attachmentUrl && !attachmentUrl) {
    throw new Error("Resource attachment is unsafe");
  }
  if (!body && !attachmentUrl) {
    throw new Error("Resource content is missing");
  }
  if (resource.acknowledgedAt && !acknowledgedAt) {
    throw new Error("Resource acknowledgement date is invalid");
  }
  const submission = normalizeSubmission(resource.submission);
  const acceptsResponse = RESPONSE_ACTIVITY_TYPES.includes(type);
  if (acceptsResponse && !deadline) {
    throw new Error("Learning activity deadline is missing");
  }
  if (!acceptsResponse && submission) {
    throw new Error(
      "A non-response learning activity cannot contain a submission",
    );
  }
  if (
    (type === "POLL" &&
      (pollOptions.length < 2 ||
        pollOptions.some((option) => !option.id || !option.label) ||
        new Set(pollOptions.map((option) => option.id)).size !==
          pollOptions.length)) ||
    (type !== "POLL" && pollOptions.length > 0) ||
    (submission?.pollOptionId &&
      !pollOptions.some((option) => option.id === submission.pollOptionId))
  ) {
    throw new Error("Poll activity options are invalid");
  }
  return {
    id,
    type,
    targetType,
    title,
    body,
    attachmentUrl,
    deadline,
    archived: resource.archived,
    createdAt,
    updatedAt,
    creatorName,
    classSection: normalizeClassSection(resource.classSection),
    classSubject: normalizeClassSubject(resource.classSubject),
    acknowledgedAt,
    submission,
    pollOptions,
    completionState: acceptsResponse
      ? submission?.status || "PENDING"
      : acknowledgedAt
        ? "ACKNOWLEDGED"
        : "PENDING",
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
    throw new Error("Resource pagination is invalid");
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

export const normalizeStudentResourceListResponse = (responseValue) => {
  const data = unwrap(responseValue, "Learning activities could not be loaded");
  if (data.visibility !== "OWN_ASSIGNED" || !Array.isArray(data.items)) {
    throw new Error("Student resource scope is invalid");
  }
  return {
    items: data.items.map(normalizeResource),
    pagination: normalizePagination(data.pagination),
  };
};

export const normalizeResourceAcknowledgementResponse = (
  responseValue,
  expectedResourceId,
) => {
  const data = unwrap(
    responseValue,
    "Learning activity could not be acknowledged",
  );
  const acknowledgement = isRecord(data.acknowledgement)
    ? data.acknowledgement
    : {};
  if (
    asUuid(acknowledgement.resourceId) !== expectedResourceId ||
    !asUuid(acknowledgement.id) ||
    !asDate(acknowledgement.acknowledgedAt) ||
    typeof data.idempotentReplay !== "boolean"
  ) {
    throw new Error("Resource acknowledgement is invalid");
  }
  return {
    resourceId: expectedResourceId,
    acknowledgedAt: acknowledgement.acknowledgedAt,
    idempotentReplay: data.idempotentReplay,
  };
};

export const normalizeHomeworkSubmissionResponse = (
  responseValue,
  expectedResourceId,
) => {
  const data = unwrap(
    responseValue,
    "Learning activity could not be submitted",
  );
  const submission = normalizeSubmission(data.submission, expectedResourceId);
  if (!submission || typeof data.idempotentReplay !== "boolean") {
    throw new Error("Learning activity submission response is invalid");
  }
  return { submission, idempotentReplay: data.idempotentReplay };
};

export const buildResourceListQuery = ({
  page = 1,
  type = "ALL",
  state = "ACTIVE",
}) => {
  if (!Number.isInteger(page) || page < 1)
    throw new Error("Resource page is invalid");
  if (type !== "ALL" && !RESOURCE_TYPES.includes(type)) {
    throw new Error("Resource type is invalid");
  }
  if (!RESOURCE_STATES.includes(state))
    throw new Error("Resource state is invalid");
  const query = new URLSearchParams({ page: String(page), limit: "20", state });
  if (type !== "ALL") query.set("type", type);
  return query.toString();
};
