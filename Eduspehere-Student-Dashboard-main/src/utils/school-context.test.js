import assert from "node:assert/strict";
import test from "node:test";

import {
  getCapabilityState,
  normalizeSchoolContext,
  SchoolContextError,
} from "./school-context.js";

const session = {
  payload: {
    userId: "student-1",
    schoolId: "school-1",
    kind: "STUDENT",
  },
  user: {
    id: "student-1",
    schoolId: "school-1",
    kind: "STUDENT",
  },
};

const contextResponse = (overrides = {}) => ({
  success: true,
  data: {
    school: {
      id: "school-1",
      name: "North Star School",
      slug: "north-star",
      logoUrl: "https://cdn.example.test/logo.png",
      unsafeInternalField: "ignored",
    },
    user: {
      id: "student-1",
      schoolId: "school-1",
      fullName: "Asha Student",
      email: "asha@example.test",
      kind: "STUDENT",
      status: "ACTIVE",
      unsafeInternalField: "ignored",
    },
    roles: [
      {
        id: "role-1",
        slug: "student",
        name: "Student",
        unexpected: "ignored",
      },
    ],
    permissions: ["growth:view-own", "wall:read"],
    features: [
      {
        key: "growth.enabled",
        enabled: true,
        launchReady: true,
        config: { cadence: "term" },
      },
    ],
    configuration: [
      {
        key: "branding.portalName",
        value: "North Star Student Portal",
        valueType: "STRING",
      },
    ],
    serverOnlyExtra: { ignored: true },
    ...overrides,
  },
});

test("normalizes the school context allowlist and ignores safe extra fields", () => {
  const context = normalizeSchoolContext(contextResponse(), session);

  assert.equal(context.school.name, "North Star School");
  assert.equal(context.school.unsafeInternalField, undefined);
  assert.equal(context.user.fullName, "Asha Student");
  assert.equal(context.user.unsafeInternalField, undefined);
  assert.deepEqual(context.roleSlugs, ["student"]);
  assert.deepEqual(context.permissions, ["growth:view-own", "wall:read"]);
  assert.equal(context.features["growth.enabled"].enabled, true);
  assert.equal(
    context.configuration["branding.portalName"].value,
    "North Star Student Portal",
  );
  assert.equal(context.serverOnlyExtra, undefined);
});

test("accepts object maps for features and configuration", () => {
  const context = normalizeSchoolContext(
    contextResponse({
      features: {
        "spark.enabled": {
          enabled: true,
          launchReady: false,
          description: "Daily prompt",
        },
        "echo.enabled": false,
      },
      configuration: {
        "branding.portalName": "North Star Portal",
      },
    }),
    session,
  );

  assert.equal(context.features["spark.enabled"].enabled, true);
  assert.equal(context.features["spark.enabled"].launchReady, false);
  assert.equal(context.features["echo.enabled"].enabled, false);
  assert.equal(
    context.configuration["branding.portalName"].value,
    "North Star Portal",
  );
});

test("requires the tested success envelope", () => {
  assert.throws(
    () => normalizeSchoolContext(contextResponse().data, session),
    (error) =>
      error instanceof SchoolContextError &&
      error.code === "CONTEXT_REQUEST_FAILED",
  );

  assert.throws(
    () => normalizeSchoolContext({ success: true }, session),
    (error) =>
      error instanceof SchoolContextError && error.code === "INVALID_CONTEXT",
  );
});

test("rejects a school from a different authenticated tenant", () => {
  assert.throws(
    () =>
      normalizeSchoolContext(
        contextResponse({
          school: { id: "school-2", name: "Other School" },
        }),
        session,
      ),
    (error) =>
      error instanceof SchoolContextError && error.code === "TENANT_MISMATCH",
  );
});

test("rejects a user from a different tenant", () => {
  assert.throws(
    () =>
      normalizeSchoolContext(
        contextResponse({
          user: {
            id: "student-1",
            schoolId: "school-2",
            fullName: "Asha Student",
            kind: "STUDENT",
          },
        }),
        session,
      ),
    (error) =>
      error instanceof SchoolContextError && error.code === "TENANT_MISMATCH",
  );
});

test("rejects a context for a different user", () => {
  assert.throws(
    () =>
      normalizeSchoolContext(
        contextResponse({
          user: {
            id: "student-2",
            schoolId: "school-1",
            fullName: "Other Student",
            kind: "STUDENT",
          },
        }),
        session,
      ),
    (error) =>
      error instanceof SchoolContextError && error.code === "USER_MISMATCH",
  );
});

test("rejects a non-student context", () => {
  assert.throws(
    () =>
      normalizeSchoolContext(
        contextResponse({
          user: {
            id: "student-1",
            schoolId: "school-1",
            fullName: "Asha Teacher",
            kind: "TEACHER",
          },
        }),
        session,
      ),
    (error) =>
      error instanceof SchoolContextError && error.code === "WRONG_USER_KIND",
  );
});

test("feature gates deny absent flags and report non-launch-ready APIs", () => {
  const absentContext = normalizeSchoolContext(
    contextResponse({ features: [] }),
    session,
  );
  const absentState = getCapabilityState(absentContext, "growth");
  assert.equal(absentState.available, false);
  assert.equal(absentState.reason, "feature-disabled");

  const notReadyContext = normalizeSchoolContext(
    contextResponse({
      features: [{ key: "growth.enabled", enabled: true, launchReady: false }],
    }),
    session,
  );
  const notReadyState = getCapabilityState(notReadyContext, "growth");
  assert.equal(notReadyState.available, false);
  assert.equal(notReadyState.enabled, true);
  assert.equal(notReadyState.reason, "api-unavailable");
});

test("exposes mounted Growth only with its launch-ready flag and own-view permission", () => {
  const context = normalizeSchoolContext(contextResponse(), session);
  const capability = getCapabilityState(context, "growth");

  assert.equal(capability.enabled, true);
  assert.equal(capability.permitted, true);
  assert.equal(capability.apiMounted, true);
  assert.equal(capability.available, true);
  assert.equal(capability.reason, null);
});

test("feature gates require the student permission before API readiness", () => {
  const context = normalizeSchoolContext(
    contextResponse({ permissions: [] }),
    session,
  );
  const capability = getCapabilityState(context, "growth");

  assert.equal(capability.enabled, true);
  assert.equal(capability.permitted, false);
  assert.equal(capability.reason, "permission-denied");
});

test("exposes mounted Drop only when its launch-ready school flag is enabled", () => {
  const context = normalizeSchoolContext(
    contextResponse({
      features: [{ key: "drop.enabled", enabled: true, launchReady: true }],
    }),
    session,
  );
  const capability = getCapabilityState(context, "drop");

  assert.equal(capability.available, true);
  assert.equal(capability.reason, null);
});

test("exposes quizzes only with the launch-ready flag and participation permission", () => {
  const allowedContext = normalizeSchoolContext(
    contextResponse({
      features: [{ key: "quiz.enabled", enabled: true, launchReady: true }],
      permissions: ["quiz:participate"],
    }),
    session,
  );
  const notReadyContext = normalizeSchoolContext(
    contextResponse({
      features: [{ key: "quiz.enabled", enabled: true, launchReady: false }],
      permissions: ["quiz:participate"],
    }),
    session,
  );

  assert.equal(getCapabilityState(allowedContext, "quizzes").available, true);
  assert.equal(
    getCapabilityState(notReadyContext, "quizzes").reason,
    "api-unavailable",
  );
});

test("gates the mounted Resources feed by participation permission without an invented flag", () => {
  const allowedContext = normalizeSchoolContext(
    contextResponse({
      features: [],
      permissions: ["resources:participate"],
    }),
    session,
  );
  const deniedContext = normalizeSchoolContext(
    contextResponse({ features: [], permissions: [] }),
    session,
  );

  const allowed = getCapabilityState(allowedContext, "resources");
  assert.equal(allowed.enabled, true);
  assert.equal(allowed.apiMounted, true);
  assert.equal(allowed.available, true);
  assert.equal(
    getCapabilityState(deniedContext, "resources").reason,
    "permission-denied",
  );
});

test("gates mounted Echo by its enabled flag and participation permission", () => {
  const allowedContext = normalizeSchoolContext(
    contextResponse({
      features: [{ key: "echo.enabled", enabled: true, launchReady: true }],
      permissions: ["echo:participate"],
    }),
    session,
  );
  const disabledContext = normalizeSchoolContext(
    contextResponse({
      features: [{ key: "echo.enabled", enabled: false, launchReady: true }],
      permissions: ["echo:participate"],
    }),
    session,
  );
  const deniedContext = normalizeSchoolContext(
    contextResponse({
      features: [{ key: "echo.enabled", enabled: true, launchReady: true }],
      permissions: [],
    }),
    session,
  );

  const allowed = getCapabilityState(allowedContext, "echo");
  assert.equal(allowed.enabled, true);
  assert.equal(allowed.apiMounted, true);
  assert.equal(allowed.available, true);
  assert.equal(
    getCapabilityState(disabledContext, "echo").reason,
    "feature-disabled",
  );
  assert.equal(
    getCapabilityState(deniedContext, "echo").reason,
    "permission-denied",
  );
});

test("gates mounted Spark by its enabled flag and participation permission", () => {
  const allowedContext = normalizeSchoolContext(
    contextResponse({
      features: [{ key: "spark.enabled", enabled: true, launchReady: true }],
      permissions: ["spark:participate"],
    }),
    session,
  );
  const disabledContext = normalizeSchoolContext(
    contextResponse({
      features: [{ key: "spark.enabled", enabled: false, launchReady: true }],
      permissions: ["spark:participate"],
    }),
    session,
  );
  const deniedContext = normalizeSchoolContext(
    contextResponse({
      features: [{ key: "spark.enabled", enabled: true, launchReady: true }],
      permissions: [],
    }),
    session,
  );

  const allowed = getCapabilityState(allowedContext, "spark");
  assert.equal(allowed.enabled, true);
  assert.equal(allowed.apiMounted, true);
  assert.equal(allowed.available, true);
  assert.equal(
    getCapabilityState(disabledContext, "spark").reason,
    "feature-disabled",
  );
  assert.equal(
    getCapabilityState(deniedContext, "spark").reason,
    "permission-denied",
  );
});

test("exposes the mounted Class Wall only when enabled and permitted", () => {
  const allowedContext = normalizeSchoolContext(
    contextResponse({
      features: [
        { key: "classWall.enabled", enabled: true, launchReady: true },
      ],
      permissions: ["wall:read"],
    }),
    session,
  );
  const disabledContext = normalizeSchoolContext(
    contextResponse({
      features: [
        { key: "classWall.enabled", enabled: false, launchReady: true },
      ],
      permissions: ["wall:read"],
    }),
    session,
  );

  const allowed = getCapabilityState(allowedContext, "walls");
  assert.equal(allowed.apiMounted, true);
  assert.equal(allowed.available, true);
  assert.equal(
    getCapabilityState(disabledContext, "walls").reason,
    "feature-disabled",
  );
});

test("fails closed on the mounted own-achievement workflow without submit permission", () => {
  const allowedContext = normalizeSchoolContext(
    contextResponse({
      features: [],
      permissions: ["achievement:submit"],
    }),
    session,
  );
  const deniedContext = normalizeSchoolContext(
    contextResponse({ features: [], permissions: [] }),
    session,
  );

  const allowed = getCapabilityState(allowedContext, "achievements");
  assert.equal(allowed.enabled, true);
  assert.equal(allowed.apiMounted, true);
  assert.equal(allowed.available, true);
  assert.equal(
    getCapabilityState(deniedContext, "achievements").reason,
    "permission-denied",
  );
});

test("gates the mounted own-student profile independently by read permission", () => {
  const allowedContext = normalizeSchoolContext(
    contextResponse({
      features: [],
      permissions: ["school:profile:read"],
    }),
    session,
  );
  const deniedContext = normalizeSchoolContext(
    contextResponse({ features: [], permissions: ["achievement:submit"] }),
    session,
  );

  const allowed = getCapabilityState(allowedContext, "profile");
  assert.equal(allowed.enabled, true);
  assert.equal(allowed.apiMounted, true);
  assert.equal(allowed.available, true);
  assert.equal(
    getCapabilityState(deniedContext, "profile").reason,
    "permission-denied",
  );
});

test("gates the mounted notification inbox by permission without a feature flag", () => {
  const allowedContext = normalizeSchoolContext(
    contextResponse({
      features: [],
      permissions: ["notifications:read"],
    }),
    session,
  );
  const deniedContext = normalizeSchoolContext(
    contextResponse({ features: [], permissions: [] }),
    session,
  );

  assert.equal(
    getCapabilityState(allowedContext, "notifications").available,
    true,
  );
  assert.equal(
    getCapabilityState(deniedContext, "notifications").reason,
    "permission-denied",
  );
});
