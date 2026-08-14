import assert from "node:assert/strict";
import test from "node:test";
import { minimalSchoolSchema } from "../src/pages/Dashboard/SystemAdmin/Schools/schemas/school.schemas.js";
import { API_ENDPOINTS } from "../src/utils/api.constants.js";
import {
  createIdempotencyKeyManager,
  idempotencyRequestConfig,
} from "../src/pages/Dashboard/SystemAdmin/Schools/utils/idempotency.utils.js";
import { inviteSchoolUserSchema } from "../src/pages/Dashboard/SystemAdmin/Schools/workspace/users/schemas/schoolUsers.schemas.js";
import {
  getCredentialDeliveryNotice,
  getSchoolUserInitials,
  normalizeSchoolUserDirectoryKind,
  schoolUserDirectoryKinds,
} from "../src/pages/Dashboard/SystemAdmin/Schools/workspace/users/utils/schoolUsers.utils.js";
import {
  academicYearSchema,
  classSectionSchema,
} from "../src/pages/Dashboard/SystemAdmin/Schools/workspace/academic/schemas/academicSetup.schemas.js";
import { getAcademicSetupPrerequisites } from "../src/pages/Dashboard/SystemAdmin/Schools/workspace/academic/utils/academicSetup.utils.js";
import {
  createConfigurationValuesFormSchema,
  createFeatureFlagsFormSchema,
  growthWeightsFormSchema,
} from "../src/pages/Dashboard/SystemAdmin/Schools/workspace/configuration/schemas/configuration.schemas.js";
import {
  buildChangedConfigurationValues,
  buildChangedFeatures,
  canSetFeatureEnabled,
  filterRemovedFeatures,
  getConfigurationErrorMessage,
  isConfigurationValueRedacted,
  splitConfigurationValues,
} from "../src/pages/Dashboard/SystemAdmin/Schools/workspace/configuration/utils/configuration.utils.js";
import { forcedPasswordChangeSchema } from "../src/pages/Auth/FirstLogin/schemas/forcedPasswordChange.schemas.js";
import {
  buildPasswordChangePayload,
  isPasswordChangeConfirmed,
} from "../src/pages/Auth/FirstLogin/utils/passwordChange.utils.js";
import {
  extractSafeSessionPayload,
  isAcceptedStaffSession,
  isStudentSession,
  requiresForcedPasswordChange,
  validateCompletedPasswordChangeSession,
} from "../src/pages/Auth/utils/session.utils.js";
import {
  getFeatureReadiness,
  validateTenantContext,
} from "../src/pages/Dashboard/Tenant/utils/tenantContext.utils.js";
import { createTenantInvitationFormSchema } from "../src/pages/Dashboard/Tenant/users/schemas/tenantUsers.schemas.js";
import {
  buildTenantInvitationPayload,
  getTenantInvitationFingerprint,
  getTenantInvitationKinds,
} from "../src/pages/Dashboard/Tenant/users/utils/tenantUsers.utils.js";
import { createTenantDropTransitionSchema } from "../src/pages/Dashboard/Tenant/drop/schemas/tenantDrop.schemas.js";
import {
  buildTenantDropSearchParams,
  buildTenantDropUpdatePayload,
  canManageTenantDrop,
  getTenantDropConfirmation,
  getTenantDropTransitions,
} from "../src/pages/Dashboard/Tenant/drop/utils/tenantDrop.utils.js";
import { tenantSchoolProfileSchema } from "../src/pages/Dashboard/Tenant/profile/schemas/tenantSchoolProfile.schemas.js";
import { buildTenantSchoolProfilePayload } from "../src/pages/Dashboard/Tenant/profile/utils/tenantSchoolProfile.utils.js";
import { buildTenantNotificationSearchParams } from "../src/pages/Dashboard/Tenant/notifications/utils/tenantNotifications.utils.js";
import { tenantAuditFilterSchema } from "../src/pages/Dashboard/Tenant/audit/schemas/tenantAudit.schemas.js";
import {
  buildTenantAuditSearchParams,
  defensivelyRedactAuditValue,
  getTenantAuditVisibility,
} from "../src/pages/Dashboard/Tenant/audit/utils/tenantAudit.utils.js";
import {
  tenantEnrollmentFormSchema,
  tenantEnrollmentMovementFormSchema,
  tenantSubjectTeacherMappingFormSchema,
  tenantTeacherAssignmentFormSchema,
} from "../src/pages/Dashboard/Tenant/academic/relationships/schemas/academicRelationships.schemas.js";
import {
  buildTenantEnrollmentMovementPayload,
  buildTenantEnrollmentPayload,
  buildTenantSubjectTeacherMappingPayload,
  buildTenantTeacherAssignmentPayload,
} from "../src/pages/Dashboard/Tenant/academic/relationships/utils/academicRelationships.utils.js";
import {
  ownWorkUpdateFilterSchema,
  sharedWorkUpdateFilterSchema,
  tenantWorkUpdateFormSchema,
} from "../src/pages/Dashboard/Tenant/work-updates/schemas/tenantWorkUpdates.schemas.js";
import {
  buildTenantWorkUpdatePayload,
  buildTenantWorkUpdateSearchParams,
  getTenantWorkUpdateMode,
  tenantWorkUpdateModes,
} from "../src/pages/Dashboard/Tenant/work-updates/utils/tenantWorkUpdates.utils.js";
import {
  tenantAnnouncementFilterSchema,
  tenantAnnouncementFormSchema,
} from "../src/pages/Dashboard/Tenant/announcements/schemas/tenantAnnouncements.schemas.js";
import {
  buildTenantAnnouncementPayload,
  buildTenantAnnouncementSearchParams,
  getTenantAnnouncementFingerprint,
  projectTenantAnnouncement,
} from "../src/pages/Dashboard/Tenant/announcements/utils/tenantAnnouncements.utils.js";

test("school creation accepts only a trimmed school name", () => {
  assert.deepEqual(minimalSchoolSchema.parse({ name: "  Sunrise School  " }), {
    name: "Sunrise School",
  });
  assert.equal(minimalSchoolSchema.safeParse({ name: " " }).success, false);
});

test("idempotency keys persist for a retry and rotate after change or success", () => {
  let sequence = 0;
  const manager = createIdempotencyKeyManager(() => `key-${++sequence}`);

  assert.equal(manager.get("same-payload"), "key-1");
  assert.equal(manager.get("same-payload"), "key-1");
  assert.equal(manager.get("changed-payload"), "key-2");
  manager.reset();
  assert.equal(manager.get("changed-payload"), "key-3");
  assert.deepEqual(idempotencyRequestConfig("key-3"), {
    headers: { "Idempotency-Key": "key-3" },
  });
});

test("school leader invitations accept only supported safe fields", () => {
  assert.deepEqual(
    inviteSchoolUserSchema.parse({
      fullName: "  Ananya Sharma  ",
      email: "ananya@school.example",
      kind: "PRINCIPAL",
    }),
    {
      fullName: "Ananya Sharma",
      email: "ananya@school.example",
      kind: "PRINCIPAL",
    },
  );

  assert.equal(
    inviteSchoolUserSchema.safeParse({
      fullName: "Ananya Sharma",
      email: "ananya@school.example",
      kind: "TEACHER",
    }).success,
    false,
  );
  assert.equal(
    inviteSchoolUserSchema.safeParse({
      fullName: "Ananya Sharma",
      email: "ananya@school.example",
      kind: "SCHOOL_ADMIN",
      password: "must-not-be-accepted",
    }).success,
    false,
  );
});

test("school directory uses separate canonical actor workspaces", () => {
  assert.deepEqual(schoolUserDirectoryKinds, [
    "PRINCIPAL",
    "SCHOOL_ADMIN",
    "TEACHER",
    "STUDENT",
  ]);
  assert.equal(normalizeSchoolUserDirectoryKind("TEACHER"), "TEACHER");
  assert.equal(normalizeSchoolUserDirectoryKind("ALL"), "PRINCIPAL");
  assert.equal(getSchoolUserInitials("Kavya Joshi"), "KJ");
  assert.equal(getSchoolUserInitials("Kavya"), "K");
});

test("credential delivery results produce honest queued, pending, and failed states", () => {
  assert.equal(
    getCredentialDeliveryNotice({ credentialDelivery: { state: "QUEUED" } })
      .variant,
    "success",
  );
  assert.equal(
    getCredentialDeliveryNotice({ credentialDelivery: { state: "PENDING" } })
      .variant,
    "pending",
  );
  assert.equal(
    getCredentialDeliveryNotice({ credentialDelivery: { state: "FAILED" } })
      .variant,
    "destructive",
  );
});

test("academic year validation mirrors the strict calendar contract", () => {
  const parsed = academicYearSchema.parse({
    name: "  2026-27  ",
    startsOn: "2026-04-01",
    endsOn: "2027-03-31",
    isCurrent: true,
    terms: [
      {
        name: "Term 1",
        startsOn: "2026-04-01",
        endsOn: "2026-09-30",
        sortOrder: "1",
      },
    ],
  });

  assert.equal(parsed.name, "2026-27");
  assert.equal(parsed.terms[0].sortOrder, 1);
  assert.equal(
    academicYearSchema.safeParse({
      ...parsed,
      terms: [
        {
          name: "Outside year",
          startsOn: "2026-03-01",
          endsOn: "2026-04-30",
          sortOrder: 1,
        },
      ],
    }).success,
    false,
  );
  assert.equal(
    academicYearSchema.safeParse({ ...parsed, deleteExisting: true }).success,
    false,
  );
});

test("academic year editing preserves term identity and uses tenant-scoped endpoints", () => {
  const termId = "f1902c1d-7c4d-4b90-99ff-2cb43e0b62b0";
  const parsed = academicYearSchema.parse({
    name: "2026-27",
    startsOn: "2026-04-01",
    endsOn: "2027-03-31",
    isCurrent: true,
    terms: [
      {
        id: termId,
        name: "Term 1",
        startsOn: "2026-04-01",
        endsOn: "2026-09-30",
        sortOrder: 1,
      },
    ],
  });

  assert.equal(parsed.terms[0].id, termId);
  assert.equal(
    API_ENDPOINTS.SCHOOL.ACADEMIC_YEAR(termId),
    `/school/academic-setup/academic-years/${termId}`,
  );
  assert.equal(
    API_ENDPOINTS.ONBOARDING.SCHOOL_ACADEMIC_YEAR("school/id", termId),
    `/onboarding/schools/school%2Fid/academic-setup/academic-years/${termId}`,
  );
});

test("academic dependencies require tenant-owned setup records before composition", () => {
  const empty = getAcademicSetupPrerequisites({});
  assert.equal(empty.classSections.ready, false);
  assert.deepEqual(empty.classSections.missing, [
    "an unlocked academic year",
    "a grade level",
    "a section",
  ]);
  assert.equal(empty.classSubjects.ready, false);

  const locked = getAcademicSetupPrerequisites({
    classSections: [{ id: "class", academicYear: { isLocked: true } }],
    subjects: [{ id: "subject" }],
  });
  assert.equal(locked.classSubjects.ready, false);

  const ready = getAcademicSetupPrerequisites({
    academicYears: [{ id: "year", isLocked: false }],
    gradeLevels: [{ id: "grade" }],
    sections: [{ id: "section" }],
    classSections: [{ id: "class" }],
    subjects: [{ id: "subject" }],
  });
  assert.equal(ready.classSections.ready, true);
  assert.equal(ready.classSubjects.ready, true);
  assert.equal(
    classSectionSchema.safeParse({
      academicYearId: "not-a-uuid",
      gradeLevelId: "not-a-uuid",
      sectionId: "not-a-uuid",
    }).success,
    false,
  );
});

test("configuration validation is typed and Growth weights remain atomic", () => {
  const definitions = [
    { key: "cycle", valueType: "NUMBER", editable: true },
    { key: "enabled", valueType: "BOOLEAN", editable: true },
  ];
  const schema = createConfigurationValuesFormSchema(definitions);
  assert.equal(
    schema.safeParse({
      values: [
        { key: "cycle", value: 15 },
        { key: "enabled", value: false },
      ],
    }).success,
    true,
  );
  assert.equal(
    schema.safeParse({ values: [{ key: "cycle", value: "15" }] }).success,
    false,
  );

  const weights = {
    values: [
      { key: "growth.weights.academic", value: 0.35 },
      { key: "growth.weights.engagement", value: 0.3 },
      { key: "growth.weights.conduct", value: 0.2 },
      { key: "growth.weights.participation", value: 0.15 },
    ],
  };
  assert.equal(growthWeightsFormSchema.safeParse(weights).success, true);
  assert.equal(
    growthWeightsFormSchema.safeParse({
      values: weights.values.map((item, index) =>
        index === 0 ? { ...item, value: 0.4 } : item,
      ),
    }).success,
    false,
  );
});

test("removed parent features stay hidden from configuration controls", () => {
  assert.deepEqual(
    filterRemovedFeatures([
      { key: "growth.enabled" },
      { key: "parentLinks.enabled" },
    ]),
    [{ key: "growth.enabled" }],
  );
});

test("configuration patches include only dirty values and never bypass launch gates", () => {
  const values = [
    { key: "first", value: 1 },
    { key: "second", value: 2 },
  ];
  assert.deepEqual(
    buildChangedConfigurationValues(values, [{}, { value: true }]),
    [{ key: "second", value: 2 }],
  );

  const gatedFeature = {
    key: "drop.enabled",
    enabled: false,
    launchReady: false,
    config: { mode: "privacy" },
  };
  const featureSchema = createFeatureFlagsFormSchema([gatedFeature]);
  assert.equal(
    featureSchema.safeParse({
      features: [
        { key: gatedFeature.key, enabled: true, config: gatedFeature.config },
      ],
    }).success,
    false,
  );
  assert.equal(canSetFeatureEnabled(gatedFeature, true), false);
  assert.equal(
    canSetFeatureEnabled({ ...gatedFeature, enabled: true }, false),
    true,
  );
  const setupBlockedFeature = {
    key: "spark.enabled",
    enabled: false,
    launchReady: true,
    dataReady: false,
    canEnable: false,
  };
  assert.equal(canSetFeatureEnabled(setupBlockedFeature, true), false);
  assert.equal(
    createFeatureFlagsFormSchema([setupBlockedFeature]).safeParse({
      features: [{ key: setupBlockedFeature.key, enabled: true }],
    }).success,
    false,
  );
  assert.equal(
    canSetFeatureEnabled(
      { ...setupBlockedFeature, dataReady: true, canEnable: true },
      true,
    ),
    true,
  );
  assert.deepEqual(
    buildChangedFeatures(
      [{ key: gatedFeature.key, enabled: false, config: gatedFeature.config }],
      [{ enabled: true }],
    ),
    [{ key: gatedFeature.key, enabled: false, config: gatedFeature.config }],
  );

  const grouped = splitConfigurationValues([
    { key: "growth.weights.academic" },
    { key: "registration.inviteOnly.enabled" },
  ]);
  assert.equal(grouped.growthWeights.length, 1);
  assert.equal(grouped.groups[0].id, "registration");

  assert.equal(
    getConfigurationErrorMessage({
      message:
        "Invalid `prisma.auditLog.create()` invocation: Error creating UUID",
    }),
    "The configuration could not be saved. Refresh the page and try again.",
  );
  assert.equal(
    getConfigurationErrorMessage({
      message: "Feature setup is incomplete for spark.enabled",
    }),
    "Feature setup is incomplete for spark.enabled",
  );
});

test("first-login password validation is strict and sends only backend fields", () => {
  const values = {
    currentPassword: "Temporary-Password1!",
    newPassword: "Replacement-Password2!",
    confirmPassword: "Replacement-Password2!",
  };
  assert.equal(forcedPasswordChangeSchema.safeParse(values).success, true);
  assert.deepEqual(buildPasswordChangePayload(values), {
    currentPassword: values.currentPassword,
    newPassword: values.newPassword,
  });
  assert.equal(
    forcedPasswordChangeSchema.safeParse({
      ...values,
      newPassword: "weak-password",
      confirmPassword: "weak-password",
    }).success,
    false,
  );
  assert.equal(
    forcedPasswordChangeSchema.safeParse({
      ...values,
      newPassword: values.currentPassword,
      confirmPassword: values.currentPassword,
    }).success,
    false,
  );
  assert.equal(
    forcedPasswordChangeSchema.safeParse({
      ...values,
      confirmPassword: "Different-Password3!",
    }).success,
    false,
  );
  assert.equal(
    forcedPasswordChangeSchema.safeParse({ ...values, cachedPassword: true })
      .success,
    false,
  );
});

test("auth handling accepts only the safe staff payload and rejects students", () => {
  const payload = {
    id: "staff-1",
    schoolId: "school-1",
    kind: "PRINCIPAL",
    mustChangePassword: true,
  };
  assert.deepEqual(
    extractSafeSessionPayload({
      success: true,
      data: {
        payload,
        user: { id: "unsafe-user-record", passwordHash: "must-not-be-used" },
      },
    }),
    payload,
  );
  assert.deepEqual(
    extractSafeSessionPayload({
      data: { success: true, data: { payload } },
    }),
    payload,
  );
  assert.equal(
    extractSafeSessionPayload({ success: true, data: { user: payload } }),
    null,
  );
  assert.equal(isAcceptedStaffSession(payload), true);
  assert.equal(requiresForcedPasswordChange(payload), true);
  assert.equal(
    isAcceptedStaffSession({ id: "admin", kind: "SystemAdmin" }),
    true,
  );
  assert.equal(
    isAcceptedStaffSession({ id: "student", kind: "STUDENT" }),
    false,
  );
  assert.equal(isStudentSession({ id: "student", kind: "STUDENT" }), true);
});

test("password completion continues only after one confirmed, same-identity refresh", () => {
  const previous = {
    id: "staff-1",
    schoolId: "school-1",
    kind: "SCHOOL_ADMIN",
    mustChangePassword: true,
  };
  const refreshed = { ...previous, mustChangePassword: false };

  assert.equal(
    isPasswordChangeConfirmed({ data: { data: { passwordChanged: true } } }),
    true,
  );
  assert.equal(
    isPasswordChangeConfirmed({ data: { data: { passwordChanged: false } } }),
    false,
  );
  assert.deepEqual(
    validateCompletedPasswordChangeSession(previous, refreshed),
    {
      valid: true,
      reason: null,
    },
  );
  assert.equal(
    validateCompletedPasswordChangeSession(previous, {
      ...refreshed,
      id: "different-staff",
    }).valid,
    false,
  );
  assert.equal(
    validateCompletedPasswordChangeSession(previous, {
      ...refreshed,
      schoolId: "different-school",
    }).valid,
    false,
  );
  assert.equal(
    validateCompletedPasswordChangeSession(previous, {
      ...refreshed,
      mustChangePassword: true,
    }).valid,
    false,
  );
});

test("tenant context must match the authenticated user, kind, and school", () => {
  const session = {
    id: "staff-1",
    schoolId: "school-1",
    kind: "PRINCIPAL",
    mustChangePassword: false,
  };
  const context = {
    user: { ...session, fullName: "Principal One" },
    school: { id: "school-1", name: "Sunrise School" },
    roles: [{ id: "role-1", slug: "principal" }],
    permissions: ["school:users:manage"],
    availableRoles: [],
    features: [],
    configuration: [],
  };
  assert.deepEqual(validateTenantContext(session, context), {
    valid: true,
    reason: null,
  });
  assert.equal(
    validateTenantContext(session, {
      ...context,
      school: { ...context.school, id: "school-2" },
    }).valid,
    false,
  );
  assert.equal(
    validateTenantContext(session, {
      ...context,
      user: { ...context.user, kind: "TEACHER" },
    }).valid,
    false,
  );
  assert.equal(
    validateTenantContext(session, {
      ...context,
      user: { ...context.user, mustChangePassword: true },
    }).valid,
    false,
  );
});

test("tenant invitation policy matches Principal, School Admin, and Teacher boundaries", () => {
  assert.deepEqual(getTenantInvitationKinds("PRINCIPAL"), [
    "SCHOOL_ADMIN",
    "TEACHER",
    "STUDENT",
  ]);
  assert.deepEqual(getTenantInvitationKinds("SCHOOL_ADMIN"), [
    "TEACHER",
    "STUDENT",
  ]);
  assert.deepEqual(getTenantInvitationKinds("TEACHER"), []);

  const principalSchema = createTenantInvitationFormSchema(
    getTenantInvitationKinds("PRINCIPAL"),
  );
  assert.equal(
    principalSchema.safeParse({
      fullName: "Teacher One",
      email: "teacher@school.example",
      kind: "TEACHER",
      profile: { employeeNo: "EMP-1", title: "Class Teacher" },
    }).success,
    true,
  );
  assert.equal(
    principalSchema.safeParse({
      fullName: "Student One",
      email: "student@school.example",
      kind: "STUDENT",
      profile: { academicYearId: "must-not-be-accepted" },
    }).success,
    false,
  );
  assert.equal(
    principalSchema.safeParse({
      fullName: "Admin One",
      email: "admin@school.example",
      kind: "SCHOOL_ADMIN",
      password: "must-not-be-accepted",
    }).success,
    false,
  );
  const schoolAdminSchema = createTenantInvitationFormSchema(
    getTenantInvitationKinds("SCHOOL_ADMIN"),
  );
  assert.equal(
    schoolAdminSchema.safeParse({
      fullName: "Escalated Admin",
      email: "admin@school.example",
      kind: "SCHOOL_ADMIN",
    }).success,
    false,
  );
});

test("tenant invitation payloads contain only normalized identity profile fields", () => {
  const teacher = buildTenantInvitationPayload({
    fullName: "  Tenant   Teacher ",
    email: "TEACHER@SCHOOL.EXAMPLE",
    kind: "TEACHER",
    profile: { employeeNo: " emp-100 ", title: " Class   Teacher " },
  });
  assert.deepEqual(teacher, {
    user: {
      fullName: "Tenant Teacher",
      email: "teacher@school.example",
      kind: "TEACHER",
      profile: { employeeNo: "EMP-100", title: "Class Teacher" },
    },
  });
  assert.equal(JSON.stringify(teacher).includes("password"), false);
  assert.equal(JSON.stringify(teacher).includes("academicYearId"), false);
  assert.equal(
    getTenantInvitationFingerprint(teacher),
    getTenantInvitationFingerprint(
      buildTenantInvitationPayload({
        fullName: "Tenant Teacher",
        email: "teacher@school.example",
        kind: "TEACHER",
        profile: { employeeNo: "EMP-100", title: "Class Teacher" },
      }),
    ),
  );
});

test("tenant overview distinguishes launch gates from enabled features", () => {
  assert.equal(
    getFeatureReadiness({ launchReady: false, enabled: false }).label,
    "Launch gated",
  );
  assert.equal(
    getFeatureReadiness({ launchReady: true, enabled: true }).label,
    "Enabled",
  );
  assert.equal(
    getFeatureReadiness({ launchReady: true, enabled: false }).label,
    "Ready, disabled",
  );
});

test("Drop administration requires canonical feature readiness, permission, and actor kind", () => {
  const context = {
    user: { kind: "PRINCIPAL" },
    permissions: ["drop:manage"],
    features: [{ key: "drop.enabled", enabled: true, launchReady: true }],
  };
  assert.equal(canManageTenantDrop(context), true);
  assert.equal(
    canManageTenantDrop({ ...context, user: { kind: "SCHOOL_ADMIN" } }),
    true,
  );
  assert.equal(
    canManageTenantDrop({ ...context, user: { kind: "TEACHER" } }),
    false,
  );
  assert.equal(canManageTenantDrop({ ...context, permissions: [] }), false);
  assert.equal(
    canManageTenantDrop({
      ...context,
      features: [{ key: "drop.enabled", enabled: false, launchReady: true }],
    }),
    false,
  );
  assert.equal(
    canManageTenantDrop({
      ...context,
      features: [{ key: "drop.enabled", enabled: true, launchReady: false }],
    }),
    false,
  );
});

test("Drop transitions mirror the backend state machine", () => {
  assert.deepEqual(getTenantDropTransitions("REVIEWING"), [
    "ADDRESSED",
    "ESCALATED",
    "ARCHIVED",
  ]);
  assert.deepEqual(getTenantDropTransitions("ESCALATED"), [
    "ADDRESSED",
    "ARCHIVED",
  ]);
  assert.deepEqual(getTenantDropTransitions("ADDRESSED"), ["ARCHIVED"]);
  assert.deepEqual(getTenantDropTransitions("ARCHIVED"), []);
});

test("Drop transition validation is strict and protects the anonymous source", () => {
  const source = "A student needs discreet support with a safety concern.";
  const reviewingSchema = createTenantDropTransitionSchema("REVIEWING", source);

  assert.equal(
    reviewingSchema.safeParse({ status: "ADDRESSED" }).success,
    false,
  );
  assert.equal(
    reviewingSchema.safeParse({
      status: "ADDRESSED",
      addressedPublicNote: source,
    }).success,
    false,
  );
  assert.equal(
    reviewingSchema.safeParse({
      status: "ADDRESSED",
      addressedPublicNote: `Public update: ${source}`,
    }).success,
    false,
  );
  assert.equal(
    reviewingSchema.safeParse({
      status: "ADDRESSED",
      addressedPublicNote:
        "The school reviewed this category and completed the appropriate follow-up.",
      sourceText: source,
    }).success,
    false,
  );
  assert.equal(
    reviewingSchema.safeParse({
      status: "ESCALATED",
      internalNotes: "Restricted safeguarding follow-up.",
      addressedPublicNote: "Must not be sent for this transition.",
    }).success,
    false,
  );
});

test("Drop update payload contains only the selected transition fields", () => {
  const source = "An anonymous source that must remain private.";
  const parsed = createTenantDropTransitionSchema("REVIEWING", source).parse({
    status: "ADDRESSED",
    internalNotes: "  Restricted internal follow-up.  ",
    addressedPublicNote:
      "  The school reviewed the category and completed appropriate action.  ",
  });
  const payload = buildTenantDropUpdatePayload(parsed);
  assert.deepEqual(payload, {
    status: "ADDRESSED",
    internalNotes: "Restricted internal follow-up.",
    addressedPublicNote:
      "The school reviewed the category and completed appropriate action.",
  });
  assert.equal(JSON.stringify(payload).includes(source), false);
  assert.equal(JSON.stringify(payload).includes("submissionId"), false);

  const archived = createTenantDropTransitionSchema("ADDRESSED", source).parse({
    status: "ARCHIVED",
    internalNotes: "",
  });
  assert.deepEqual(buildTenantDropUpdatePayload(archived), {
    status: "ARCHIVED",
    internalNotes: null,
  });
});

test("Drop filters and confirmations remain metadata-only", () => {
  assert.equal(
    buildTenantDropSearchParams({
      page: 2,
      limit: 20,
      status: "ESCALATED",
      categorySlug: " bullying-safety ",
    }),
    "page=2&limit=20&status=ESCALATED&categorySlug=bullying-safety",
  );
  assert.equal(
    buildTenantDropSearchParams({
      page: 1,
      limit: 20,
      status: "ALL",
      categorySlug: "",
    }),
    "page=1&limit=20",
  );
  const source = "A confidential anonymous source";
  for (const status of ["ADDRESSED", "ESCALATED", "ARCHIVED"]) {
    assert.equal(
      JSON.stringify(getTenantDropConfirmation(status)).includes(source),
      false,
    );
  }
});

test("tenant profile validation and dirty payloads never accept a school id", () => {
  const values = tenantSchoolProfileSchema.parse({
    name: "  Sunrise School  ",
    board: "CBSE",
    type: "K-12",
    category: "Co-ed",
    website: "https://school.example",
    contactEmail: "office@school.example",
    contactPhone: "+91 99999 99999",
    region: "Delhi",
    timezone: "Asia/Kolkata",
    defaultLanguage: "en",
  });
  const payload = buildTenantSchoolProfilePayload(values, {
    board: true,
    contactEmail: true,
  });
  assert.deepEqual(payload, {
    school: { board: "CBSE", contactEmail: "office@school.example" },
  });
  assert.equal(JSON.stringify(payload).includes("schoolId"), false);
  assert.equal(
    tenantSchoolProfileSchema.safeParse({ ...values, schoolId: "forged" })
      .success,
    false,
  );
});

test("redacted configuration values remain hidden and do not block other edits", () => {
  const redacted = {
    key: "smtp.password",
    value: null,
    isConfigured: true,
    valueType: "STRING",
    editable: true,
  };
  assert.equal(isConfigurationValueRedacted(redacted), true);
  const schema = createConfigurationValuesFormSchema([
    redacted,
    {
      key: "moderation.wall.windowHours",
      value: 48,
      isConfigured: true,
      valueType: "NUMBER",
      editable: true,
    },
  ]);
  assert.equal(
    schema.safeParse({
      values: [
        { key: redacted.key, value: null },
        { key: "moderation.wall.windowHours", value: 72 },
      ],
    }).success,
    true,
  );
});

test("notification filters use only the authenticated inbox contract", () => {
  assert.equal(
    buildTenantNotificationSearchParams({
      page: 2,
      limit: 20,
      category: "SCHOOL_NOTICE",
      readState: "UNREAD",
      urgent: "true",
    }),
    "page=2&limit=20&readState=UNREAD&category=SCHOOL_NOTICE&urgent=true",
  );
  const query = buildTenantNotificationSearchParams({
    page: 1,
    limit: 20,
    category: "ALL",
    readState: "ALL",
    urgent: "ALL",
  });
  assert.equal(query, "page=1&limit=20&readState=ALL");
  assert.doesNotMatch(query, /schoolId|userId|delete/i);
});

test("audit filters and rendering preserve API visibility while redacting secrets", () => {
  assert.equal(
    tenantAuditFilterSchema.safeParse({
      action: "UPDATE",
      entityType: "ConfigValue",
      from: "2026-07-12T10:00",
      to: "2026-07-12T11:00",
    }).success,
    true,
  );
  assert.equal(
    tenantAuditFilterSchema.safeParse({
      action: "UPDATE",
      entityType: "ConfigValue",
      from: "2026-07-12T12:00",
      to: "2026-07-12T11:00",
    }).success,
    false,
  );
  const query = buildTenantAuditSearchParams({
    page: 1,
    limit: 20,
    action: "UPDATE",
    entityType: "ConfigValue",
    from: "2026-07-12T10:00",
    to: "2026-07-12T11:00",
  });
  assert.doesNotMatch(query, /schoolId|actorUserId/);
  assert.equal(getTenantAuditVisibility("OWN").title, "Your activity only");
  assert.equal(
    getTenantAuditVisibility("SCHOOL").title,
    "School-wide activity",
  );
  assert.deepEqual(
    defensivelyRedactAuditValue({
      status: "SAFE",
      passwordHash: "never-visible",
      internalNotes: "never-visible",
      ipAddress: "192.0.2.42",
      nested: { token: "never-visible", count: 2 },
    }),
    { status: "SAFE", nested: { count: 2 } },
  );
});

test("academic relationship payloads are strict, tenant-scoped, and history-safe", () => {
  const teacherUserId = "11111111-1111-4111-8111-111111111111";
  const studentUserId = "22222222-2222-4222-8222-222222222222";
  const classSectionId = "33333333-3333-4333-8333-333333333333";
  const classSubjectId = "44444444-4444-4444-8444-444444444444";

  const assignment = tenantTeacherAssignmentFormSchema.parse({
    teacherUserId,
    role: "CLASS_TEACHER",
    startsOn: "2026-04-01",
    endsOn: "2027-03-31",
  });
  assert.deepEqual(
    buildTenantTeacherAssignmentPayload(assignment, classSectionId),
    {
      assignment: {
        teacherUserId,
        classSectionId,
        role: "CLASS_TEACHER",
        isPrimary: true,
        startsOn: "2026-04-01",
        endsOn: "2027-03-31",
      },
    },
  );

  const mapping = tenantSubjectTeacherMappingFormSchema.parse({
    teacherUserId,
    classSubjectId,
    isPrimary: true,
    startsOn: "",
    endsOn: "",
  });
  assert.deepEqual(buildTenantSubjectTeacherMappingPayload(mapping), {
    mapping: { teacherUserId, classSubjectId, isPrimary: true },
  });

  const enrollment = tenantEnrollmentFormSchema.parse({
    studentUserId,
    rollNo: " a-12 ",
    joinedOn: "2026-04-01",
  });
  assert.deepEqual(buildTenantEnrollmentPayload(enrollment, classSectionId), {
    enrollment: {
      studentUserId,
      classSectionId,
      rollNo: "A-12",
      joinedOn: "2026-04-01",
    },
  });

  const movement = tenantEnrollmentMovementFormSchema.parse({
    studentUserId,
    joinedOn: "2027-04-01",
    rollNo: " b-07 ",
  });
  const movementPayload = buildTenantEnrollmentMovementPayload(
    movement,
    classSectionId,
  );
  assert.deepEqual(movementPayload, {
    movement: {
      studentUserId,
      toClassSectionId: classSectionId,
      joinedOn: "2027-04-01",
      rollNo: "B-07",
    },
  });
  assert.equal(JSON.stringify(movementPayload).includes("schoolId"), false);
  assert.equal(
    tenantTeacherAssignmentFormSchema.safeParse({
      ...assignment,
      schoolId: "forged",
    }).success,
    false,
  );
});

test("work update views and filters cannot cross private projection boundaries", () => {
  assert.equal(
    getTenantWorkUpdateMode({
      user: { kind: "TEACHER" },
      permissions: ["work-updates:manage-own"],
    }),
    tenantWorkUpdateModes.OWN,
  );
  assert.equal(
    getTenantWorkUpdateMode({
      user: { kind: "PRINCIPAL" },
      permissions: ["work-updates:read-shared"],
    }),
    tenantWorkUpdateModes.SHARED_ONLY,
  );
  assert.equal(
    getTenantWorkUpdateMode({
      user: { kind: "TEACHER" },
      permissions: ["work-updates:read-shared"],
    }),
    tenantWorkUpdateModes.NONE,
  );

  const ownQuery = buildTenantWorkUpdateSearchParams(
    {
      page: 1,
      limit: 20,
      completed: "false",
      teacherName: "must-be-ignored",
      from: "",
      to: "",
    },
    tenantWorkUpdateModes.OWN,
  );
  assert.equal(ownQuery, "page=1&limit=20&completed=false");
  const sharedQuery = buildTenantWorkUpdateSearchParams(
    {
      page: 1,
      limit: 20,
      teacherName: "Ananya",
      completed: "false",
      from: "",
      to: "",
    },
    tenantWorkUpdateModes.SHARED_ONLY,
  );
  assert.equal(sharedQuery, "page=1&limit=20&teacherName=Ananya");
  assert.doesNotMatch(`${ownQuery}&${sharedQuery}`, /search|keyword|schoolId/);
});

test("work update writes are strict, private-capable, and contain no ownership ids", () => {
  const values = tenantWorkUpdateFormSchema.parse({
    text: "  Prepared the weekly learning plan.  ",
    sharedWithAdmin: false,
    completed: true,
  });
  assert.deepEqual(buildTenantWorkUpdatePayload(values), {
    workUpdate: {
      text: "Prepared the weekly learning plan.",
      sharedWithAdmin: false,
      completed: true,
    },
  });
  assert.equal(
    tenantWorkUpdateFormSchema.safeParse({
      ...values,
      teacherUserId: "must-not-be-accepted",
    }).success,
    false,
  );
  assert.equal(
    ownWorkUpdateFilterSchema.safeParse({
      completed: "ALL",
      from: "",
      to: "",
      teacherName: "must-not-be-accepted",
    }).success,
    false,
  );
  assert.equal(
    sharedWorkUpdateFilterSchema.safeParse({
      teacherName: "Ananya",
      from: "",
      to: "",
      completed: "false",
    }).success,
    false,
  );
});

test("announcement publication is strict, immediate, and class-target aware", () => {
  const firstClassId = "11111111-1111-4111-8111-111111111111";
  const secondClassId = "22222222-2222-4222-8222-222222222222";
  const values = tenantAnnouncementFormSchema.parse({
    target: "SPECIFIC_CLASS",
    priority: "URGENT",
    title: "  Urgent class notice  ",
    body: "  Please acknowledge this notice.  ",
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16),
    classSectionIds: [secondClassId, firstClassId],
  });
  const payload = buildTenantAnnouncementPayload(values);
  assert.equal(payload.announcement.title, "Urgent class notice");
  assert.equal(payload.announcement.priority, "URGENT");
  assert.deepEqual(payload.announcement.classSectionIds, [
    firstClassId,
    secondClassId,
  ]);
  assert.equal(
    tenantAnnouncementFormSchema.safeParse({
      ...values,
      scheduledAt: new Date().toISOString(),
    }).success,
    false,
  );
  assert.equal(
    tenantAnnouncementFormSchema.safeParse({
      ...values,
      deleteAfterExpiry: true,
    }).success,
    false,
  );
  assert.equal(
    tenantAnnouncementFormSchema.safeParse({
      ...values,
      target: "PARENTS",
    }).success,
    false,
  );
});

test("announcement retries fingerprint the exact normalized publication", () => {
  const classA = "11111111-1111-4111-8111-111111111111";
  const classB = "22222222-2222-4222-8222-222222222222";
  const base = {
    announcement: {
      target: "SPECIFIC_CLASS",
      priority: "FYI",
      title: "Class notice",
      body: "Details",
      classSectionIds: [classA, classB],
    },
  };
  assert.equal(
    getTenantAnnouncementFingerprint(base),
    getTenantAnnouncementFingerprint({
      announcement: { ...base.announcement, classSectionIds: [classB, classA] },
    }),
  );
  assert.notEqual(
    getTenantAnnouncementFingerprint(base),
    getTenantAnnouncementFingerprint({
      announcement: { ...base.announcement, title: "Changed notice" },
    }),
  );
  const query = buildTenantAnnouncementSearchParams({
    page: 2,
    limit: 20,
    state: "ACTIVE",
    target: "STUDENTS_ONLY",
    priority: "URGENT",
  });
  assert.equal(
    query,
    "page=2&limit=20&state=ACTIVE&target=STUDENTS_ONLY&priority=URGENT",
  );
  assert.equal(
    tenantAnnouncementFilterSchema.safeParse({
      state: "ACTIVE",
      target: "ALL",
      priority: "ALL",
      search: "unsupported",
    }).success,
    false,
  );
});

test("announcement list projection admits only management-safe fields", () => {
  const projected = projectTenantAnnouncement({
    id: "announcement-1",
    title: "Safe title",
    body: "Safe body",
    target: "ALL",
    priority: "NORMAL",
    recipientCount: 3,
    classTargets: [],
    schoolId: "must-not-survive",
    idempotencyKey: "must-not-survive",
    requestHash: "must-not-survive",
  });
  const serialized = JSON.stringify(projected);
  assert.equal(serialized.includes("must-not-survive"), false);
  assert.equal(projected.recipientCount, 3);
});
