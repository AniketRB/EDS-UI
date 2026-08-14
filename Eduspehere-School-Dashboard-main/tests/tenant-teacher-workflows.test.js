import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  tenantHomeworkReviewSchema,
  tenantResourceFormSchema,
} from "../src/pages/Dashboard/Tenant/resources/schemas/tenantResources.schemas.js";
import {
  buildTenantHomeworkReviewPayload,
  buildTenantResourcePayload,
  buildTenantResourceSearchParams,
  getTenantSafeExternalUrl,
  projectTenantResource,
} from "../src/pages/Dashboard/Tenant/resources/utils/tenantResources.utils.js";
import {
  clearTenantResourceDraft,
  getTenantResourceDraftKey,
  readTenantResourceDraft,
  writeTenantResourceDraft,
} from "../src/pages/Dashboard/Tenant/resources/utils/tenantResourceDraft.utils.js";
import { tenantPlannerFormSchema } from "../src/pages/Dashboard/Tenant/planner/schemas/tenantPlanner.schemas.js";
import {
  buildTenantPlannerPayload,
  buildTenantPlannerSearchParams,
  getTenantPlannerFilterDefaults,
  getTenantPlannerFingerprint,
} from "../src/pages/Dashboard/Tenant/planner/utils/tenantPlanner.utils.js";
import {
  getTenantTeachingClassLabel,
  getTenantTeachingClassSubjects,
  getTenantTeachingStudentLabel,
} from "../src/pages/Dashboard/Tenant/teacher/utils/tenantTeachingContext.utils.js";
import { API_ENDPOINTS, QUERY_KEYS } from "../src/utils/api.constants.js";
import {
  PERMISSIONS,
  ROUTE_PERMISSIONS,
} from "../src/utils/permissions.constants.js";

const classSectionId = "11111111-1111-4111-8111-111111111111";
const classSubjectId = "22222222-2222-4222-8222-222222222222";
const studentUserId = "33333333-3333-4333-8333-333333333333";
const toLocalDateTime = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};
const plannerStart = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
const plannerEnd = new Date(plannerStart.getTime() + 60 * 60 * 1000);

const resourceValues = {
  type: "NOTE",
  targetType: "WHOLE_CLASS",
  classSectionId,
  classSubjectId,
  studentUserIds: [],
  title: "  Revision note  ",
  body: "  Review chapter four.  ",
  attachmentAssetId: "",
  externalUrl: "",
  deadline: "",
};

test("resource payload keeps tenant scope server-owned and normalizes mapped targets", () => {
  const payload = buildTenantResourcePayload(resourceValues);
  assert.deepEqual(payload, {
    resource: {
      type: "NOTE",
      targetType: "WHOLE_CLASS",
      classSectionId,
      classSubjectId,
      studentUserIds: [],
      title: "Revision note",
      body: "Review chapter four.",
    },
  });
  assert.equal(payload.resource.schoolId, undefined);
  assert.equal(payload.resource.teacherUserId, undefined);
  assert.equal(payload.resource.archived, undefined);
});

test("learning activity audience and response deadline rules match the server contract", () => {
  assert.equal(
    tenantResourceFormSchema.safeParse({
      ...resourceValues,
      targetType: "INDIVIDUAL_STUDENTS",
      studentUserIds: [],
    }).success,
    false,
  );
  assert.equal(
    tenantResourceFormSchema.safeParse({
      ...resourceValues,
      targetType: "ALL_MY_CLASSES",
      classSectionId,
    }).success,
    false,
  );
  const homework = buildTenantResourcePayload({
    ...resourceValues,
    type: "HOMEWORK",
    targetType: "INDIVIDUAL_STUDENTS",
    studentUserIds: [studentUserId],
    deadline: "2035-03-01T09:00",
  });
  assert.match(homework.resource.deadline, /^2035-03-01T/);
  assert.deepEqual(homework.resource.studentUserIds, [studentUserId]);
  const reflection = buildTenantResourcePayload({
    ...resourceValues,
    type: "REFLECTION",
    deadline: "2035-03-02T09:00",
  });
  assert.match(reflection.resource.deadline, /^2035-03-02T/);
  assert.equal(
    tenantResourceFormSchema.safeParse({
      ...resourceValues,
      type: "LINK",
      deadline: "2035-03-01T09:00",
    }).success,
    false,
  );
  assert.equal(
    tenantResourceFormSchema.safeParse({
      ...resourceValues,
      body: "",
      type: "LINK",
      externalUrl: "javascript:alert(1)",
    }).success,
    false,
  );
});

test("learning activity URL validation never throws while publishing", () => {
  assert.doesNotThrow(() =>
    tenantResourceFormSchema.safeParse({
      ...resourceValues,
      type: "LINK",
      externalUrl: "not a URL",
    }),
  );
  assert.equal(
    tenantResourceFormSchema.safeParse({
      ...resourceValues,
      type: "LINK",
      externalUrl: "not a URL",
    }).success,
    false,
  );
});

test("polls publish without body text or an external URL", () => {
  const payload = buildTenantResourcePayload({
    ...resourceValues,
    type: "POLL",
    body: "",
    pollOptionsText: "Option A\nOption B",
    externalUrl: "",
    deadline: "2035-03-02T09:00",
  });
  assert.deepEqual(payload.resource.pollOptions, ["Option A", "Option B"]);
  assert.equal(payload.resource.body, undefined);
  assert.equal(payload.resource.externalUrl, undefined);
});

test("learning activity drafts are tenant-scoped and recoverable", () => {
  const values = { ...resourceValues, title: "Unfinished poll" };
  const entries = new Map();
  const storage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
  const key = getTenantResourceDraftKey({
    school: { id: "school-1" },
    user: { id: "teacher-1" },
  });
  assert.equal(key, "edusphere:resource-draft:school-1:teacher-1");
  const draft = writeTenantResourceDraft(storage, key, values, 2);
  assert.equal(readTenantResourceDraft(storage, key).step, 2);
  assert.deepEqual(readTenantResourceDraft(storage, key).values, values);
  assert.ok(draft.savedAt);
  clearTenantResourceDraft(storage, key);
  assert.equal(readTenantResourceDraft(storage, key), null);
});

test("activity publishing uses a dedicated progressive creation route", async () => {
  const [routeSource, listSource, builderSource] = await Promise.all([
    readFile(new URL("../src/routes/route.jsx", import.meta.url), "utf8"),
    readFile(
      new URL(
        "../src/pages/Dashboard/Tenant/resources/TenantResources.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(
      new URL(
        "../src/pages/Dashboard/Tenant/resources/TenantResourceBuilder.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
  ]);
  assert.match(routeSource, /routes\.TENANT\.routes\.resourceBuilder\.path/);
  assert.match(listSource, /navigate\(routes\.TENANT\.routes\.resourceBuilder\.path\)/);
  assert.doesNotMatch(listSource, /TenantResourceDialog/);
  assert.match(builderSource, /<Progress/);
  assert.match(builderSource, /TenantResourceBuilderStepper/);
  assert.match(builderSource, /writeTenantResourceDraft/);
  assert.match(builderSource, /Review & publish/);
  assert.doesNotMatch(builderSource, /<DialogContent/);
});

test("resource filters, reviews, and client projection expose only intended fields", () => {
  assert.equal(
    buildTenantResourceSearchParams({
      page: 2,
      limit: 20,
      type: "HOMEWORK",
      state: "ARCHIVED",
    }),
    "page=2&limit=20&state=ARCHIVED&type=HOMEWORK",
  );
  assert.deepEqual(
    buildTenantHomeworkReviewPayload({ feedback: "  Good recovery.  " }),
    { review: { feedback: "Good recovery." } },
  );
  assert.equal(
    tenantHomeworkReviewSchema.safeParse({ feedback: "x".repeat(4001) })
      .success,
    false,
  );
  const projected = projectTenantResource({
    id: "resource-1",
    schoolId: "hidden-school",
    teacherUserId: "hidden-teacher",
    type: "NOTE",
    targetType: "WHOLE_CLASS",
    title: "Safe projection",
    archived: false,
    _count: { audiences: 2, acknowledgements: 1, submissions: 0 },
  });
  assert.equal(projected.schoolId, undefined);
  assert.equal(projected.teacherUserId, undefined);
  assert.equal(projected._count.audiences, 2);
  assert.equal(getTenantSafeExternalUrl("javascript:alert(1)"), null);
  assert.equal(
    getTenantSafeExternalUrl("https://example.edu/resource"),
    "https://example.edu/resource",
  );
});

test("planner payload is future-only, server-scoped, and fingerprint-stable", () => {
  const values = {
    eventType: "EXTRA_CLASS",
    title: "  Science revision  ",
    description: "  Bring the workbook.  ",
    startsAt: toLocalDateTime(plannerStart),
    endsAt: toLocalDateTime(plannerEnd),
    classSectionId,
    notifiesStudents: true,
  };
  const payload = buildTenantPlannerPayload(values);
  assert.equal(payload.event.title, "Science revision");
  assert.equal(
    new Date(payload.event.startsAt).getTime(),
    new Date(values.startsAt).getTime(),
  );
  assert.equal(payload.event.schoolId, undefined);
  assert.equal(payload.event.teacherUserId, undefined);
  assert.equal(payload.event.idempotencyKey, undefined);
  assert.equal(
    getTenantPlannerFingerprint(payload),
    getTenantPlannerFingerprint(buildTenantPlannerPayload(values)),
  );
});

test("planner event constraints prevent unsafe class and notification combinations", () => {
  const base = {
    eventType: "OTHER",
    title: "Future event",
    description: "",
    startsAt: toLocalDateTime(plannerStart),
    endsAt: "",
    classSectionId: "",
    notifiesStudents: false,
  };
  assert.equal(
    tenantPlannerFormSchema.safeParse({
      ...base,
      eventType: "REMEDIAL",
    }).success,
    false,
  );
  assert.equal(
    tenantPlannerFormSchema.safeParse({
      ...base,
      eventType: "STAFF_MEETING",
      classSectionId,
      notifiesStudents: true,
    }).success,
    false,
  );
  assert.equal(
    tenantPlannerFormSchema.safeParse({
      ...base,
      startsAt: "2020-01-01T09:00",
    }).success,
    false,
  );
});

test("planner ranges serialize as offset timestamps and remain bounded", () => {
  const query = new URLSearchParams(
    buildTenantPlannerSearchParams({
      page: 1,
      limit: 50,
      from: "2030-01-01",
      to: "2030-01-31",
      eventType: "OTHER",
      classSectionId,
    }),
  );
  assert.equal(query.get("page"), "1");
  assert.equal(query.get("limit"), "50");
  assert.equal(new Date(query.get("from")).getDate(), 1);
  assert.equal(new Date(query.get("to")).getDate(), 31);
  assert.equal(query.get("eventType"), "OTHER");
  assert.equal(query.get("classSectionId"), classSectionId);
  assert.deepEqual(
    getTenantPlannerFilterDefaults(new Date("2030-01-01T10:00:00Z")),
    {
      from: "2030-01-01",
      to: "2030-01-31",
      eventType: "ALL",
      classSectionId: "",
    },
  );
});

test("teaching context helpers expose mapped labels and safe student identifiers", () => {
  const classes = [
    {
      id: classSectionId,
      displayName: "Grade 6 · A",
      academicYear: { name: "2030-31" },
      subjects: [{ id: classSubjectId, subject: { name: "Science" } }],
    },
  ];
  assert.equal(
    getTenantTeachingClassLabel(classes[0]),
    "Grade 6 · A · 2030-31",
  );
  assert.equal(
    getTenantTeachingClassSubjects(classes, classSectionId)[0].id,
    classSubjectId,
  );
  assert.equal(
    getTenantTeachingStudentLabel({
      user: { fullName: "Student One" },
      enrollment: { rollNo: "R-01" },
      admissionNo: "A-01",
    }),
    "Student One · R-01 · A-01",
  );
});

test("teacher routes use the canonical API paths and permission slugs", () => {
  assert.equal(
    API_ENDPOINTS.SCHOOL.TEACHING_CONTEXT,
    "/school/teaching-context",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.TEACHING_CLASS_STUDENTS("class/value"),
    "/school/teaching-context/classes/class%2Fvalue/students",
  );
  assert.equal(API_ENDPOINTS.SCHOOL.RESOURCES, "/school/resources");
  assert.equal(API_ENDPOINTS.SCHOOL.PLANNER, "/school/planner");
  assert.deepEqual(QUERY_KEYS.TENANT.PLANNER, ["tenant-planner"]);
  assert.equal(PERMISSIONS.MANAGE_TENANT_RESOURCES, "resources:manage");
  assert.equal(PERMISSIONS.MANAGE_TENANT_PLANNER, "planner:manage");
  assert.equal(
    ROUTE_PERMISSIONS["/dashboard/tenant/resources"],
    "resources:manage",
  );
  assert.equal(
    ROUTE_PERMISSIONS["/dashboard/tenant/planner"],
    "planner:manage",
  );
});
