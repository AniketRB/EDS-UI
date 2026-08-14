import assert from "node:assert/strict";
import test from "node:test";
import {
  tenantEchoModerationFilterSchema,
  tenantEchoModerationSchema,
} from "../src/pages/Dashboard/Tenant/echo/schemas/tenantEcho.schemas.js";
import {
  buildTenantEchoFeedSearchParams,
  buildTenantEchoClassFeedSearchParams,
  buildTenantEchoModerationPayload,
  buildTenantEchoModerationSearchParams,
  canAccessTenantEcho,
  canApproveTenantEchoForSchool,
  canScanTenantEchoOverdue,
  getTenantEchoClassTeacherClasses,
  getTenantEchoScanNotice,
  projectTenantEchoFeedItem,
  projectTenantEchoModerationItem,
} from "../src/pages/Dashboard/Tenant/echo/utils/tenantEcho.utils.js";
import { API_ENDPOINTS, QUERY_KEYS } from "../src/utils/api.constants.js";
import {
  PERMISSIONS,
  ROUTE_PERMISSIONS,
} from "../src/utils/permissions.constants.js";

const classSectionId = "11111111-1111-4111-8111-111111111111";

const contextFor = (kind, enabled = true) => ({
  user: { kind },
  permissions: ["echo:moderate"],
  features: [
    { key: "echo.enabled", enabled },
    { key: "classWall.enabled", enabled: true },
    { key: "schoolWall.enabled", enabled: true },
  ],
});

test("Echo access requires an allowed staff kind, permission, and enabled feature", () => {
  for (const kind of ["TEACHER", "PRINCIPAL", "SCHOOL_ADMIN"]) {
    assert.equal(canAccessTenantEcho(contextFor(kind)), true);
  }
  assert.equal(canAccessTenantEcho(contextFor("STUDENT")), false);
  assert.equal(canAccessTenantEcho(contextFor("TEACHER", false)), false);
  assert.equal(
    canAccessTenantEcho({
      ...contextFor("TEACHER"),
      permissions: [],
    }),
    false,
  );
  assert.equal(canScanTenantEchoOverdue(contextFor("TEACHER")), false);
  assert.equal(canScanTenantEchoOverdue(contextFor("PRINCIPAL")), true);
  assert.equal(canApproveTenantEchoForSchool(contextFor("PRINCIPAL")), true);
  assert.equal(canApproveTenantEchoForSchool(contextFor("SCHOOL_ADMIN")), true);
});

test("only current Class Teacher rows become moderation action classes", () => {
  const classes = [
    { id: "class-teacher", roles: ["CLASS_TEACHER"] },
    { id: "co-teacher", roles: ["CO_TEACHER"] },
    { id: "subject-only", roles: [], subjects: [{ id: "subject" }] },
  ];
  assert.deepEqual(
    getTenantEchoClassTeacherClasses(classes).map((item) => item.id),
    ["class-teacher"],
  );
});

test("Echo queries are bounded metadata filters with no text search", () => {
  assert.equal(
    buildTenantEchoFeedSearchParams({ page: 2, limit: 20 }),
    "page=2&limit=20",
  );
  assert.equal(
    buildTenantEchoClassFeedSearchParams({
      page: 2,
      limit: 20,
      classSectionId,
    }),
    `page=2&limit=20&classSectionId=${classSectionId}`,
  );
  assert.equal(
    buildTenantEchoModerationSearchParams({
      page: 1,
      limit: 20,
      state: "PENDING",
      classSectionId,
      overdueOnly: true,
    }),
    `page=1&limit=20&state=PENDING&overdueOnly=true&classSectionId=${classSectionId}`,
  );
  assert.equal(
    tenantEchoModerationFilterSchema.safeParse({
      state: "PENDING",
      classSectionId: "",
      overdueOnly: false,
      search: "private reflection",
    }).success,
    false,
  );
});

test("moderation payloads expose only promote or remarked discard", () => {
  assert.deepEqual(
    buildTenantEchoModerationPayload({
      action: "PROMOTE_TO_WALL",
      reason: "OTHER",
    }),
    { moderation: { action: "PROMOTE_TO_WALL" } },
  );
  assert.equal(
    tenantEchoModerationSchema.safeParse({
      action: "ACKNOWLEDGE",
      reason: "OTHER",
    }).success,
    false,
  );
  assert.deepEqual(
    buildTenantEchoModerationPayload({
      action: "ARCHIVE",
      reason: "NEEDS_SUPPORT",
      remark: "Arrange a private supportive follow-up.",
    }),
    {
      moderation: {
        action: "ARCHIVE",
        reason: "NEEDS_SUPPORT",
        remark: "Arrange a private supportive follow-up.",
      },
    },
  );
  assert.equal(
    tenantEchoModerationSchema.safeParse({
      action: "ARCHIVE",
      reason: "NEEDS_SUPPORT",
      remark: "",
    }).success,
    false,
  );
  assert.equal(
    tenantEchoModerationSchema.safeParse({
      action: "APPROVE",
      reason: "OTHER",
    }).success,
    false,
  );
  assert.equal(
    tenantEchoModerationSchema.safeParse({
      action: "REJECT",
      reason: "OTHER",
    }).success,
    false,
  );
  const payload = buildTenantEchoModerationPayload({
    action: "PROMOTE_TO_WALL",
    reason: "OTHER",
  }).moderation;
  assert.equal(payload.publicWall, undefined);
  assert.equal(payload.consent, undefined);
  assert.equal(payload.featured, undefined);
});

test("feed and moderation projections discard internal identity and visibility fields", () => {
  const raw = {
    id: "echo-1",
    text: "A named reflection that is safe for the intended projection.",
    status: "PENDING",
    moderationRemark: "Private staff context",
    conductBonus: 0,
    schoolWideVisible: false,
    moderatedByUserId: "private-actor",
    createdAt: "2030-01-01T00:00:00.000Z",
    student: {
      admissionNo: "PRIVATE-ADMISSION",
      user: { fullName: "Student One", email: "private@example.edu" },
    },
    classSection: { id: classSectionId, displayName: "Grade 9 · A" },
    overdue: true,
  };
  const feed = projectTenantEchoFeedItem(raw);
  const moderation = projectTenantEchoModerationItem(raw);
  assert.equal(feed.student.fullName, "Student One");
  assert.equal(feed.student.email, undefined);
  assert.equal(moderation.student.admissionNo, undefined);
  assert.equal(moderation.moderatedByUserId, undefined);
  assert.equal(moderation.schoolWideVisible, undefined);
  assert.equal(moderation.moderationRemark, "Private staff context");
});

test("Echo endpoints, query keys, route permission, and scan notice are canonical", () => {
  assert.equal(API_ENDPOINTS.SCHOOL.ECHO_FEED, "/school/echo/feed");
  assert.equal(API_ENDPOINTS.SCHOOL.ECHO_CLASS_FEED, "/school/echo/class-feed");
  assert.equal(
    API_ENDPOINTS.SCHOOL.ECHO_SCHOOL_MODERATION,
    "/school/echo/school-moderation",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.ECHO_PUBLISH_SCHOOL("echo/value"),
    "/school/echo/echo%2Fvalue/publish-school",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.ECHO_MODERATE("echo/value"),
    "/school/echo/echo%2Fvalue/moderate",
  );
  assert.deepEqual(QUERY_KEYS.TENANT.ECHO_MODERATION, [
    "tenant-echo-moderation",
  ]);
  assert.equal(PERMISSIONS.MODERATE_TENANT_ECHO, "echo:moderate");
  assert.equal(ROUTE_PERMISSIONS["/dashboard/tenant/echo"], "echo:moderate");
  assert.deepEqual(
    getTenantEchoScanNotice({
      examinedCount: 2,
      createdCount: 1,
      replayCount: 1,
    }),
    {
      title: "Overdue scan completed",
      message:
        "2 overdue items were examined; 1 administrator alert was created and 1 already existed.",
    },
  );
});
