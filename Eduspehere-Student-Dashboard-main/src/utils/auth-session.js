export const AUTH_SESSION_STORAGE_KEY = "edusphere.student.auth-session";
export const STUDENT_KIND = "STUDENT";

export const LEGACY_AUTH_STORAGE_KEYS = Object.freeze([
  "accessToken",
  "access_token",
  "refreshToken",
  "refresh_token",
  "token",
  "authToken",
  "auth",
  "authUser",
  "user",
]);

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const asString = (value) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
};

const firstString = (...values) => {
  for (const value of values) {
    const normalized = asString(value);
    if (normalized) return normalized;
  }
  return null;
};

const stringArray = (value) =>
  Array.isArray(value)
    ? [...new Set(value.map(asString).filter(Boolean))]
    : [];

export const normalizeUserKind = (value) => {
  const normalized = asString(value);
  return normalized
    ? normalized.replace(/[\s-]+/g, "_").toUpperCase()
    : null;
};

const buildSafePayload = (payloadValue, rawUserValue = {}) => {
  const payload = isRecord(payloadValue) ? payloadValue : {};
  const rawUser = isRecord(rawUserValue) ? rawUserValue : {};
  const kind = normalizeUserKind(
    payload.kind ||
      payload.userType ||
      payload.userTypeName ||
      rawUser.kind ||
      rawUser.userType ||
      rawUser.userTypeName
  );
  const id = firstString(payload.id, payload.userId, rawUser.id, rawUser.userId);
  const userId = firstString(payload.userId, payload.id, rawUser.userId, rawUser.id);

  return {
    id,
    userId,
    sessionId: firstString(payload.sessionId),
    schoolId: firstString(payload.schoolId, rawUser.schoolId),
    email: firstString(payload.email, rawUser.email, rawUser.student_email),
    username: firstString(payload.username, rawUser.username),
    userFullName: firstString(
      payload.userFullName,
      rawUser.fullName,
      rawUser.student_full_name
    ),
    userType: kind,
    userTypeName: kind,
    kind,
    mustChangePassword: Boolean(
      payload.mustChangePassword ?? rawUser.mustChangePassword
    ),
    roles: stringArray(payload.roles),
    permissions: stringArray(payload.permissions),
  };
};

const buildSafeSchool = (schoolValue) => {
  if (!isRecord(schoolValue)) return null;

  return {
    id: firstString(schoolValue.id),
    name: firstString(schoolValue.name),
    slug: firstString(schoolValue.slug),
    code: firstString(schoolValue.code),
    status: firstString(schoolValue.status),
    logoUrl: firstString(schoolValue.logoUrl),
    primaryColor: firstString(schoolValue.primaryColor),
    secondaryColor: firstString(schoolValue.secondaryColor),
  };
};

export const buildSafeAuthUser = (rawUserValue, payloadValue = {}) => {
  const rawUser = isRecord(rawUserValue) ? rawUserValue : {};
  const payload = buildSafePayload(payloadValue, rawUser);
  const fullName = firstString(
    rawUser.fullName,
    rawUser.student_full_name,
    payload.userFullName
  );
  const email = firstString(rawUser.email, rawUser.student_email, payload.email);
  const avatarUrl = firstString(
    rawUser.avatarUrl,
    rawUser.profile_picture,
    rawUser.student_image_src,
    rawUser.imageSrc
  );
  const phone = firstString(
    rawUser.phone,
    rawUser.contact_primary_number
  );

  return {
    id: firstString(payload.id, rawUser.id),
    userId: firstString(payload.userId, rawUser.userId, rawUser.id),
    schoolId: firstString(payload.schoolId, rawUser.schoolId),
    kind: payload.kind,
    role: payload.kind,
    status: firstString(rawUser.status),
    mustChangePassword: payload.mustChangePassword,
    fullName,
    email,
    username: firstString(rawUser.username, payload.username),
    phone,
    avatarUrl,
    imageSrc: avatarUrl,
    roles: payload.roles,
    permissions: payload.permissions,
    school: buildSafeSchool(rawUser.school),

    // Compatibility aliases used by the existing student shell.
    student_full_name: fullName,
    student_email: email,
    student_image_src: avatarUrl,
    profile_picture: avatarUrl,
    contact_primary_number: phone,
    usertypeinfo: payload.kind
      ? { user_type_name: payload.kind }
      : null,
  };
};

const unwrapAuthData = (responseValue) => {
  if (!isRecord(responseValue)) {
    throw new Error("Authentication response is missing");
  }

  if (responseValue.success === false) {
    throw new Error(asString(responseValue.message) || "Authentication failed");
  }

  return isRecord(responseValue.data) ? responseValue.data : responseValue;
};

export const normalizeAuthResponse = (responseValue) => {
  const data = unwrapAuthData(responseValue);
  const accessToken = asString(data.accessToken);

  if (!accessToken) {
    throw new Error("Authentication response did not include an access token");
  }

  const rawUser = isRecord(data.user) ? data.user : {};
  const payload = buildSafePayload(data.payload, rawUser);

  if (!payload.kind || !payload.userId || !payload.sessionId) {
    throw new Error("Authentication response has incomplete session identity");
  }

  return {
    accessToken,
    payload,
    user: buildSafeAuthUser(rawUser, payload),
  };
};

const roleSlugs = (value) =>
  Array.isArray(value)
    ? [
        ...new Set(
          value
            .map((assignment) =>
              typeof assignment === "string"
                ? asString(assignment)
                : firstString(
                    assignment?.slug,
                    assignment?.role?.slug,
                    assignment?.name,
                    assignment?.role?.name
                  )
            )
            .filter(Boolean)
        ),
      ]
    : [];

export const normalizeViewingAsAuthResponse = (responseValue) => {
  const data = unwrapAuthData(responseValue);
  const rawUser = isRecord(data.user) ? data.user : data;
  const userId = firstString(rawUser.id, rawUser.userId);
  const schoolId = firstString(rawUser.schoolId, rawUser.school?.id);
  const kind = normalizeUserKind(rawUser.kind);

  if (!userId || !schoolId || !kind) {
    throw new Error("Viewing As response has incomplete target identity");
  }

  const payload = buildSafePayload(
    {
      id: userId,
      userId,
      schoolId,
      email: rawUser.email,
      userFullName: rawUser.fullName,
      kind,
      mustChangePassword: rawUser.mustChangePassword,
      roles: roleSlugs(rawUser.roles),
      permissions: stringArray(rawUser.permissions),
    },
    rawUser
  );

  return {
    accessToken: null,
    payload,
    user: buildSafeAuthUser(rawUser, payload),
  };
};

export const sanitizeAuthSession = (sessionValue) => {
  try {
    return normalizeAuthResponse(sessionValue);
  } catch {
    return null;
  }
};

export const isStudentSession = (sessionValue) => {
  const kind = normalizeUserKind(
    sessionValue?.payload?.kind || sessionValue?.user?.kind
  );
  const schoolId = firstString(
    sessionValue?.payload?.schoolId,
    sessionValue?.user?.schoolId
  );

  return kind === STUDENT_KIND && Boolean(schoolId);
};

export const requiresPasswordChange = (sessionValue) =>
  Boolean(
    sessionValue?.payload?.mustChangePassword ??
      sessionValue?.user?.mustChangePassword
  );

const browserStorage = (storageName) => {
  if (typeof window === "undefined") return null;

  try {
    return window[storageName];
  } catch {
    return null;
  }
};

const removeKeys = (storage, keys) => {
  if (!storage) return;
  keys.forEach((key) => {
    try {
      storage.removeItem(key);
    } catch {
      // Authentication remains available in memory when storage is blocked.
    }
  });
};

const getItem = (storage, key) => {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

const setItem = (storage, key, value) => {
  try {
    storage?.setItem(key, value);
  } catch {
    // Authentication remains available in memory when storage is blocked.
  }
};

export const clearLegacyAuthStorage = (
  localStorageRef = browserStorage("localStorage"),
  sessionStorageRef = browserStorage("sessionStorage")
) => {
  removeKeys(localStorageRef, [
    ...LEGACY_AUTH_STORAGE_KEYS,
    AUTH_SESSION_STORAGE_KEY,
  ]);
  removeKeys(sessionStorageRef, LEGACY_AUTH_STORAGE_KEYS);
};

export const persistAuthSession = (
  sessionValue,
  sessionStorageRef = browserStorage("sessionStorage"),
  localStorageRef = browserStorage("localStorage")
) => {
  const session = normalizeAuthResponse(sessionValue);
  clearLegacyAuthStorage(localStorageRef, sessionStorageRef);
  setItem(
    sessionStorageRef,
    AUTH_SESSION_STORAGE_KEY,
    JSON.stringify(session)
  );
  return session;
};

export const readAuthSession = (
  sessionStorageRef = browserStorage("sessionStorage"),
  localStorageRef = browserStorage("localStorage")
) => {
  clearLegacyAuthStorage(localStorageRef, sessionStorageRef);
  const storedValue = getItem(sessionStorageRef, AUTH_SESSION_STORAGE_KEY);
  if (!storedValue) return null;

  try {
    const session = normalizeAuthResponse(JSON.parse(storedValue));
    setItem(
      sessionStorageRef,
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify(session)
    );
    return session;
  } catch {
    removeKeys(sessionStorageRef, [AUTH_SESSION_STORAGE_KEY]);
    return null;
  }
};

export const clearAuthSessionStorage = (
  sessionStorageRef = browserStorage("sessionStorage"),
  localStorageRef = browserStorage("localStorage")
) => {
  removeKeys(sessionStorageRef, [AUTH_SESSION_STORAGE_KEY]);
  clearLegacyAuthStorage(localStorageRef, sessionStorageRef);
};

export const getStoredAccessToken = () =>
  readAuthSession()?.accessToken ?? null;
