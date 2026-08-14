export const VIEWING_AS_QUERY_PARAM = "viewingAsSession";
export const VIEWING_AS_HEADER = "X-Viewing-As-Session";
export const VIEWING_AS_EXPIRES_HEADER = "x-viewing-as-expires-at";
export const VIEWING_AS_MODE_HEADER = "x-viewing-as-mode";
export const VIEWING_AS_SESSION_STORAGE_KEY =
  "edusphere.viewing-as.session";
export const VIEWING_AS_EXPIRY_STORAGE_KEY =
  "edusphere.viewing-as.expires-at";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const READ_ONLY_METHODS = new Set(["GET", "HEAD"]);
const listeners = new Set();

const browserSessionStorage = () => {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

const safeGet = (storage, key) => {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

const safeSet = (storage, key, value) => {
  try {
    storage?.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

const safeRemove = (storage, key) => {
  try {
    storage?.removeItem(key);
  } catch {
    // A blocked storage API is handled as an unavailable preview session.
  }
};

const emit = (event) => {
  listeners.forEach((listener) => listener(event));
};

const responseHeader = (headers, name) => {
  if (!headers) return null;
  const value =
    typeof headers.get === "function"
      ? headers.get(name)
      : headers[name] ??
        headers[name.toLowerCase()] ??
        Object.entries(headers).find(
          ([key]) => key.toLowerCase() === name.toLowerCase(),
        )?.[1];
  return typeof value === "string" && value.trim() ? value.trim() : null;
};

const setHeader = (headers, name, value) => {
  if (typeof headers?.set === "function") {
    headers.set(name, value);
    return headers;
  }
  return { ...(headers || {}), [name]: value };
};

const deleteHeader = (headers, name) => {
  if (typeof headers?.delete === "function") {
    headers.delete(name);
    return headers;
  }
  if (!headers) return headers;
  return Object.fromEntries(
    Object.entries(headers).filter(
      ([key]) => key.toLowerCase() !== name.toLowerCase(),
    ),
  );
};

const previewFailureMessage = (reason) => {
  if (reason === "expired") {
    return "This support preview has expired. Return to the school portal to start a new preview.";
  }
  if (reason === "invalid") {
    return "This support preview link is invalid. No student data was loaded.";
  }
  return "This support preview is no longer available. No further student data will be loaded.";
};

export class ViewingAsReadOnlyError extends Error {
  constructor() {
    super("Viewing As is read-only. Changes are disabled in support preview.");
    this.name = "ViewingAsReadOnlyError";
    this.code = "VIEWING_AS_READ_ONLY";
    this.isViewingAsReadOnly = true;
  }
}

export class ViewingAsSessionError extends Error {
  constructor(message, reason = "unavailable") {
    super(message || previewFailureMessage(reason));
    this.name = "ViewingAsSessionError";
    this.code = "VIEWING_AS_SESSION_UNAVAILABLE";
    this.reason = reason;
    this.isViewingAsSessionError = true;
  }
}

export const isViewingAsUuid = (value) =>
  typeof value === "string" && UUID_PATTERN.test(value.trim());

export const clearViewingAsSession = (
  storage = browserSessionStorage(),
) => {
  safeRemove(storage, VIEWING_AS_SESSION_STORAGE_KEY);
  safeRemove(storage, VIEWING_AS_EXPIRY_STORAGE_KEY);
};

export const storeViewingAsSession = (
  sessionId,
  storage = browserSessionStorage(),
) => {
  const normalized = typeof sessionId === "string" ? sessionId.trim() : "";
  if (!isViewingAsUuid(normalized) || !storage) return false;
  safeRemove(storage, VIEWING_AS_EXPIRY_STORAGE_KEY);
  if (!safeSet(storage, VIEWING_AS_SESSION_STORAGE_KEY, normalized)) {
    return false;
  }
  if (safeGet(storage, VIEWING_AS_SESSION_STORAGE_KEY) !== normalized) {
    clearViewingAsSession(storage);
    return false;
  }
  return true;
};

export const readViewingAsSession = (
  storage = browserSessionStorage(),
  now = Date.now(),
) => {
  const sessionId = safeGet(storage, VIEWING_AS_SESSION_STORAGE_KEY);
  if (!sessionId) return null;
  if (!isViewingAsUuid(sessionId)) {
    clearViewingAsSession(storage);
    return null;
  }

  const expiresAt = safeGet(storage, VIEWING_AS_EXPIRY_STORAGE_KEY);
  if (expiresAt) {
    const expiryTime = Date.parse(expiresAt);
    if (!Number.isFinite(expiryTime) || expiryTime <= now) {
      clearViewingAsSession(storage);
      return null;
    }
  }

  return { sessionId, expiresAt: expiresAt || null };
};

export const captureViewingAsEntry = ({
  href,
  storage = browserSessionStorage(),
  replaceUrl,
  now = Date.now(),
} = {}) => {
  const currentHref =
    href || (typeof window !== "undefined" ? window.location.href : null);
  if (!currentHref) return { status: "inactive", sessionId: null };

  let url;
  try {
    url = new URL(currentHref);
  } catch {
    clearViewingAsSession(storage);
    return {
      status: "invalid",
      sessionId: null,
      reason: "invalid",
      message: previewFailureMessage("invalid"),
    };
  }

  const values = url.searchParams.getAll(VIEWING_AS_QUERY_PARAM);
  if (values.length) {
    clearViewingAsSession(storage);
    url.searchParams.delete(VIEWING_AS_QUERY_PARAM);
    const scrubbedUrl = `${url.pathname}${url.search}${url.hash}`;
    try {
      if (replaceUrl) {
        replaceUrl(scrubbedUrl);
      } else if (typeof window !== "undefined") {
        window.history.replaceState(window.history.state, "", scrubbedUrl);
      }
    } catch {
      return {
        status: "invalid",
        sessionId: null,
        reason: "invalid",
        message: previewFailureMessage("invalid"),
      };
    }

    const sessionId = values.length === 1 ? values[0].trim() : "";
    if (!storeViewingAsSession(sessionId, storage)) {
      return {
        status: "invalid",
        sessionId: isViewingAsUuid(sessionId) ? sessionId : null,
        reason: "invalid",
        message: previewFailureMessage("invalid"),
      };
    }
    return { status: "active", sessionId, expiresAt: null };
  }

  const storedSessionId = safeGet(storage, VIEWING_AS_SESSION_STORAGE_KEY);
  const storedExpiry = safeGet(storage, VIEWING_AS_EXPIRY_STORAGE_KEY);
  const storedSession = readViewingAsSession(storage, now);
  if (storedSession) return { status: "active", ...storedSession };

  if (storedSessionId) {
    const expiryTime = storedExpiry ? Date.parse(storedExpiry) : Number.NaN;
    const reason =
      Number.isFinite(expiryTime) && expiryTime <= now ? "expired" : "invalid";
    return {
      status: "invalid",
      sessionId: isViewingAsUuid(storedSessionId) ? storedSessionId : null,
      expiresAt: storedExpiry || null,
      reason,
      message: previewFailureMessage(reason),
    };
  }

  return { status: "inactive", sessionId: null, expiresAt: null };
};

export const getViewingAsRequestPolicy = ({
  method,
  storage = browserSessionStorage(),
  now = Date.now(),
} = {}) => {
  const preview = readViewingAsSession(storage, now);
  if (!preview) return { mode: "normal", sessionId: null };

  const normalizedMethod = String(method || "GET").toUpperCase();
  if (!READ_ONLY_METHODS.has(normalizedMethod)) {
    return {
      mode: "blocked",
      method: normalizedMethod,
      sessionId: preview.sessionId,
    };
  }

  return {
    mode: "preview",
    method: normalizedMethod,
    sessionId: preview.sessionId,
  };
};

export const applyViewingAsRequest = (
  requestConfig,
  storage = browserSessionStorage(),
  now = Date.now(),
  previewExpected = false,
) => {
  const config = requestConfig || {};
  const policy = getViewingAsRequestPolicy({
    method: config.method,
    storage,
    now,
  });

  config.headers = deleteHeader(config.headers, VIEWING_AS_HEADER);
  if (policy.mode === "normal") {
    if (previewExpected) {
      throw new ViewingAsSessionError(
        "The tab-scoped support preview session is missing.",
        "unavailable",
      );
    }
    return config;
  }
  if (policy.mode === "blocked") throw new ViewingAsReadOnlyError();

  config.headers = deleteHeader(config.headers, "Authorization");
  config.headers = setHeader(
    config.headers,
    VIEWING_AS_HEADER,
    policy.sessionId,
  );
  config._viewingAsSessionId = policy.sessionId;
  return config;
};

export const validateViewingAsResponse = (
  response,
  storage = browserSessionStorage(),
  now = Date.now(),
) => {
  const sessionId = response?.config?._viewingAsSessionId;
  if (!sessionId) return null;

  if (safeGet(storage, VIEWING_AS_SESSION_STORAGE_KEY) !== sessionId) {
    throw new ViewingAsSessionError(
      "This support preview was already cleared.",
      "unavailable",
    );
  }

  const mode = responseHeader(response.headers, VIEWING_AS_MODE_HEADER);
  const expiresAt = responseHeader(
    response.headers,
    VIEWING_AS_EXPIRES_HEADER,
  );
  const expiryTime = expiresAt ? Date.parse(expiresAt) : Number.NaN;

  if (
    mode?.toLowerCase() !== "read-only" ||
    !Number.isFinite(expiryTime) ||
    expiryTime <= now
  ) {
    clearViewingAsSession(storage);
    const reason = Number.isFinite(expiryTime) && expiryTime <= now
      ? "expired"
      : "unavailable";
    const error = new ViewingAsSessionError(
      "The server could not verify this read-only support preview.",
      reason,
    );
    emit({ type: "invalidated", sessionId, reason, message: error.message });
    throw error;
  }

  if (
    !safeSet(storage, VIEWING_AS_EXPIRY_STORAGE_KEY, expiresAt) ||
    safeGet(storage, VIEWING_AS_EXPIRY_STORAGE_KEY) !== expiresAt
  ) {
    clearViewingAsSession(storage);
    const error = new ViewingAsSessionError(
      "The tab-scoped support preview could not be stored safely.",
      "unavailable",
    );
    emit({
      type: "invalidated",
      sessionId,
      reason: "unavailable",
      message: error.message,
    });
    throw error;
  }
  emit({ type: "validated", sessionId, expiresAt });
  return { sessionId, expiresAt, mode: "read-only" };
};

export const handleViewingAsResponseError = (
  error,
  storage = browserSessionStorage(),
) => {
  const sessionId = error?.config?._viewingAsSessionId;
  if (!sessionId) return false;

  const status = error?.response?.status;
  const serverMessage =
    error?.response?.data?.message || error?.response?.data?.error || "";
  const unavailable =
    status === 401 ||
    (status === 403 && /viewing as session is unavailable/i.test(serverMessage));

  if (
    unavailable &&
    safeGet(storage, VIEWING_AS_SESSION_STORAGE_KEY) === sessionId
  ) {
    const storedExpiry = safeGet(storage, VIEWING_AS_EXPIRY_STORAGE_KEY);
    const reason =
      storedExpiry && Date.parse(storedExpiry) <= Date.now()
        ? "expired"
        : "unavailable";
    clearViewingAsSession(storage);
    emit({
      type: "invalidated",
      sessionId,
      reason,
      message: previewFailureMessage(reason),
    });
  }

  return true;
};

export const subscribeViewingAs = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getSafeSchoolAppUrl = (
  configuredUrl,
  environment = "development",
) => {
  const fallback =
    environment === "development"
      ? "http://localhost:5173/"
      : "https://users.bitedu.co.in/";
  try {
    const url = new URL(configuredUrl || fallback);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return fallback;
    }
    return url.toString();
  } catch {
    return fallback;
  }
};

export const viewingAsFailureMessage = previewFailureMessage;
