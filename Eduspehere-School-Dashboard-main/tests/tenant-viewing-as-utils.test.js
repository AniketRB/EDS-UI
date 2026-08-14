import assert from "node:assert/strict";
import test from "node:test";
import { tenantViewingAsReasonSchema } from "../src/pages/Dashboard/Tenant/viewing-as/schemas/tenantViewingAs.schemas.js";
import {
  VIEWING_AS_HEADER,
  VIEWING_AS_QUERY_PARAM,
  VIEWING_AS_SESSION_STORAGE_KEY,
  buildStudentViewingAsUrl,
  buildTeacherViewingAsPath,
  buildViewingAsStartPayload,
  buildViewingAsTargetSearchParams,
  canManageTenantViewingAs,
  clearViewingAsSession,
  formatViewingAsCountdown,
  getViewingAsRequestPolicy,
  initializeViewingAsFromLocation,
  projectViewingAsSession,
  projectViewingAsTarget,
  readViewingAsSession,
  writeViewingAsSession,
} from "../src/pages/Dashboard/Tenant/viewing-as/utils/tenantViewingAs.utils.js";
import { validateTenantContext } from "../src/pages/Dashboard/Tenant/utils/tenantContext.utils.js";
import { API_ENDPOINTS, QUERY_KEYS } from "../src/utils/api.constants.js";
import {
  PERMISSIONS,
  ROUTE_PERMISSIONS,
} from "../src/utils/permissions.constants.js";

const sessionId = "11111111-1111-4111-8111-111111111111";
const teacherId = "22222222-2222-4222-8222-222222222222";
const studentId = "33333333-3333-4333-8333-333333333333";
const principalId = "44444444-4444-4444-8444-444444444444";
const schoolId = "55555555-5555-4555-8555-555555555555";

class MemoryStorage {
  constructor() {
    this.values = new Map();
  }

  getItem(key) {
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }

  removeItem(key) {
    this.values.delete(key);
  }
}

const teacherTarget = {
  id: teacherId,
  kind: "TEACHER",
  fullName: "  Ada Teacher  ",
  avatarUrl: "https://media.example.edu/ada.jpg",
  email: "must-not-leak@example.edu",
  phone: "+910000000000",
  roles: [
    { slug: "teacher", name: "Teacher", id: "internal-role" },
  ],
  profile: {
    employeeNo: " T-001 ",
    title: " Senior Teacher ",
    salary: 500000,
    assignments: [
      {
        role: "CLASS_TEACHER",
        classSection: "Grade 6 A",
        classSectionId: "internal-class",
      },
    ],
  },
};

const studentTarget = {
  id: studentId,
  kind: "STUDENT",
  fullName: "Sam Student",
  roles: [{ slug: "student", name: "Student" }],
  profile: {
    admissionNo: "A-101",
    classSection: "Grade 6 A",
    guardianName: "must not leak",
  },
};

test("Viewing As projections retain only safe target and session fields", () => {
  const teacher = projectViewingAsTarget(teacherTarget);
  assert.equal(teacher.fullName, "Ada Teacher");
  assert.deepEqual(teacher.roles, [{ slug: "teacher", name: "Teacher" }]);
  assert.deepEqual(teacher.profile.assignments, [
    { role: "CLASS_TEACHER", classSection: "Grade 6 A" },
  ]);
  assert.equal(JSON.stringify(teacher).includes("must-not-leak"), false);
  assert.equal(JSON.stringify(teacher).includes("salary"), false);

  const student = projectViewingAsTarget(studentTarget);
  assert.deepEqual(student.profile, {
    admissionNo: "A-101",
    classSection: "Grade 6 A",
  });
  assert.equal(JSON.stringify(student).includes("guardian"), false);

  const session = projectViewingAsSession({
    id: sessionId,
    readOnly: true,
    startedAt: "2030-01-01T10:00:00.000Z",
    expiresAt: "2030-01-01T10:30:00.000Z",
    target: teacherTarget,
    reason: "not returned",
    adminUserId: principalId,
  });
  assert.equal(session.id, sessionId);
  assert.equal(session.readOnly, true);
  assert.equal(session.reason, undefined);
  assert.equal(session.adminUserId, undefined);
  assert.equal(
    projectViewingAsSession({ id: sessionId, returnPath: "//evil.example" })
      .returnPath,
    "/dashboard/tenant/viewing-as",
  );
});

test("sessionStorage lifecycle consumes and removes the one-time URL parameter", () => {
  const storage = new MemoryStorage();
  const replaced = [];
  const session = initializeViewingAsFromLocation({
    location: {
      href: `https://staff.example.edu/dashboard/tenant/overview?tab=week&${VIEWING_AS_QUERY_PARAM}=${sessionId}#today`,
    },
    history: {
      state: { preserved: true },
      replaceState: (...args) => replaced.push(args),
    },
    storage,
  });
  assert.equal(session.id, sessionId);
  assert.equal(readViewingAsSession(storage).id, sessionId);
  assert.equal(
    storage.getItem(VIEWING_AS_SESSION_STORAGE_KEY).includes(sessionId),
    true,
  );
  assert.deepEqual(replaced, [
    [{ preserved: true }, "", "/dashboard/tenant/overview?tab=week#today"],
  ]);

  writeViewingAsSession(storage, {
    ...session,
    target: teacherTarget,
    expiresAt: "2030-01-01T10:30:00.000Z",
  });
  assert.equal(readViewingAsSession(storage).target.id, teacherId);
  clearViewingAsSession(storage);
  assert.equal(readViewingAsSession(storage), null);

  writeViewingAsSession(null, { id: sessionId, target: teacherTarget });
  assert.equal(readViewingAsSession(null).id, sessionId);
  clearViewingAsSession(null);
  assert.equal(readViewingAsSession(null), null);
});

test("preview request policy attaches the header only to reads and blocks writes", () => {
  assert.deepEqual(
    getViewingAsRequestPolicy({
      method: "get",
      url: "/school/context",
      sessionId,
    }),
    { attachHeader: true, blockRequest: false, controlRequest: false },
  );
  assert.equal(
    getViewingAsRequestPolicy({
      method: "HEAD",
      url: "/school/resources",
      sessionId,
    }).attachHeader,
    true,
  );
  assert.equal(
    getViewingAsRequestPolicy({
      method: "POST",
      url: "/school/wall",
      sessionId,
    }).blockRequest,
    true,
  );
  assert.deepEqual(
    getViewingAsRequestPolicy({
      method: "PATCH",
      url: API_ENDPOINTS.SCHOOL.VIEWING_AS_SESSION_END(sessionId),
      sessionId,
    }),
    { attachHeader: false, blockRequest: false, controlRequest: true },
  );
  assert.equal(
    getViewingAsRequestPolicy({
      method: "POST",
      url: API_ENDPOINTS.AUTH.REFRESH_TOKEN,
      sessionId,
    }).blockRequest,
    false,
  );
  assert.equal(VIEWING_AS_HEADER, "X-Viewing-As-Session");
});

test("target filters and session payload match the strict backend contract", () => {
  assert.equal(
    buildViewingAsTargetSearchParams({
      page: 2,
      limit: 20,
      search: "  Ada   Teacher ",
      kind: "TEACHER",
    }),
    "page=2&limit=20&search=Ada+Teacher&kind=TEACHER",
  );
  assert.deepEqual(
    buildViewingAsStartPayload(
      teacherId,
      "  Reproduce   the mapped teacher support issue.  ",
    ),
    {
      session: {
        targetUserId: teacherId,
        reason: "Reproduce the mapped teacher support issue.",
      },
    },
  );
  assert.equal(
    tenantViewingAsReasonSchema.safeParse({ reason: "too short" }).success,
    false,
  );
  assert.equal(
    tenantViewingAsReasonSchema.safeParse({
      reason: "Reproduce the reported teacher navigation issue.",
    }).success,
    true,
  );
});

test("teacher and student handoffs carry one removable session parameter", () => {
  assert.equal(
    buildTeacherViewingAsPath("/dashboard/tenant/overview", sessionId),
    `/dashboard/tenant/overview?${VIEWING_AS_QUERY_PARAM}=${sessionId}`,
  );
  assert.equal(
    buildStudentViewingAsUrl(
      "https://student.example.edu/app?school=alpha#home",
      sessionId,
      "https://staff.example.edu",
    ),
    `https://student.example.edu/app?school=alpha&${VIEWING_AS_QUERY_PARAM}=${sessionId}#home`,
  );
  assert.equal(buildStudentViewingAsUrl("javascript:alert(1)", sessionId), null);
});

test("Viewing As is gated to an authorized tenant administrator", () => {
  assert.equal(
    canManageTenantViewingAs({
      user: { kind: "PRINCIPAL" },
      permissions: ["viewing-as:manage"],
    }),
    true,
  );
  assert.equal(
    canManageTenantViewingAs({
      user: { kind: "TEACHER" },
      permissions: ["viewing-as:manage"],
    }),
    false,
  );
  assert.equal(
    canManageTenantViewingAs({
      user: { kind: "PRINCIPAL" },
      permissions: [],
    }),
    false,
  );
});

test("tenant context validates the projected teacher without replacing the admin", () => {
  const administrator = {
    id: principalId,
    kind: "PRINCIPAL",
    schoolId,
    permissions: ["viewing-as:manage"],
  };
  const context = {
    user: {
      id: teacherId,
      kind: "TEACHER",
      schoolId,
      mustChangePassword: false,
    },
    school: { id: schoolId },
    roles: [],
    permissions: [],
    availableRoles: [],
    features: [],
    configuration: [],
  };
  const preview = projectViewingAsSession({
    id: sessionId,
    readOnly: true,
    target: teacherTarget,
  });
  assert.deepEqual(validateTenantContext(administrator, context, preview), {
    valid: true,
    reason: null,
  });
  assert.equal(validateTenantContext(administrator, context).valid, false);
  assert.equal(
    validateTenantContext(administrator, context, {
      ...preview,
      target: { ...preview.target, id: studentId },
    }).valid,
    false,
  );
  assert.equal(
    validateTenantContext(
      administrator,
      { ...context, user: { ...context.user, kind: "STUDENT" } },
      preview,
    ).valid,
    false,
  );
});

test("expiry copy and route constants remain deterministic", () => {
  assert.deepEqual(
    formatViewingAsCountdown("2030-01-01T10:30:00.000Z", Date.parse("2030-01-01T10:29:00.000Z")),
    { expired: false, label: "01:00 remaining" },
  );
  assert.deepEqual(
    formatViewingAsCountdown("2030-01-01T10:30:00.000Z", Date.parse("2030-01-01T10:31:00.000Z")),
    { expired: true, label: "Expired" },
  );
  assert.equal(PERMISSIONS.MANAGE_TENANT_VIEWING_AS, "viewing-as:manage");
  assert.equal(
    ROUTE_PERMISSIONS["/dashboard/tenant/viewing-as"],
    "viewing-as:manage",
  );
  assert.equal(API_ENDPOINTS.SCHOOL.VIEWING_AS_TARGETS, "/school/viewing-as/targets");
  assert.equal(
    API_ENDPOINTS.SCHOOL.VIEWING_AS_SESSIONS,
    "/school/viewing-as/sessions",
  );
  assert.deepEqual(QUERY_KEYS.TENANT.VIEWING_AS_TARGETS, [
    "tenant-viewing-as-targets",
  ]);
});
