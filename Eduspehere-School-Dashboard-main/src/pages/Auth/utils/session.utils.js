export const STAFF_SESSION_KINDS = Object.freeze([
  "SYSTEM_ADMIN",
  "PRINCIPAL",
  "SCHOOL_ADMIN",
  "TEACHER",
]);

export const normalizeSessionKind = (value) => {
  const normalized = String(value ?? "")
    .trim()
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .replace(/[\s-]+/g, "_")
    .toUpperCase();
  return normalized === "SYSTEMADMIN" ? "SYSTEM_ADMIN" : normalized;
};

export const getSessionKind = (payload) =>
  normalizeSessionKind(payload?.kind ?? payload?.userType ?? payload?.userTypeName);

export const getSessionUserId = (payload) => payload?.id ?? payload?.userId ?? null;

const getApiBody = (response) =>
  response?.data?.success !== undefined ? response.data : response;

export const extractSafeSessionPayload = (response) => {
  const payload = getApiBody(response)?.data?.payload;
  return payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload
    : null;
};

export const extractAuthAccessToken = (response) =>
  getApiBody(response)?.data?.accessToken ?? null;

export const isAcceptedStaffSession = (payload) =>
  Boolean(getSessionUserId(payload)) && STAFF_SESSION_KINDS.includes(getSessionKind(payload));

export const isStudentSession = (payload) => getSessionKind(payload) === "STUDENT";

export const isTenantStaffSession = (payload) =>
  ["PRINCIPAL", "SCHOOL_ADMIN", "TEACHER"].includes(getSessionKind(payload));

export const requiresForcedPasswordChange = (payload) =>
  isAcceptedStaffSession(payload) && payload.mustChangePassword === true;

export const validateCompletedPasswordChangeSession = (previous, refreshed) => {
  if (!isAcceptedStaffSession(previous) || !isAcceptedStaffSession(refreshed)) {
    return { valid: false, reason: "The refreshed session is not an accepted staff identity." };
  }

  if (String(getSessionUserId(previous)) !== String(getSessionUserId(refreshed))) {
    return { valid: false, reason: "The refreshed session belongs to a different user." };
  }

  const previousKind = getSessionKind(previous);
  if (previousKind !== getSessionKind(refreshed)) {
    return { valid: false, reason: "The refreshed session has a different staff kind." };
  }

  const previousSchoolId = previous.schoolId ?? null;
  const refreshedSchoolId = refreshed.schoolId ?? null;
  if (previousKind !== "SYSTEM_ADMIN") {
    if (!previousSchoolId || !refreshedSchoolId) {
      return { valid: false, reason: "The refreshed staff session has no school identity." };
    }
    if (String(previousSchoolId) !== String(refreshedSchoolId)) {
      return { valid: false, reason: "The refreshed session belongs to a different school." };
    }
  } else if (
    previousSchoolId !== null &&
    refreshedSchoolId !== null &&
    String(previousSchoolId) !== String(refreshedSchoolId)
  ) {
    return { valid: false, reason: "The refreshed System Admin session changed scope." };
  }

  if (refreshed.mustChangePassword !== false) {
    return { valid: false, reason: "The refreshed session still requires a password change." };
  }

  return { valid: true, reason: null };
};

export const clearCachedSessionArtifacts = (storage) => {
  if (!storage) return;
  storage.removeItem("user");
  storage.removeItem("accessToken");
};
