import { API_ENDPOINTS } from "./api.constants.js";
import { htmlToPlainText } from "./safe-content.js";

const DROP_TOKEN_PREFIX = "edusphere.drop.device-token.";
const DROP_STATUS = new Set([
  "REVIEWING",
  "ADDRESSED",
  "ESCALATED",
  "ARCHIVED",
]);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN_PATTERN = /^[A-Za-z0-9._~-]{24,160}$/;
const memoryTokens = new Map();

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
      asString(responseValue?.message) || "The Drop response was not successful"
    );
  }
  if (!isRecord(responseValue.data)) {
    throw new Error("The Drop response data is missing");
  }
  return responseValue.data;
};

const normalizeCategory = (value) => {
  if (!isRecord(value)) return null;
  const slug = asString(value.slug);
  const label = htmlToPlainText(value.label);
  return slug && label ? { slug, label } : null;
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
    throw new Error("The Drop pagination data is invalid");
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

export const normalizeDropCategoriesResponse = (
  responseValue,
  expectedSchoolSlug
) => {
  const data = unwrapSuccess(responseValue);
  const school = isRecord(data.school) ? data.school : {};
  const schoolSlug = asString(school.slug);
  const schoolName = htmlToPlainText(school.name);
  if (!schoolSlug || schoolSlug !== expectedSchoolSlug || !schoolName) {
    throw new Error("The Drop school context does not match this route");
  }
  if (!Array.isArray(data.categories)) {
    throw new Error("The Drop categories are missing");
  }

  return {
    school: { name: schoolName, slug: schoolSlug },
    categories: data.categories.map(normalizeCategory).filter(Boolean),
  };
};

export const normalizeDropSubmissionResponse = (
  responseValue,
  expectedSchoolSlug
) => {
  const data = unwrapSuccess(responseValue);
  const id = asUuid(data.id);
  const category = normalizeCategory(data.category);
  const createdAt = asDate(data.createdAt);
  if (!id || data.status !== "REVIEWING" || !category || !createdAt) {
    throw new Error("The anonymous submission receipt is invalid");
  }

  return {
    id,
    status: "REVIEWING",
    createdAt,
    category,
    receiptPath: `/drop/${encodeURIComponent(expectedSchoolSlug)}/receipts/${id}`,
  };
};

export const normalizeDropReceipt = (value) => {
  const receipt = isRecord(value) ? value : {};
  const id = asUuid(receipt.id);
  const status = asString(receipt.status);
  const category = normalizeCategory(receipt.category);
  const createdAt = asDate(receipt.createdAt);
  if (!id || !DROP_STATUS.has(status) || !category || !createdAt) {
    throw new Error("The Drop receipt is invalid");
  }

  return {
    id,
    status,
    category,
    createdAt,
    addressedAt: asDate(receipt.addressedAt),
    addressedPublicNote: htmlToPlainText(receipt.addressedPublicNote) || null,
  };
};

export const normalizeDropReceiptResponse = (responseValue) =>
  normalizeDropReceipt(unwrapSuccess(responseValue));

export const normalizeDropReceiptListResponse = (responseValue) => {
  const data = unwrapSuccess(responseValue);
  if (!Array.isArray(data.items)) {
    throw new Error("The Drop receipt feed is missing");
  }
  return {
    items: data.items.map(normalizeDropReceipt),
    pagination: normalizePagination(data.pagination),
  };
};

const tokenStorage = () => {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

const storageKey = (schoolSlug) =>
  `${DROP_TOKEN_PREFIX}${encodeURIComponent(schoolSlug)}`;

export const createDropDeviceToken = (cryptoRef = globalThis.crypto) => {
  if (typeof cryptoRef?.randomUUID === "function") {
    return cryptoRef.randomUUID();
  }
  if (typeof cryptoRef?.getRandomValues !== "function") {
    throw new Error("Secure random token generation is unavailable");
  }

  const bytes = cryptoRef.getRandomValues(new Uint8Array(24));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

export const getDropDeviceToken = (
  schoolSlug,
  { storage = tokenStorage(), cryptoRef = globalThis.crypto } = {}
) => {
  const key = storageKey(schoolSlug);
  let storedToken = null;
  try {
    storedToken = storage?.getItem(key) ?? memoryTokens.get(key) ?? null;
  } catch {
    storedToken = memoryTokens.get(key) ?? null;
  }
  if (TOKEN_PATTERN.test(storedToken || "")) return storedToken;

  const token = createDropDeviceToken(cryptoRef);
  if (!TOKEN_PATTERN.test(token)) {
    throw new Error("Secure random token generation returned an invalid token");
  }
  memoryTokens.set(key, token);
  try {
    storage?.setItem(key, token);
  } catch {
    // An in-memory token still keeps retries stable for this page lifecycle.
  }
  return token;
};

export const buildDropSubmissionTransport = ({ schoolSlug, body, deviceToken }) => {
  if (!TOKEN_PATTERN.test(deviceToken || "")) {
    throw new Error("A valid anonymous device token is required");
  }
  return {
    url: API_ENDPOINTS.PUBLIC.DROP.SUBMISSIONS(schoolSlug),
    body: { categorySlug: body.categorySlug, text: body.text },
    headers: { "X-Drop-Device-Token": deviceToken },
  };
};
