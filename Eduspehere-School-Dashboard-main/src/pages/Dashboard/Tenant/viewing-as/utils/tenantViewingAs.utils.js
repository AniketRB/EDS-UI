export const VIEWING_AS_QUERY_PARAM = "viewingAsSession";
export const VIEWING_AS_HEADER = "X-Viewing-As-Session";
export const VIEWING_AS_SESSION_STORAGE_KEY =
  "edusphere.viewing-as.preview-session";
export const VIEWING_AS_MANAGED_SESSION_STORAGE_KEY =
  "edusphere.viewing-as.managed-session";
export const VIEWING_AS_CHANGE_EVENT = "edusphere:viewing-as-change";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ADMIN_KINDS = new Set(["PRINCIPAL", "SCHOOL_ADMIN"]);
const TARGET_KINDS = new Set(["TEACHER", "STUDENT"]);
const READ_METHODS = new Set(["GET", "HEAD"]);
const volatileSessions = new Map();

const normalizeText = (value, fallback = null) => {
  const text = String(value ?? "").trim().replace(/\s+/g, " ");
  return text || fallback;
};

const normalizeDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const normalizeRole = (role) => {
  const slug = normalizeText(role?.slug);
  const name = normalizeText(role?.name);
  return slug && name ? { slug, name } : null;
};

const normalizeAssignment = (assignment) => {
  const role = normalizeText(assignment?.role);
  const classSection = normalizeText(assignment?.classSection);
  return role && classSection ? { role, classSection } : null;
};

export const isViewingAsSessionId = (value) =>
  UUID_PATTERN.test(String(value ?? ""));

export const projectViewingAsTarget = (target) => {
  const id = normalizeText(target?.id);
  const kind = normalizeText(target?.kind)?.toUpperCase();
  const fullName = normalizeText(target?.fullName);
  if (!isViewingAsSessionId(id) || !TARGET_KINDS.has(kind) || !fullName) {
    return null;
  }

  const roles = (Array.isArray(target.roles) ? target.roles : [])
    .map(normalizeRole)
    .filter(Boolean);
  const avatarUrl = normalizeText(target.avatarUrl);

  if (kind === "STUDENT") {
    return {
      id,
      kind,
      fullName,
      avatarUrl,
      roles,
      profile: {
        admissionNo: normalizeText(target.profile?.admissionNo),
        classSection: normalizeText(target.profile?.classSection),
      },
    };
  }

  return {
    id,
    kind,
    fullName,
    avatarUrl,
    roles,
    profile: {
      employeeNo: normalizeText(target.profile?.employeeNo),
      title: normalizeText(target.profile?.title),
      assignments: (
        Array.isArray(target.profile?.assignments)
          ? target.profile.assignments
          : []
      )
        .map(normalizeAssignment)
        .filter(Boolean),
    },
  };
};

export const projectViewingAsSession = (session, fallback = {}) => {
  const id = normalizeText(session?.id ?? fallback.id);
  if (!isViewingAsSessionId(id)) return null;
  const target = projectViewingAsTarget(session?.target ?? fallback.target);
  const returnPath = normalizeText(
    session?.returnPath ?? fallback.returnPath,
    "/dashboard/tenant/viewing-as",
  );
  return {
    id,
    readOnly: session?.readOnly !== false,
    startedAt: normalizeDate(session?.startedAt ?? fallback.startedAt),
    expiresAt: normalizeDate(session?.expiresAt ?? fallback.expiresAt),
    endedAt: normalizeDate(session?.endedAt ?? fallback.endedAt),
    target,
    returnPath: returnPath.startsWith("/") && !returnPath.startsWith("//")
      ? returnPath
      : "/dashboard/tenant/viewing-as",
  };
};

const readStoredSession = (storage, key) => {
  if (storage) {
    try {
      const value = storage.getItem(key);
      const projected = value
        ? projectViewingAsSession(JSON.parse(value))
        : null;
      if (projected) {
        volatileSessions.set(key, projected);
        return projected;
      }
    } catch {
      // Fall through to the in-memory safety copy for this page lifecycle.
    }
  }
  return volatileSessions.get(key) ?? null;
};

const announceSessionChange = () => {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") {
    return;
  }
  window.dispatchEvent(new Event(VIEWING_AS_CHANGE_EVENT));
};

const writeStoredSession = (storage, key, session) => {
  const projected = projectViewingAsSession(session);
  if (!projected) return null;
  volatileSessions.set(key, projected);
  if (storage) {
    try {
      storage.setItem(key, JSON.stringify(projected));
    } catch {
      // Keep the volatile copy so preview requests remain fail-closed.
    }
  }
  announceSessionChange();
  return projected;
};

const clearStoredSession = (storage, key) => {
  volatileSessions.delete(key);
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // The volatile safety copy has still been cleared.
    }
  }
  announceSessionChange();
};

export const readViewingAsSession = (storage) =>
  readStoredSession(storage, VIEWING_AS_SESSION_STORAGE_KEY);

export const writeViewingAsSession = (storage, session) =>
  writeStoredSession(storage, VIEWING_AS_SESSION_STORAGE_KEY, session);

export const clearViewingAsSession = (storage) =>
  clearStoredSession(storage, VIEWING_AS_SESSION_STORAGE_KEY);

export const readManagedViewingAsSession = (storage) =>
  readStoredSession(storage, VIEWING_AS_MANAGED_SESSION_STORAGE_KEY);

export const writeManagedViewingAsSession = (storage, session) =>
  writeStoredSession(storage, VIEWING_AS_MANAGED_SESSION_STORAGE_KEY, session);

export const clearManagedViewingAsSession = (storage) =>
  clearStoredSession(storage, VIEWING_AS_MANAGED_SESSION_STORAGE_KEY);

export const getBrowserSessionStorage = () => {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

export const initializeViewingAsFromLocation = ({
  location = typeof window === "undefined" ? null : window.location,
  history = typeof window === "undefined" ? null : window.history,
  storage = getBrowserSessionStorage(),
  returnPath = "/dashboard/tenant/viewing-as",
} = {}) => {
  if (!location?.href) return readViewingAsSession(storage);
  const url = new URL(location.href);
  const sessionId = url.searchParams.get(VIEWING_AS_QUERY_PARAM);
  if (!sessionId) return readViewingAsSession(storage);

  const existing = readViewingAsSession(storage);
  const session = isViewingAsSessionId(sessionId)
    ? writeViewingAsSession(
        storage,
        existing?.id === sessionId
          ? existing
          : { id: sessionId, readOnly: true, returnPath },
      )
    : existing;

  url.searchParams.delete(VIEWING_AS_QUERY_PARAM);
  const cleanPath = `${url.pathname}${url.search}${url.hash}`;
  history?.replaceState?.(history.state ?? null, "", cleanPath);
  return session;
};

export const updateViewingAsExpiry = (storage, expiresAt) => {
  const session = readViewingAsSession(storage);
  const normalizedExpiry = normalizeDate(expiresAt);
  if (!session || !normalizedExpiry || session.expiresAt === normalizedExpiry) {
    return session;
  }
  return writeViewingAsSession(storage, { ...session, expiresAt: normalizedExpiry });
};

const requestPath = (url) => {
  const raw = String(url ?? "");
  try {
    return new URL(raw, "https://edusphere.invalid").pathname;
  } catch {
    return raw.split("?")[0];
  }
};

export const isViewingAsEndRequest = (url) =>
  /^\/school\/viewing-as\/sessions\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/end$/i.test(
    requestPath(url),
  );

export const getViewingAsRequestPolicy = ({
  method,
  url,
  sessionId,
  refreshPath = "/auth/refresh-token",
  allowedControlPaths = [refreshPath],
}) => {
  if (!isViewingAsSessionId(sessionId)) {
    return { attachHeader: false, blockRequest: false, controlRequest: false };
  }
  const normalizedMethod = String(method ?? "GET").toUpperCase();
  if (READ_METHODS.has(normalizedMethod)) {
    return { attachHeader: true, blockRequest: false, controlRequest: false };
  }
  const isControlRequest =
    (normalizedMethod === "PATCH" && isViewingAsEndRequest(url)) ||
    (normalizedMethod === "POST" &&
      allowedControlPaths.includes(requestPath(url))) ||
    normalizedMethod === "OPTIONS";
  return {
    attachHeader: false,
    blockRequest: !isControlRequest,
    controlRequest: isControlRequest,
  };
};

export const createViewingAsReadOnlyError = () => {
  const error = new Error(
    "This action is unavailable while Viewing As is in read-only mode.",
  );
  error.code = "VIEWING_AS_READ_ONLY";
  error.isViewingAsReadOnly = true;
  return error;
};

export const buildViewingAsTargetSearchParams = ({
  page = 1,
  limit = 20,
  search = "",
  kind = "ALL",
} = {}) => {
  const params = new URLSearchParams({
    page: String(Math.max(1, Number(page) || 1)),
    limit: String(Math.min(100, Math.max(1, Number(limit) || 20))),
  });
  const normalizedSearch = normalizeText(search);
  if (normalizedSearch) params.set("search", normalizedSearch.slice(0, 120));
  if (TARGET_KINDS.has(kind)) params.set("kind", kind);
  return params.toString();
};

export const buildViewingAsStartPayload = (targetUserId, reason) => ({
  session: {
    targetUserId,
    reason: String(reason ?? "").trim().replace(/\s+/g, " "),
  },
});

export const buildTeacherViewingAsPath = (path, sessionId) => {
  if (!isViewingAsSessionId(sessionId)) return null;
  const url = new URL(path, "https://edusphere.invalid");
  url.searchParams.set(VIEWING_AS_QUERY_PARAM, sessionId);
  return `${url.pathname}${url.search}${url.hash}`;
};

export const buildStudentViewingAsUrl = (
  portalUrl,
  sessionId,
  origin = typeof window === "undefined" ? undefined : window.location.origin,
) => {
  if (!normalizeText(portalUrl) || !isViewingAsSessionId(sessionId)) return null;
  try {
    const url = new URL(portalUrl, origin);
    if (!/^https?:$/.test(url.protocol)) return null;
    url.searchParams.set(VIEWING_AS_QUERY_PARAM, sessionId);
    return url.toString();
  } catch {
    return null;
  }
};

export const normalizeViewingAsPagination = (pagination, fallback = {}) => ({
  page: Number(pagination?.page ?? fallback.page ?? 1),
  limit: Number(pagination?.limit ?? fallback.limit ?? 20),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const canManageTenantViewingAs = (context) =>
  ADMIN_KINDS.has(String(context?.user?.kind ?? "").toUpperCase()) &&
  Array.isArray(context?.permissions) &&
  context.permissions.includes("viewing-as:manage");

export const getViewingAsTargetProfileSummary = (target) => {
  if (target?.kind === "STUDENT") {
    return [target.profile?.admissionNo, target.profile?.classSection]
      .filter(Boolean)
      .join(" · ") || "Student profile details are not configured";
  }
  return [target?.profile?.employeeNo, target?.profile?.title]
    .filter(Boolean)
    .join(" · ") || "Teacher profile details are not configured";
};

export const getViewingAsTargetContextSummary = (target) => {
  if (target?.kind === "STUDENT") {
    return target.profile?.classSection || "No current class";
  }
  const assignments = target?.profile?.assignments ?? [];
  if (!assignments.length) return "No active teaching assignments";
  const names = [...new Set(assignments.map(({ classSection }) => classSection))];
  return names.slice(0, 3).join(", ") + (names.length > 3 ? ` +${names.length - 3}` : "");
};

export const formatViewingAsCountdown = (expiresAt, now = Date.now()) => {
  const expiry = new Date(expiresAt ?? "").getTime();
  if (!Number.isFinite(expiry)) return { expired: false, label: "Expiry pending" };
  const remainingMs = Math.max(0, expiry - now);
  const minutes = Math.floor(remainingMs / 60_000);
  const seconds = Math.floor((remainingMs % 60_000) / 1_000);
  return {
    expired: remainingMs === 0,
    label:
      remainingMs === 0
        ? "Expired"
        : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} remaining`,
  };
};

export const getViewingAsErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The Viewing As request could not be completed.";
