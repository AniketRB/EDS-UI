import { API_ENDPOINTS } from "./api.constants.js";
import { htmlToPlainText } from "./safe-content.js";

export const PUBLIC_WALL_CONTENT_TYPES = Object.freeze([
  "SPARK_PICK",
  "ECHO_HIGHLIGHT",
  "ASK_A_RESPONSE",
  "ADMIN_POST",
  "TEACHER_POST",
  "PHOTO_GALLERY",
  "ACHIEVEMENT",
]);

export const PUBLIC_WALL_CONTENT_LABELS = Object.freeze({
  ALL: "All posts",
  SPARK_PICK: "Spark picks",
  ECHO_HIGHLIGHT: "Echo highlights",
  ASK_A_RESPONSE: "Ask-a responses",
  ADMIN_POST: "School notices",
  TEACHER_POST: "Teacher posts",
  PHOTO_GALLERY: "Photo galleries",
  ACHIEVEMENT: "Achievements",
});

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SCHOOL_SLUG_PATTERN = /^[a-z0-9-]+$/;
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const AUTHOR_KINDS = new Set(["PRINCIPAL", "SCHOOL_ADMIN", "TEACHER"]);
const TOP_LEVEL_KEYS = new Set(["school", "items", "pagination"]);
const SCHOOL_KEYS = new Set([
  "name",
  "slug",
  "logoUrl",
  "primaryColor",
  "secondaryColor",
]);
const POST_KEYS = new Set([
  "id",
  "contentType",
  "title",
  "body",
  "media",
  "publishedAt",
  "pinExpiry",
  "author",
  "students",
]);
const MEDIA_KEYS = new Set(["url", "alt"]);
const AUTHOR_KEYS = new Set(["fullName", "kind"]);
const STUDENT_KEYS = new Set(["fullName", "avatarUrl"]);
const PAGINATION_KEYS = new Set([
  "page",
  "limit",
  "total",
  "totalPages",
  "hasNext",
  "hasPrevious",
]);
const FORBIDDEN_KEY_PATTERN =
  /^(schoolId|studentId|userId|authorUserId|admissionNo|status|public|consent|consentFlag|review|reviews|reviewNote|source|sourceId|sourceType|requestHash|idempotencyKey|reaction|reactions|like|likes|comment|comments|reply|replies|write|edit|delete|moderate|moderation)$/i;

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const asString = (value) => {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized || null;
};

const asPlainText = (value, maximum) => {
  const normalized = htmlToPlainText(value);
  return normalized && normalized.length <= maximum ? normalized : null;
};

const asUuid = (value) => {
  const normalized = asString(value);
  return normalized && UUID_PATTERN.test(normalized) ? normalized : null;
};

const asDate = (value) => {
  if (value === null || value === undefined) return null;
  const normalized = asString(value);
  return normalized && Number.isFinite(Date.parse(normalized)) ? normalized : null;
};

const asInteger = (value, minimum = 0) => {
  if (value === null || value === undefined || value === "") return null;
  const normalized = Number(value);
  return Number.isInteger(normalized) && normalized >= minimum ? normalized : null;
};

const asWebUrl = (value) => {
  const normalized = asString(value);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password
      ? normalized
      : null;
  } catch {
    return null;
  }
};

const asHttpsUrl = (value) => {
  const normalized = asWebUrl(value);
  return normalized?.toLowerCase().startsWith("https://") ? normalized : null;
};

const asColor = (value) => {
  if (value === null || value === "") return null;
  const normalized = asString(value);
  return normalized && COLOR_PATTERN.test(normalized) ? normalized.toUpperCase() : null;
};

const assertAllowedKeys = (value, allowed, label) => {
  if (Object.keys(value).some((key) => !allowed.has(key))) {
    throw new Error(`${label} contains an unexpected field`);
  }
};

const assertNoPrivateOrInteractiveFields = (value, depth = 0) => {
  if (value === null || value === undefined) return;
  if (depth > 7) throw new Error("Public Wall response is too deeply nested");
  if (Array.isArray(value)) {
    value.forEach((item) => assertNoPrivateOrInteractiveFields(item, depth + 1));
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) {
      throw new Error("Public Wall response contains a private or interactive field");
    }
    assertNoPrivateOrInteractiveFields(nested, depth + 1);
  }
};

const unwrap = (responseValue) => {
  if (!isRecord(responseValue) || responseValue.success !== true) {
    throw new Error(asString(responseValue?.message) || "School Wall is unavailable");
  }
  if (!isRecord(responseValue.data)) throw new Error("School Wall is unavailable");
  assertNoPrivateOrInteractiveFields(responseValue.data);
  assertAllowedKeys(responseValue.data, TOP_LEVEL_KEYS, "Public Wall response");
  return responseValue.data;
};

export const isValidPublicWallSchoolSlug = (value) => {
  const slug = asString(value);
  return Boolean(slug && slug.length <= 80 && SCHOOL_SLUG_PATTERN.test(slug));
};

const normalizeSchool = (value, expectedSchoolSlug) => {
  const school = isRecord(value) ? value : {};
  assertAllowedKeys(school, SCHOOL_KEYS, "Public Wall school");
  const name = asPlainText(school.name, 160);
  const slug = asString(school.slug);
  const logoUrl = school.logoUrl === null ? null : asWebUrl(school.logoUrl);
  const primaryColor = asColor(school.primaryColor);
  const secondaryColor = asColor(school.secondaryColor);
  if (
    !name ||
    !isValidPublicWallSchoolSlug(slug) ||
    slug !== expectedSchoolSlug ||
    (school.logoUrl !== null && !logoUrl) ||
    (![null, ""].includes(school.primaryColor) && !primaryColor) ||
    (![null, ""].includes(school.secondaryColor) && !secondaryColor)
  ) {
    throw new Error("Public Wall school does not match this route");
  }
  return { name, slug, logoUrl, primaryColor, secondaryColor };
};

const normalizeMedia = (value) => {
  const media = isRecord(value) ? value : {};
  assertAllowedKeys(media, MEDIA_KEYS, "Public Wall media");
  const url = asHttpsUrl(media.url);
  const alt = asPlainText(media.alt, 300);
  if (!url || !alt) throw new Error("Public Wall media is invalid");
  return { url, alt };
};

const normalizeAuthor = (value) => {
  if (value === null) return null;
  const author = isRecord(value) ? value : {};
  assertAllowedKeys(author, AUTHOR_KEYS, "Public Wall author");
  const fullName = asPlainText(author.fullName, 160);
  const kind = asString(author.kind);
  if (!fullName || !AUTHOR_KINDS.has(kind)) {
    throw new Error("Public Wall author is invalid");
  }
  return { fullName, kind };
};

const normalizeStudent = (value) => {
  const student = isRecord(value) ? value : {};
  assertAllowedKeys(student, STUDENT_KEYS, "Public Wall featured student");
  const fullName = asPlainText(student.fullName, 160);
  const avatarUrl = student.avatarUrl === null ? null : asWebUrl(student.avatarUrl);
  if (!fullName || (student.avatarUrl !== null && !avatarUrl)) {
    throw new Error("Public Wall featured student is invalid");
  }
  return { fullName, avatarUrl };
};

const normalizePost = (value, expectedContentType) => {
  const post = isRecord(value) ? value : {};
  assertAllowedKeys(post, POST_KEYS, "Public Wall post");
  const id = asUuid(post.id);
  const contentType = asString(post.contentType);
  const title = asPlainText(post.title, 180);
  const body = post.body === null ? null : asPlainText(post.body, 5000);
  const publishedAt = asDate(post.publishedAt);
  const pinExpiry = post.pinExpiry === null ? null : asDate(post.pinExpiry);
  if (
    !id ||
    !PUBLIC_WALL_CONTENT_TYPES.includes(contentType) ||
    (expectedContentType !== "ALL" && contentType !== expectedContentType) ||
    !title ||
    (post.body !== null && !body) ||
    !publishedAt ||
    (post.pinExpiry !== null && !pinExpiry) ||
    !Array.isArray(post.media) ||
    post.media.length > 4 ||
    !Array.isArray(post.students) ||
    post.students.length > 20
  ) {
    throw new Error("Public Wall post is invalid");
  }
  const media = post.media.map(normalizeMedia);
  if (contentType === "PHOTO_GALLERY" && media.length === 0) {
    throw new Error("Public Wall photo gallery is empty");
  }
  return {
    id,
    contentType,
    title,
    body,
    media,
    publishedAt,
    pinExpiry,
    author: normalizeAuthor(post.author),
    students: post.students.map(normalizeStudent),
  };
};

const normalizePagination = (value, { page, limit, itemCount }) => {
  const pagination = isRecord(value) ? value : {};
  assertAllowedKeys(pagination, PAGINATION_KEYS, "Public Wall pagination");
  const normalized = {
    page: asInteger(pagination.page, 1),
    limit: asInteger(pagination.limit, 1),
    total: asInteger(pagination.total),
    totalPages: asInteger(pagination.totalPages, 1),
    hasNext: pagination.hasNext,
    hasPrevious: pagination.hasPrevious,
  };
  const expectedTotalPages =
    normalized.total === null || normalized.limit === null
      ? null
      : Math.max(1, Math.ceil(normalized.total / normalized.limit));
  const expectedHasNext =
    normalized.total === null
      ? null
      : (page - 1) * limit + itemCount < normalized.total;
  const expectedItemCount =
    normalized.total === null
      ? null
      : Math.min(limit, Math.max(0, normalized.total - (page - 1) * limit));
  if (
    normalized.page !== page ||
    normalized.limit !== limit ||
    normalized.total === null ||
    normalized.totalPages !== expectedTotalPages ||
    itemCount > limit ||
    itemCount !== expectedItemCount ||
    typeof normalized.hasNext !== "boolean" ||
    normalized.hasNext !== expectedHasNext ||
    typeof normalized.hasPrevious !== "boolean" ||
    normalized.hasPrevious !== (page > 1)
  ) {
    throw new Error("Public Wall pagination is invalid");
  }
  return normalized;
};

export const normalizePublicWallResponse = (
  responseValue,
  { schoolSlug, page = 1, limit = 12, contentType = "ALL" },
) => {
  if (
    !isValidPublicWallSchoolSlug(schoolSlug) ||
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Object.hasOwn(PUBLIC_WALL_CONTENT_LABELS, contentType)
  ) {
    throw new Error("Public Wall request context is invalid");
  }
  const data = unwrap(responseValue);
  if (!Array.isArray(data.items)) throw new Error("Public Wall posts are missing");
  const items = data.items.map((post) => normalizePost(post, contentType));
  if (new Set(items.map((post) => post.id)).size !== items.length) {
    throw new Error("Public Wall posts contain duplicate identifiers");
  }
  return {
    school: normalizeSchool(data.school, schoolSlug),
    items,
    pagination: normalizePagination(data.pagination, {
      page,
      limit,
      itemCount: items.length,
    }),
  };
};

export const buildPublicWallTransport = ({
  schoolSlug,
  page = 1,
  limit = 12,
  contentType = "ALL",
}) => {
  if (
    !isValidPublicWallSchoolSlug(schoolSlug) ||
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Object.hasOwn(PUBLIC_WALL_CONTENT_LABELS, contentType)
  ) {
    throw new Error("Public Wall query is invalid");
  }
  return {
    url: API_ENDPOINTS.PUBLIC.WALL(schoolSlug),
    params: {
      page,
      limit,
      ...(contentType === "ALL" ? {} : { contentType }),
    },
  };
};
