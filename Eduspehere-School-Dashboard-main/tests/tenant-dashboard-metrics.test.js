import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("teacher dashboard preserves the backend unique scoped-student count", async () => {
  const projection = await read(
    "src/pages/Dashboard/Tenant/dashboard/utils/tenantDashboard.utils.js",
  );

  assert.ok(
    projection.includes(
      "scopedStudentCount: Number(payload.scopedStudentCount ?? 0)",
    ),
  );
  assert.equal(projection.includes("sum + row.studentCount"), false);
});

test("dashboard metrics are compact links to permission-safe workspaces", async () => {
  const [card, admin, teacher] = await Promise.all([
    read(
      "src/pages/Dashboard/Tenant/dashboard/components/DashboardMetricCard.jsx",
    ),
    read(
      "src/pages/Dashboard/Tenant/dashboard/components/AdminDashboardView.jsx",
    ),
    read(
      "src/pages/Dashboard/Tenant/dashboard/components/TeacherDashboardView.jsx",
    ),
  ]);

  assert.ok(card.includes("<Link"));
  assert.ok(card.includes("min-h-32"));
  assert.ok(card.includes("ArrowUpRight"));
  assert.ok(admin.includes('label="Active students"'));
  assert.ok(admin.includes("routes.TENANT.routes.people.path"));
  assert.ok(teacher.includes('label="Students in scope"'));
  assert.ok(teacher.includes("data.scopedStudentCount"));
  assert.equal(teacher.includes("sum + row.studentCount"), false);
});
