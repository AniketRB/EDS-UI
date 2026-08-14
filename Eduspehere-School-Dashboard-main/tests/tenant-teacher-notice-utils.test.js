import assert from "node:assert/strict";
import test from "node:test";
import { tenantTeacherNoticeFormSchema } from "../src/pages/Dashboard/Tenant/notifications/schemas/tenantTeacherNotice.schemas.js";
import {
  buildTenantTeacherNoticePayload,
  canComposeTenantTeacherNotice,
  getCurrentTenantTeachingClasses,
  getTenantTeacherNoticeCreatedNotice,
  getTenantTeacherNoticeFingerprint,
  hasTenantTeacherNoticeComposeAccess,
} from "../src/pages/Dashboard/Tenant/notifications/utils/tenantTeacherNotice.utils.js";
import { API_ENDPOINTS } from "../src/utils/api.constants.js";
import { PERMISSIONS } from "../src/utils/permissions.constants.js";

const classSectionId = "d2a114cf-54e4-4a74-866e-c46da9945872";
const studentA = "ad9c84c2-6c19-49d3-86db-ddd4df053f3f";
const studentB = "6caa8f8b-8aa1-4d7e-a0b4-46738cc839ce";

const base = {
  targetType: "WHOLE_CLASS",
  classSectionId,
  studentUserIds: [],
  subject: "Science workbook reminder",
  urgent: false,
  body: "Bring the completed workbook tomorrow.",
};

test("teacher notice form validates all three explicit audience shapes", () => {
  assert.equal(tenantTeacherNoticeFormSchema.safeParse(base).success, true);
  assert.equal(
    tenantTeacherNoticeFormSchema.safeParse({
      ...base,
      targetType: "INDIVIDUAL_STUDENTS",
      studentUserIds: [studentA],
    }).success,
    true,
  );
  assert.equal(
    tenantTeacherNoticeFormSchema.safeParse({
      ...base,
      targetType: "ALL_MY_CLASSES",
      classSectionId: "",
    }).success,
    true,
  );

  const invalid = [
    { ...base, classSectionId: "" },
    {
      ...base,
      targetType: "INDIVIDUAL_STUDENTS",
      studentUserIds: [],
    },
    { ...base, targetType: "ALL_MY_CLASSES" },
    { ...base, studentUserIds: [studentA] },
    {
      ...base,
      targetType: "INDIVIDUAL_STUDENTS",
      studentUserIds: [studentA, studentA],
    },
    { ...base, subject: `Unsafe${String.fromCharCode(0)}subject` },
    { ...base, schoolId: classSectionId },
    { ...base, teacherUserId: studentA },
  ];
  invalid.forEach((values) => {
    assert.equal(
      tenantTeacherNoticeFormSchema.safeParse(values).success,
      false,
    );
  });
});

test("teacher notice payload is exact, normalized, and fingerprint-stable", () => {
  const values = {
    ...base,
    targetType: "INDIVIDUAL_STUDENTS",
    studentUserIds: [studentB, studentA],
    subject: "  Portfolio follow-up  ",
    urgent: true,
    body: "  Please bring your portfolio.  ",
  };
  const payload = buildTenantTeacherNoticePayload(values);
  assert.deepEqual(payload, {
    notice: {
      targetType: "INDIVIDUAL_STUDENTS",
      classSectionId,
      studentUserIds: [studentB, studentA].sort(),
      subject: "Portfolio follow-up",
      urgent: true,
      body: "Please bring your portfolio.",
    },
  });
  assert.equal(payload.notice.schoolId, undefined);
  assert.equal(payload.notice.teacherUserId, undefined);
  assert.equal(
    getTenantTeacherNoticeFingerprint(payload),
    getTenantTeacherNoticeFingerprint({
      notice: { ...payload.notice, studentUserIds: [studentA, studentB] },
    }),
  );

  const allClasses = buildTenantTeacherNoticePayload({
    ...base,
    targetType: "ALL_MY_CLASSES",
    classSectionId: "",
  });
  assert.equal(allClasses.notice.classSectionId, undefined);
  assert.deepEqual(allClasses.notice.studentUserIds, []);
});

test("compose controls require Teacher permission and stay disabled in Viewing As", () => {
  const teacherContext = {
    user: { kind: "TEACHER" },
    permissions: [PERMISSIONS.COMPOSE_TENANT_NOTIFICATIONS],
  };
  assert.equal(hasTenantTeacherNoticeComposeAccess(teacherContext), true);
  assert.equal(canComposeTenantTeacherNotice(teacherContext, false), true);
  assert.equal(canComposeTenantTeacherNotice(teacherContext, true), false);
  assert.equal(
    hasTenantTeacherNoticeComposeAccess({
      ...teacherContext,
      user: { kind: "PRINCIPAL" },
    }),
    false,
  );
  assert.equal(
    hasTenantTeacherNoticeComposeAccess({
      user: { kind: "TEACHER" },
      permissions: [PERMISSIONS.VIEW_TENANT_NOTIFICATIONS],
    }),
    false,
  );
});

test("teacher notice reachability and teaching options use the bounded contract", () => {
  assert.equal(
    API_ENDPOINTS.SCHOOL.TEACHER_NOTICES,
    "/school/notifications/notices",
  );
  assert.equal(
    PERMISSIONS.COMPOSE_TENANT_NOTIFICATIONS,
    "notifications:compose",
  );
  const classes = getCurrentTenantTeachingClasses([
    {
      id: classSectionId,
      isActive: true,
      academicYear: { isCurrent: true },
    },
    {
      id: "c028771e-9d62-4c7e-8ed7-90cd04743f14",
      isActive: true,
      academicYear: { isCurrent: false },
    },
    {
      id: "d12c1098-4c8a-4086-bdc7-ec53576aa79c",
      isActive: false,
      academicYear: { isCurrent: true },
    },
  ]);
  assert.deepEqual(
    classes.map(({ id }) => id),
    [classSectionId],
  );
  assert.deepEqual(
    getTenantTeacherNoticeCreatedNotice({
      notice: { recipientCount: 2 },
      idempotentReplay: true,
    }),
    {
      title: "Notice already sent",
      message: "2 current students received this notification.",
    },
  );
});
