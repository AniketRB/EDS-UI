import assert from "node:assert/strict";
import test from "node:test";
import {
  tenantSparkModerationSchema,
  tenantSparkPromptSchema,
  tenantSparkWallSelectionSchema,
} from "../src/pages/Dashboard/Tenant/spark/schemas/tenantSpark.schemas.js";
import {
  buildTenantSparkActivitySearchParams,
  buildTenantSparkModerationPayload,
  buildTenantSparkModerationSearchParams,
  buildTenantSparkPromptPayload,
  buildTenantSparkPromptSearchParams,
  buildTenantSparkWallSelectionPayload,
  canAuthorTenantSparkPrompt,
  canEnterTenantSpark,
  canModerateTenantSpark,
  canScanTenantSparkFallbacks,
  canSelectTenantSparkWall,
  getTenantSparkClassTeacherClasses,
  getTenantSparkMappedClasses,
  hasTenantSparkAuthority,
  projectTenantSparkBlindCandidate,
  projectTenantSparkActivity,
  projectTenantSparkModerationItem,
  projectTenantSparkWallPayload,
} from "../src/pages/Dashboard/Tenant/spark/utils/tenantSpark.utils.js";
import { API_ENDPOINTS, QUERY_KEYS } from "../src/utils/api.constants.js";
import {
  PERMISSIONS,
  ROUTE_PERMISSIONS,
} from "../src/utils/permissions.constants.js";

const classSectionId = "11111111-1111-4111-8111-111111111111";
const otherClassSectionId = "22222222-2222-4222-8222-222222222222";
const tokenA = "a".repeat(64);
const tokenB = "b".repeat(64);

const contextFor = ({
  kind = "TEACHER",
  enabled = true,
  perClass = true,
  permissions = ["spark:moderate"],
} = {}) => ({
  user: { id: "teacher-user", kind },
  permissions,
  features: [
    { key: "spark.enabled", enabled },
    { key: "spark.perClass", enabled: perClass },
    { key: "classWall.enabled", enabled: true },
  ],
});

const classTeacherClasses = [
  { id: classSectionId, roles: ["CLASS_TEACHER"], subjects: [] },
];

test("Spark entry requires the feature, permission, staff kind, and mapped teacher authority", () => {
  const teacher = contextFor();
  assert.equal(hasTenantSparkAuthority(teacher), true);
  assert.equal(canEnterTenantSpark(teacher, classTeacherClasses, true), true);
  assert.equal(canEnterTenantSpark(teacher, [], true), false);
  assert.equal(canEnterTenantSpark(teacher, classTeacherClasses, false), false);
  assert.equal(
    canEnterTenantSpark(contextFor({ kind: "SCHOOL_ADMIN" }), [], false),
    true,
  );
  assert.equal(hasTenantSparkAuthority(contextFor({ enabled: false })), false);
  assert.equal(hasTenantSparkAuthority(contextFor({ permissions: [] })), false);
  assert.equal(hasTenantSparkAuthority(contextFor({ kind: "STUDENT" })), false);
});

test("Spark teaching classes fail closed around supported current mappings", () => {
  const classes = [
    ...classTeacherClasses,
    {
      id: "subject-assignment",
      roles: ["SUBJECT_TEACHER"],
      subjects: [],
    },
    { id: "subject-mapping", roles: [], subjects: [{ id: "subject" }] },
    { id: "co-teacher", roles: ["CO_TEACHER"], subjects: [{ id: "all" }] },
    { id: "unmapped", roles: [], subjects: [] },
  ];
  assert.deepEqual(
    getTenantSparkMappedClasses(classes).map((item) => item.id),
    [classSectionId, "subject-assignment", "subject-mapping"],
  );
  assert.deepEqual(
    getTenantSparkClassTeacherClasses(classes).map((item) => item.id),
    [classSectionId],
  );
  assert.equal(
    canAuthorTenantSparkPrompt(contextFor(), classTeacherClasses),
    true,
  );
  assert.equal(
    canAuthorTenantSparkPrompt(
      contextFor({ perClass: false }),
      classTeacherClasses,
    ),
    false,
  );
  assert.equal(canModerateTenantSpark(contextFor(), classes), true);
  assert.equal(
    canSelectTenantSparkWall(contextFor(), classTeacherClasses),
    true,
  );
  assert.equal(canScanTenantSparkFallbacks(contextFor()), false);
  assert.equal(
    canScanTenantSparkFallbacks(contextFor({ kind: "PRINCIPAL" })),
    true,
  );
});

test("prompt payloads and date-range queries mirror the canonical contract", () => {
  const values = {
    audienceScope: "CLASSES",
    classSectionIds: [classSectionId],
    type: "TEXT",
    promptText: "  What helped your group listen well today?  ",
    imageAssetId: "",
    options: [],
    promptDate: "2030-01-08",
  };
  assert.deepEqual(buildTenantSparkPromptPayload(values, { teacher: true }), {
    prompt: {
      audience: { scope: "CLASSES", classSectionIds: [classSectionId] },
      type: "TEXT",
      promptText: "What helped your group listen well today?",
      promptDate: "2030-01-08",
    },
  });
  assert.deepEqual(
    buildTenantSparkPromptPayload(
      { ...values, audienceScope: "GLOBAL", classSectionIds: [] },
      { teacher: false },
    ),
    {
      prompt: {
        audience: { scope: "GLOBAL" },
        type: "TEXT",
        promptText: "What helped your group listen well today?",
        promptDate: "2030-01-08",
      },
    },
  );
  assert.deepEqual(
    buildTenantSparkPromptPayload(
      {
        ...values,
        type: "IMAGE",
        imageAssetId: otherClassSectionId,
        options: [
          { id: "one", text: "First", imageAssetId: "" },
          {
            id: "two",
            text: "",
            imageAssetId: classSectionId,
          },
        ],
      },
      { teacher: true },
    ).prompt,
    {
      audience: { scope: "CLASSES", classSectionIds: [classSectionId] },
      type: "IMAGE",
      promptText: "What helped your group listen well today?",
      imageAssetId: otherClassSectionId,
      options: [
        { id: "one", text: "First" },
        { id: "two", imageAssetId: classSectionId },
      ],
      promptDate: "2030-01-08",
    },
  );
  assert.equal(
    buildTenantSparkPromptSearchParams({
      page: 2,
      limit: 20,
      from: "2030-01-01",
      to: "2030-01-31",
      classSectionId,
    }),
    `page=2&limit=20&from=2030-01-01&to=2030-01-31&classSectionId=${classSectionId}`,
  );
  assert.equal(
    tenantSparkPromptSchema.safeParse({ ...values, schoolId: classSectionId })
      .success,
    false,
  );
  assert.throws(
    () =>
      buildTenantSparkPromptPayload(
        { ...values, audienceScope: "GLOBAL", classSectionIds: [] },
        { teacher: true },
      ),
    /Teachers must select associated classes/,
  );
});

test("moderation uses exact server actions and a safe staff projection", () => {
  assert.deepEqual(buildTenantSparkModerationPayload({ action: "NOMINATE" }), {
    moderation: { action: "NOMINATE" },
  });
  assert.deepEqual(buildTenantSparkModerationPayload({ action: "APPROVE" }), {
    moderation: { action: "APPROVE" },
  });
  assert.equal(
    tenantSparkModerationSchema.safeParse({ action: "DELETE" }).success,
    false,
  );
  assert.equal(
    buildTenantSparkModerationSearchParams({
      page: 1,
      limit: 20,
      status: "PENDING",
      classSectionId: "",
    }),
    "page=1&limit=20&status=PENDING",
  );
  const projected = projectTenantSparkModerationItem({
    id: "response-1",
    responseText: "A reflection retained exactly as submitted.",
    autoTag: "Practical",
    status: "PENDING",
    allowedActions: ["NOMINATE", "APPROVE", "DELETE"],
    classSection: { id: classSectionId, displayName: "Grade 8 A" },
    student: {
      id: "private-student-profile",
      userId: "private-student-user",
      admissionNo: "A-101",
      user: { fullName: "Student One", email: "private@example.edu" },
    },
    prompt: { promptText: "Reflect on the activity", promptDate: "2030-01-08" },
    internalPoints: 500,
  });
  assert.deepEqual(projected.allowedActions, ["NOMINATE", "APPROVE"]);
  assert.equal(projected.student.fullName, "Student One");
  assert.equal(projected.student.id, undefined);
  assert.equal(projected.student.userId, "private-student-user");
  assert.equal(projected.student.email, undefined);
  assert.equal(projected.internalPoints, undefined);
});

test("Spark activity exposes bounded response pages without internal fields", () => {
  assert.equal(
    buildTenantSparkActivitySearchParams({
      page: 3,
      limit: 20,
      status: "PENDING",
      classSectionId,
    }),
    `page=3&limit=20&status=PENDING&classSectionId=${classSectionId}`,
  );

  const projected = projectTenantSparkActivity({
    prompt: {
      id: "prompt-1",
      promptText: "What helped your group today?",
      promptDate: "2030-01-08",
    },
    scope: {
      classSectionIds: [classSectionId],
      classes: [{ id: classSectionId, displayName: "Grade 8 A" }],
      visibility: "ASSOCIATED_CLASSES",
    },
    summary: {
      eligible: 30,
      responded: 21,
      notResponded: 9,
      responseRate: 70,
      statuses: { PENDING: 21 },
    },
    optionDistribution: [],
    respondents: [
      {
        id: "response-1",
        studentName: "Student One",
        admissionNo: "A-101",
        classSection: { id: classSectionId, displayName: "Grade 8 A" },
        submittedAt: "2030-01-08T10:00:00.000Z",
        status: "PENDING",
        selectedForWall: false,
        response: {
          text: "We listened to every idea.",
          selectedOption: null,
        },
        studentId: "private-student-id",
        metadata: { internal: true },
      },
    ],
    pagination: {
      page: 2,
      limit: 20,
      total: 21,
      totalPages: 2,
      hasNext: false,
      hasPrevious: true,
    },
  });

  assert.equal(
    projected.respondents[0].response.text,
    "We listened to every idea.",
  );
  assert.equal("studentId" in projected.respondents[0], false);
  assert.equal("metadata" in projected.respondents[0], false);
  assert.deepEqual(projected.pagination, {
    page: 2,
    limit: 20,
    total: 21,
    totalPages: 2,
    hasNext: false,
    hasPrevious: true,
  });
});

test("blind selection payloads contain only opaque tokens and a valid Monday", () => {
  const values = {
    classSectionId,
    weekStart: "2030-01-07",
    selectionTokens: [tokenA, tokenB],
  };
  assert.deepEqual(buildTenantSparkWallSelectionPayload(values), {
    selection: values,
  });
  assert.equal(tenantSparkWallSelectionSchema.safeParse(values).success, true);
  assert.equal(
    tenantSparkWallSelectionSchema.safeParse({
      ...values,
      weekStart: "2030-01-08",
    }).success,
    false,
  );
  assert.equal(
    tenantSparkWallSelectionSchema.safeParse({
      ...values,
      selectionTokens: [tokenA, tokenA],
    }).success,
    false,
  );
  const candidate = projectTenantSparkBlindCandidate({
    selectionToken: tokenA,
    text: "Identity-blind reflection",
    autoTag: "Creative",
    submittedAt: "2030-01-08T10:00:00.000Z",
    characterCount: 25,
    nominated: true,
    responseId: "private-response",
    student: { id: "private-student", fullName: "Private Name" },
  });
  assert.deepEqual(Object.keys(candidate), [
    "selectionToken",
    "text",
    "autoTag",
    "submittedAt",
    "characterCount",
    "nominated",
  ]);
  assert.equal(candidate.responseId, undefined);
  assert.equal(candidate.student, undefined);
});

test("names and link-safe learner IDs appear only in the locked projection", () => {
  const unlocked = projectTenantSparkWallPayload({
    candidates: [
      {
        selectionToken: tokenA,
        text: "Anonymous candidate",
        student: { fullName: "Must stay hidden" },
      },
    ],
    selection: {
      id: "selection-1",
      classSectionId,
      weekStart: "2030-01-07T00:00:00.000Z",
      selectionTokens: [tokenA],
      responseIds: ["private-response"],
      selectedByUserId: "private-teacher",
      namesRevealed: false,
      lockedAt: null,
    },
    namesHidden: true,
  });
  assert.equal(unlocked.namesHidden, true);
  assert.equal(unlocked.candidates[0].student, undefined);
  assert.equal(unlocked.selection.responseIds, undefined);
  assert.equal(unlocked.selection.selectedByUserId, undefined);
  assert.deepEqual(unlocked.selection.selectionTokens, [tokenA]);

  const inconsistent = projectTenantSparkWallPayload({
    candidates: [],
    selection: {
      id: "selection-incomplete-lock",
      classSectionId,
      weekStart: "2030-01-07T00:00:00.000Z",
      namesRevealed: true,
      lockedAt: null,
      responses: [
        { text: "Must remain hidden", student: { fullName: "Hidden Name" } },
      ],
    },
  });
  assert.equal(inconsistent.namesHidden, true);
  assert.deepEqual(inconsistent.selection.responses, []);

  const locked = projectTenantSparkWallPayload({
    candidates: [{ selectionToken: tokenB, text: "Must be discarded" }],
    selection: {
      id: "selection-1",
      classSectionId,
      weekStart: "2030-01-07T00:00:00.000Z",
      lockedAt: "2030-01-12T10:00:00.000Z",
      namesRevealed: true,
      responseIds: ["private-response"],
      responses: [
        {
          responseId: "private-response",
          text: "Selected response",
          student: {
            id: "private-student",
            userId: "student-user-1",
            fullName: "Student One",
            email: "private@example.edu",
          },
        },
      ],
    },
  });
  assert.equal(locked.namesHidden, false);
  assert.deepEqual(locked.candidates, []);
  assert.equal(locked.selection.responses[0].student.fullName, "Student One");
  assert.equal(locked.selection.responses[0].responseId, undefined);
  assert.equal(locked.selection.responses[0].student.id, undefined);
  assert.equal(locked.selection.responses[0].student.userId, "student-user-1");
  assert.equal(locked.selection.responses[0].student.email, undefined);
});

test("Spark route, permission, endpoints, and query keys are canonical", () => {
  assert.equal(PERMISSIONS.MODERATE_TENANT_SPARK, "spark:moderate");
  assert.equal(ROUTE_PERMISSIONS["/dashboard/tenant/spark"], "spark:moderate");
  assert.equal(API_ENDPOINTS.SCHOOL.SPARK_PROMPTS, "/school/spark/prompts");
  assert.equal(API_ENDPOINTS.SCHOOL.MEDIA_VAULT, "/school/media-vault");
  assert.equal(
    API_ENDPOINTS.SCHOOL.SPARK_RESPONSE_MODERATION("response/value"),
    "/school/spark/responses/response%2Fvalue/moderate",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.SPARK_WALL_SELECTION_LOCK("selection/value"),
    "/school/spark/wall-selection/selection%2Fvalue/lock",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.SPARK_FALLBACK_SCAN,
    "/school/spark/fallback-scan",
  );
  assert.deepEqual(QUERY_KEYS.TENANT.SPARK_WALL_SELECTION, [
    "tenant-spark-wall-selection",
  ]);
  assert.deepEqual(QUERY_KEYS.TENANT.MEDIA_VAULT, ["tenant-media-vault"]);
  assert.notEqual(classSectionId, otherClassSectionId);
});
