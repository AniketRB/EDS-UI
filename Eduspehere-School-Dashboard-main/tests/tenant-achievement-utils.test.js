import assert from "node:assert/strict";
import test from "node:test";
import {
  tenantAchievementReviewSchema,
  tenantAchievementSubmissionSchema,
} from "../src/pages/Dashboard/Tenant/achievements/schemas/tenantAchievements.schemas.js";
import {
  buildTenantAchievementReviewPayload,
  buildTenantAchievementSubmissionPayload,
  buildTenantAchievementVerificationSearchParams,
  canEnterTenantAchievements,
  canReviewTenantAchievement,
  canSubmitTenantAchievement,
  getTenantAchievementClassTeacherClasses,
  getTenantAchievementFingerprint,
  getTenantAchievementVisibleQueueItems,
  hasTenantAchievementAuthority,
  projectTenantAchievement,
} from "../src/pages/Dashboard/Tenant/achievements/utils/tenantAchievements.utils.js";
import { API_ENDPOINTS, QUERY_KEYS } from "../src/utils/api.constants.js";
import {
  PERMISSIONS,
  ROUTE_PERMISSIONS,
} from "../src/utils/permissions.constants.js";

const classSectionId = "11111111-1111-4111-8111-111111111111";
const studentUserId = "22222222-2222-4222-8222-222222222222";
const teacherUserId = "33333333-3333-4333-8333-333333333333";
const categoryId = "44444444-4444-4444-8444-444444444444";

const contextFor = (kind, permissions = ["achievement:verify"]) => ({
  user: { id: teacherUserId, kind },
  permissions,
});

test("Achievement entry fails closed for non-Class Teachers", () => {
  const classTeacherClasses = [
    { id: classSectionId, roles: ["CLASS_TEACHER"] },
  ];
  const teacher = contextFor("TEACHER");

  assert.equal(hasTenantAchievementAuthority(teacher), true);
  assert.equal(
    canEnterTenantAchievements(teacher, classTeacherClasses, true),
    true,
  );
  assert.equal(canEnterTenantAchievements(teacher, [], true), false);
  assert.equal(
    canEnterTenantAchievements(teacher, classTeacherClasses, false),
    false,
  );
  assert.equal(
    canEnterTenantAchievements(contextFor("SCHOOL_ADMIN"), [], false),
    true,
  );
  assert.equal(hasTenantAchievementAuthority(contextFor("STUDENT")), false);
  assert.equal(hasTenantAchievementAuthority(contextFor("TEACHER", [])), false);
});

test("only current Class Teacher mappings become Achievement action classes", () => {
  const classes = [
    { id: "class-teacher", roles: ["CLASS_TEACHER"] },
    { id: "co-teacher", roles: ["CO_TEACHER"] },
    { id: "subject-only", roles: [], subjects: [{ id: "subject" }] },
  ];

  assert.deepEqual(
    getTenantAchievementClassTeacherClasses(classes).map((item) => item.id),
    ["class-teacher"],
  );
});

test("submission payload is evidence-backed, scoped by the server, and retry-stable", () => {
  const values = {
    classSectionId,
    studentUserId,
    title: "  District science fair winner  ",
    categoryId,
    description: "  Built a water-quality sensor.  ",
    evidenceAssetId: classSectionId,
  };
  const payload = buildTenantAchievementSubmissionPayload(values);

  assert.deepEqual(payload, {
    achievement: {
      studentUserId,
      title: "District science fair winner",
      categoryId,
      description: "Built a water-quality sensor.",
      evidenceAssetId: classSectionId,
    },
  });
  assert.equal(payload.achievement.classSectionId, undefined);
  assert.equal(payload.achievement.schoolId, undefined);
  assert.equal(payload.achievement.status, undefined);
  assert.equal(
    getTenantAchievementFingerprint(payload),
    getTenantAchievementFingerprint(
      buildTenantAchievementSubmissionPayload(values),
    ),
  );
  assert.equal(
    tenantAchievementSubmissionSchema.safeParse({
      ...values,
      evidenceAssetId: "not-a-uuid",
    }).success,
    false,
  );
  assert.equal(
    tenantAchievementSubmissionSchema.safeParse({
      ...values,
      schoolId: classSectionId,
    }).success,
    false,
  );
  assert.equal(
    canSubmitTenantAchievement(
      contextFor("TEACHER", ["achievement:verify", "achievement:submit"]),
    ),
    true,
  );
  assert.equal(canSubmitTenantAchievement(contextFor("SCHOOL_ADMIN")), false);
});

test("review payloads expose only approve or a canonical tagged decline", () => {
  assert.deepEqual(
    buildTenantAchievementReviewPayload({
      action: "APPROVE",
      reason: "OTHER",
      awardedPoints: 14,
    }),
    { review: { action: "APPROVE", awardedPoints: 14 } },
  );
  assert.deepEqual(
    buildTenantAchievementReviewPayload({
      action: "DECLINE",
      reason: "INSUFFICIENT_EVIDENCE",
    }),
    {
      review: {
        action: "DECLINE",
        reason: "INSUFFICIENT_EVIDENCE",
      },
    },
  );
  assert.equal(
    tenantAchievementReviewSchema.safeParse({
      action: "DECLINE",
      reason: "FREE_FORM_REASON",
    }).success,
    false,
  );
  assert.equal(
    tenantAchievementReviewSchema.safeParse({
      action: "DELETE",
      reason: "OTHER",
    }).success,
    false,
  );
});

test("review authority enforces assignment, admin status, and independent co-sign", () => {
  const assignedClassIds = new Set([classSectionId]);
  const submitted = {
    status: "SUBMITTED",
    classSection: { id: classSectionId },
    verifiedByUserId: null,
  };
  const guarded = {
    ...submitted,
    status: "NEEDS_SECOND_APPROVAL",
    verifiedByUserId: teacherUserId,
  };

  assert.equal(
    canReviewTenantAchievement(
      submitted,
      contextFor("TEACHER"),
      assignedClassIds,
    ),
    true,
  );
  assert.equal(
    canReviewTenantAchievement(submitted, contextFor("TEACHER"), new Set()),
    false,
  );
  assert.equal(
    canReviewTenantAchievement(
      guarded,
      contextFor("TEACHER"),
      assignedClassIds,
    ),
    false,
  );
  assert.equal(
    canReviewTenantAchievement(
      guarded,
      {
        ...contextFor("TEACHER"),
        user: { id: "independent", kind: "TEACHER" },
      },
      assignedClassIds,
    ),
    true,
  );
  assert.equal(
    canReviewTenantAchievement(
      submitted,
      contextFor("SCHOOL_ADMIN"),
      new Set(),
    ),
    false,
  );
  assert.equal(
    canReviewTenantAchievement(guarded, contextFor("PRINCIPAL"), new Set()),
    true,
  );
  assert.deepEqual(
    getTenantAchievementVisibleQueueItems(
      [submitted, guarded],
      contextFor("SCHOOL_ADMIN"),
      new Set(),
    ),
    [guarded],
  );
  assert.deepEqual(
    getTenantAchievementVisibleQueueItems(
      [submitted, { ...submitted, classSection: { id: "other-class" } }],
      contextFor("TEACHER"),
      assignedClassIds,
    ),
    [submitted],
  );
});

test("verification projection, filters, endpoints, and route gate are canonical", () => {
  const projected = projectTenantAchievement({
    id: "achievement-1",
    title: "Science fair",
    category: "Academic",
    evidenceUrl: "javascript:alert(1)",
    status: "SUBMITTED",
    student: {
      admissionNo: "A-101",
      user: { fullName: "Student One", email: "private@example.edu" },
    },
    classSection: { id: classSectionId, displayName: "Grade 9 A" },
    submittedBy: {
      fullName: "Teacher One",
      kind: "TEACHER",
      email: "private-teacher@example.edu",
    },
    verifiedBy: { user: { id: teacherUserId, email: "private@example.edu" } },
    internalScore: 99,
  });

  assert.equal(projected.evidenceUrl, null);
  assert.equal(projected.student.email, undefined);
  assert.equal(projected.submittedBy.email, undefined);
  assert.equal(projected.internalScore, undefined);
  assert.equal(projected.verifiedByUserId, teacherUserId);
  assert.equal(
    buildTenantAchievementVerificationSearchParams({
      page: 2,
      limit: 20,
      status: "SUBMITTED",
      classSectionId,
    }),
    `page=2&limit=20&status=SUBMITTED&classSectionId=${classSectionId}`,
  );
  assert.equal(API_ENDPOINTS.SCHOOL.ACHIEVEMENTS, "/school/achievements");
  assert.equal(
    API_ENDPOINTS.SCHOOL.ACHIEVEMENT_VERIFICATION,
    "/school/achievements/verification",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.ACHIEVEMENT_REVIEW("achievement/value"),
    "/school/achievements/achievement%2Fvalue/review",
  );
  assert.deepEqual(QUERY_KEYS.TENANT.ACHIEVEMENT_VERIFICATION, [
    "tenant-achievement-verification",
  ]);
  assert.equal(PERMISSIONS.VERIFY_TENANT_ACHIEVEMENTS, "achievement:verify");
  assert.equal(PERMISSIONS.SUBMIT_TENANT_ACHIEVEMENTS, "achievement:submit");
  assert.equal(
    ROUTE_PERMISSIONS["/dashboard/tenant/achievements"],
    "achievement:verify",
  );
});
