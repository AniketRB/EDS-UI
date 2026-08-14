import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  getCurrentTenantNavigationEntry,
  isTenantNavigationPathActive,
} from "../src/pages/Dashboard/Tenant/utils/tenantNavigation.utils.js";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("role-aware navigation preserves every tenant workspace destination", async () => {
  const source = await read(
    "src/pages/Dashboard/Tenant/hooks/useTenantNavigation.js",
  );
  const destinations = [
    "overview",
    "staffProfile",
    "profile",
    "academicSetup",
    "users",
    "rbac",
    "configuration",
    "growth",
    "staffActivity",
    "anomalies",
    "resources",
    "quizzes",
    "planner",
    "spark",
    "wall",
    "achievements",
    "honourBoard",
    "echo",
    "notifications",
    "announcements",
    "workUpdates",
    "drop",
    "audit",
    "viewingAs",
  ];
  for (const destination of destinations) {
    assert.match(
      source,
      new RegExp(`routes\\.TENANT\\.routes\\.${destination}\\.path`),
    );
  }
  for (const chapter of [
    "People & school",
    "Teaching & learning",
    "Progress & insight",
    "Communication",
    "Trust & governance",
  ]) {
    assert.ok(source.includes(chapter), `${chapter} chapter is missing`);
  }
});

test("tenant navigation highlights exact, nested, and related detail routes", () => {
  const entries = [
    { path: "/dashboard/tenant/echo" },
    {
      path: "/dashboard/tenant/people",
      relatedPaths: ["/dashboard/tenant/students/:studentUserId/profile"],
    },
  ];
  assert.equal(
    isTenantNavigationPathActive("/dashboard/tenant/echo", entries[0]),
    true,
  );
  assert.equal(
    isTenantNavigationPathActive(
      "/dashboard/tenant/echo/moderation/overdue",
      entries[0],
    ),
    true,
  );
  assert.equal(
    getCurrentTenantNavigationEntry(
      entries,
      "/dashboard/tenant/students/student-1/profile",
      entries[0],
    ),
    entries[1],
  );
});

test("substantial activity data uses dedicated routes instead of dialogs", async () => {
  const [routesSource, spark, resources, drop, audit] = await Promise.all([
    read("src/routes/route.jsx"),
    read("src/pages/Dashboard/Tenant/spark/TenantSparkActivity.jsx"),
    read("src/pages/Dashboard/Tenant/resources/TenantResourceResponses.jsx"),
    read("src/pages/Dashboard/Tenant/drop/TenantDropDetail.jsx"),
    read("src/pages/Dashboard/Tenant/audit/TenantAuditDetail.jsx"),
  ]);

  for (const route of [
    "sparkActivity",
    "resourceResponses",
    "dropDetail",
    "auditDetail",
  ]) {
    assert.ok(
      routesSource.includes(`routes.TENANT.routes.${route}.path`),
      `${route} must be addressable`,
    );
  }
  for (const [name, source] of Object.entries({
    spark,
    resources,
    drop,
    audit,
  })) {
    assert.equal(
      source.includes("DialogContent"),
      false,
      `${name} regressed to a dialog`,
    );
    assert.ok(source.includes("useParams"), `${name} must survive deep links`);
  }
});

test("detail screens use browser back with a safe direct-entry fallback", async () => {
  const [backButton, spark, resources, drop, audit] = await Promise.all([
    read("src/pages/Dashboard/Tenant/components/TenantBackButton.jsx"),
    read("src/pages/Dashboard/Tenant/spark/components/TenantSparkPrompts.jsx"),
    read("src/pages/Dashboard/Tenant/resources/TenantResources.jsx"),
    read("src/pages/Dashboard/Tenant/drop/TenantDrop.jsx"),
    read("src/pages/Dashboard/Tenant/audit/TenantAudit.jsx"),
  ]);
  assert.ok(backButton.includes("navigate(-1)"));
  assert.ok(backButton.includes('location.key !== "default"'));
  assert.ok(backButton.includes("isSafeTenantPath"));
  for (const source of [spark, resources, drop, audit]) {
    assert.ok(source.includes("returnTo"));
    assert.ok(source.includes("location.pathname"));
  }
});

test("progressive layouts retain critical actions behind tabs, dialogs, and the workspace sheet", async () => {
  const [shell, academic, users, admin, teacher] = await Promise.all([
    read("src/pages/Dashboard/Tenant/components/TenantDashboardShell.jsx"),
    read("src/pages/Dashboard/Tenant/academic/TenantAcademicSetup.jsx"),
    read("src/pages/Dashboard/Tenant/users/TenantUsers.jsx"),
    read(
      "src/pages/Dashboard/Tenant/dashboard/components/AdminDashboardView.jsx",
    ),
    read(
      "src/pages/Dashboard/Tenant/dashboard/components/TeacherDashboardView.jsx",
    ),
  ]);
  assert.ok(shell.includes("TenantWorkspaceMap"));
  assert.ok(
    shell.includes("<Outlet"),
    "route content outlet must remain mounted",
  );
  for (const form of [
    "AcademicYearForm",
    "GradeLevelForm",
    "SectionForm",
    "SubjectForm",
    "ClassSectionForm",
    "ClassSubjectForm",
  ])
    assert.ok(academic.includes(form));
  for (const action of [
    "StudentRosterDialog",
    "OneTimeCredentialsDialog",
    "RotateStudentCredentialDialog",
    "BulkImportTenantUsersDialog",
    "InviteTenantUserDialog",
  ])
    assert.ok(users.includes(action));
  for (const tab of ["today", "pulse", "classes"])
    assert.ok(admin.includes(`value="${tab}"`));
  for (const tab of ["today", "classes", "work"])
    assert.ok(teacher.includes(`value="${tab}"`));
});

test("runtime control markup preserves stable rows, unique options, and valid form nesting", async () => {
  const [growth, announcementFilters, studentPicker] = await Promise.all([
    read("src/pages/Dashboard/Tenant/growth/utils/tenantGrowth.utils.js"),
    read(
      "src/pages/Dashboard/Tenant/announcements/components/TenantAnnouncementFilters.jsx",
    ),
    read(
      "src/pages/Dashboard/Tenant/wall/components/TenantWallStudentPicker.jsx",
    ),
  ]);

  assert.ok(
    growth.includes("classSection.id ?? classSection.classSectionId"),
    "class ranking rows need the backend classSectionId fallback",
  );
  assert.ok(
    announcementFilters.includes('.filter(([value]) => value !== "ALL")'),
    "the all-audiences option must not be rendered twice",
  );
  assert.equal(
    studentPicker.match(/<form\b/g)?.length ?? 0,
    0,
    "student search controls may be embedded in a parent post form",
  );
  assert.equal(
    studentPicker.match(/role="search"/g)?.length,
    2,
    "both student pickers should retain semantic search regions",
  );
});
