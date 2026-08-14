import { normalizeUserKind, STUDENT_KIND } from "./auth-session.js";

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const asString = (value) => {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized || null;
};

const firstString = (...values) => {
  for (const value of values) {
    const normalized = asString(value);
    if (normalized) return normalized;
  }
  return null;
};

const asBoolean = (value, fallback = false) =>
  typeof value === "boolean" ? value : fallback;

const asSafeUrl = (value) => {
  const normalized = asString(value);
  if (!normalized) return null;

  try {
    const url = new URL(normalized, "https://edusphere.invalid");
    if (!["http:", "https:"].includes(url.protocol)) return null;
    return normalized;
  } catch {
    return null;
  }
};

const normalizeStringList = (value) =>
  Array.isArray(value)
    ? [
        ...new Set(
          value
            .map((item) =>
              isRecord(item)
                ? firstString(item.slug, item.key, item.name)
                : asString(item),
            )
            .filter(Boolean),
        ),
      ]
    : [];

const safeJsonValue = (value, depth = 0) => {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") return value.slice(0, 1000);
  if (depth >= 3) return null;

  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => safeJsonValue(item, depth + 1));
  }

  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .slice(0, 50)
        .map(([key, item]) => [
          key.slice(0, 100),
          safeJsonValue(item, depth + 1),
        ]),
    );
  }

  return null;
};

const unwrapContextData = (responseValue) => {
  if (!isRecord(responseValue)) {
    throw new SchoolContextError(
      "School context response is missing",
      "INVALID_CONTEXT",
    );
  }

  if (responseValue.success !== true) {
    throw new SchoolContextError(
      asString(responseValue.message) || "School context could not be loaded",
      "CONTEXT_REQUEST_FAILED",
    );
  }

  if (!isRecord(responseValue.data)) {
    throw new SchoolContextError(
      "School context response data is missing",
      "INVALID_CONTEXT",
    );
  }

  return responseValue.data;
};

const normalizeSchool = (value) => {
  const school = isRecord(value) ? value : {};

  return {
    id: firstString(school.id),
    name: firstString(school.name),
    code: firstString(school.code),
    slug: firstString(school.slug),
    board: firstString(school.board),
    type: firstString(school.type),
    category: firstString(school.category),
    website: asSafeUrl(school.website),
    contactEmail: firstString(school.contactEmail),
    contactPhone: firstString(school.contactPhone),
    region: firstString(school.region),
    logoUrl: asSafeUrl(school.logoUrl),
    faviconUrl: asSafeUrl(school.faviconUrl),
    primaryColor: firstString(school.primaryColor),
    secondaryColor: firstString(school.secondaryColor),
    defaultLanguage: firstString(school.defaultLanguage),
    publicWallEnabled: asBoolean(school.publicWallEnabled),
    status: firstString(school.status),
    timezone: firstString(school.timezone),
  };
};

const normalizeUser = (value) => {
  const user = isRecord(value) ? value : {};

  return {
    id: firstString(user.id, user.userId),
    userId: firstString(user.userId, user.id),
    schoolId: firstString(user.schoolId),
    fullName: firstString(user.fullName),
    email: firstString(user.email),
    username: firstString(user.username),
    phone: firstString(user.phone),
    avatarUrl: asSafeUrl(user.avatarUrl),
    kind: normalizeUserKind(user.kind),
    status: firstString(user.status),
    mustChangePassword: asBoolean(user.mustChangePassword),
    lastLoginAt: firstString(user.lastLoginAt),
  };
};

const normalizeRoles = (value) => {
  if (!Array.isArray(value)) return [];

  return value
    .map((role) => {
      if (typeof role === "string") {
        const slug = asString(role);
        return slug ? { id: null, slug, name: slug, description: null } : null;
      }

      if (!isRecord(role)) return null;
      const slug = firstString(role.slug, role.name);
      if (!slug) return null;

      return {
        id: firstString(role.id),
        slug,
        name: firstString(role.name, role.slug),
        description: firstString(role.description),
        isSystem: asBoolean(role.isSystem),
      };
    })
    .filter(Boolean);
};

const normalizeFeatureEntry = (keyValue, value) => {
  const feature = isRecord(value) ? value : {};
  const key = firstString(feature.key, keyValue);
  if (!key) return null;

  return {
    key,
    enabled:
      typeof value === "boolean" ? value : asBoolean(feature.enabled, false),
    launchReady: asBoolean(feature.launchReady, false),
    description: firstString(feature.description),
    config: safeJsonValue(feature.config),
  };
};

const normalizeFeatures = (value) => {
  const entries = Array.isArray(value)
    ? value.map((feature) => [null, feature])
    : isRecord(value)
      ? Object.entries(value)
      : [];

  return entries.reduce((features, [key, feature]) => {
    const normalized = normalizeFeatureEntry(key, feature);
    if (normalized) features[normalized.key] = normalized;
    return features;
  }, {});
};

const normalizeConfiguration = (value) => {
  const entries = Array.isArray(value)
    ? value.map((configuration) => [configuration?.key, configuration])
    : isRecord(value)
      ? Object.entries(value)
      : [];

  return entries.reduce((configuration, [keyValue, rawValue]) => {
    const row = isRecord(rawValue) ? rawValue : null;
    const key = firstString(row?.key, keyValue);
    if (!key) return configuration;

    configuration[key] = {
      key,
      scope: firstString(row?.scope),
      value: safeJsonValue(row ? row.value : rawValue),
      valueType: firstString(row?.valueType),
      description: firstString(row?.description),
      featureDependency: firstString(row?.featureDependency),
      isConfigured: row ? asBoolean(row.isConfigured, true) : true,
      editable: row ? asBoolean(row.editable) : false,
      audited: row ? asBoolean(row.audited) : false,
    };
    return configuration;
  }, {});
};

export class SchoolContextError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "SchoolContextError";
    this.code = code;
  }
}

const requireMatchingIdentity = (school, user, authSession) => {
  const authSchoolId = firstString(
    authSession?.payload?.schoolId,
    authSession?.user?.schoolId,
  );
  const authUserId = firstString(
    authSession?.payload?.userId,
    authSession?.payload?.id,
    authSession?.user?.userId,
    authSession?.user?.id,
  );
  const authKind = normalizeUserKind(
    authSession?.payload?.kind || authSession?.user?.kind,
  );

  if (!school.id || !school.name || !user.id || !user.schoolId || !user.kind) {
    throw new SchoolContextError(
      "School context has incomplete tenant identity",
      "INVALID_CONTEXT",
    );
  }

  if (user.kind !== STUDENT_KIND || authKind !== STUDENT_KIND) {
    throw new SchoolContextError(
      "This context does not belong to a student account",
      "WRONG_USER_KIND",
    );
  }

  if (
    !authSchoolId ||
    school.id !== authSchoolId ||
    user.schoolId !== authSchoolId ||
    school.id !== user.schoolId
  ) {
    throw new SchoolContextError(
      "School context does not match the authenticated tenant",
      "TENANT_MISMATCH",
    );
  }

  if (!authUserId || user.id !== authUserId) {
    throw new SchoolContextError(
      "School context does not match the authenticated user",
      "USER_MISMATCH",
    );
  }
};

export const normalizeSchoolContext = (responseValue, authSession) => {
  const data = unwrapContextData(responseValue);
  const school = normalizeSchool(data.school);
  const user = normalizeUser(data.user);

  requireMatchingIdentity(school, user, authSession);

  const roles = normalizeRoles(data.roles);
  const permissions = normalizeStringList(data.permissions);

  return {
    school,
    user,
    roles,
    roleSlugs: [...new Set(roles.map((role) => role.slug))],
    permissions,
    features: normalizeFeatures(data.features),
    configuration: normalizeConfiguration(data.configuration),
  };
};

export const STUDENT_CAPABILITIES = Object.freeze({
  profile: Object.freeze({
    key: "profile",
    label: "My profile",
    featureKeys: Object.freeze([]),
    permissions: Object.freeze(["school:profile:read"]),
    apiMounted: true,
  }),
  growth: Object.freeze({
    key: "growth",
    label: "Growth",
    featureKeys: Object.freeze(["growth.enabled"]),
    permissions: Object.freeze(["growth:view-own"]),
    apiMounted: true,
  }),
  spark: Object.freeze({
    key: "spark",
    label: "Spark",
    featureKeys: Object.freeze(["spark.enabled"]),
    permissions: Object.freeze(["spark:participate"]),
    apiMounted: true,
  }),
  echo: Object.freeze({
    key: "echo",
    label: "Echo",
    featureKeys: Object.freeze(["echo.enabled"]),
    permissions: Object.freeze(["echo:participate"]),
    apiMounted: true,
  }),
  achievements: Object.freeze({
    key: "achievements",
    label: "Achievements",
    featureKeys: Object.freeze([]),
    permissions: Object.freeze(["achievement:submit"]),
    apiMounted: true,
  }),
  skills: Object.freeze({
    key: "skills",
    label: "Skills Matrix",
    featureKeys: Object.freeze(["skillsMatrix.enabled"]),
    permissions: Object.freeze(["school:profile:read"]),
    apiMounted: true,
  }),
  drop: Object.freeze({
    key: "drop",
    label: "The Drop",
    featureKeys: Object.freeze(["drop.enabled"]),
    permissions: Object.freeze([]),
    apiMounted: true,
  }),
  walls: Object.freeze({
    key: "walls",
    label: "Class Wall",
    featureKeys: Object.freeze(["classWall.enabled"]),
    permissions: Object.freeze(["wall:read"]),
    apiMounted: true,
  }),
  quizzes: Object.freeze({
    key: "quizzes",
    label: "Quizzes",
    featureKeys: Object.freeze(["quiz.enabled"]),
    permissions: Object.freeze(["quiz:participate"]),
    apiMounted: true,
  }),
  resources: Object.freeze({
    key: "resources",
    label: "Learning activities",
    featureKeys: Object.freeze([]),
    permissions: Object.freeze(["resources:participate"]),
    apiMounted: true,
  }),
  notifications: Object.freeze({
    key: "notifications",
    label: "Notifications",
    featureKeys: Object.freeze([]),
    permissions: Object.freeze(["notifications:read"]),
    apiMounted: true,
  }),
});

export const getCapabilityState = (context, capabilityKey) => {
  const definition = STUDENT_CAPABILITIES[capabilityKey];
  if (!definition) {
    return {
      key: capabilityKey,
      label: "Feature",
      available: false,
      reason: "unknown-capability",
      enabled: false,
      permitted: false,
      apiMounted: false,
    };
  }

  const featureRows = definition.featureKeys
    .map((key) => context?.features?.[key])
    .filter(Boolean);
  const doesNotRequireFeatureFlag = definition.featureKeys.length === 0;
  const doesNotRequireLaunchReady = definition.requiresLaunchReady === false;
  const enabled =
    doesNotRequireFeatureFlag || featureRows.some((feature) => feature.enabled);
  const launchReady =
    doesNotRequireFeatureFlag ||
    doesNotRequireLaunchReady ||
    featureRows.some((feature) => feature.enabled && feature.launchReady);
  const permissionSet = new Set(context?.permissions || []);
  const permitted = definition.permissions.every((permission) =>
    permissionSet.has(permission),
  );
  const apiMounted = definition.apiMounted === true;

  let reason = null;
  if (!enabled) reason = "feature-disabled";
  else if (!permitted) reason = "permission-denied";
  else if (!launchReady || !apiMounted) reason = "api-unavailable";

  return {
    key: definition.key,
    label: definition.label,
    available: reason === null,
    reason,
    enabled,
    launchReady,
    permitted,
    apiMounted,
  };
};

export const getStudentCapabilityStates = (context) =>
  Object.keys(STUDENT_CAPABILITIES).map((capabilityKey) =>
    getCapabilityState(context, capabilityKey),
  );
