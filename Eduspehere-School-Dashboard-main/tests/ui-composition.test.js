import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const tenantRoot = new URL("../src/pages/Dashboard/Tenant/", import.meta.url);

const tenantJsxFiles = async (directory = tenantRoot) => {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const target = new URL(
        entry.name + (entry.isDirectory() ? "/" : ""),
        directory,
      );
      if (entry.isDirectory()) return tenantJsxFiles(target);
      return entry.name.endsWith(".jsx") ? [target] : [];
    }),
  );
  return nested.flat();
};

test("planner separates weekly review, event creation, and event management", async () => {
  const [planner, tabs] = await Promise.all([
    read("src/pages/Dashboard/Tenant/planner/TenantPlanner.jsx"),
    read("src/components/ui/tabs.jsx"),
  ]);

  for (const view of ["week", "schedule", "events"]) {
    assert.ok(
      planner.includes(`value="${view}"`),
      `${view} needs an explicit planner tab`,
    );
  }
  assert.ok(planner.includes("<TenantPlannerWeeklySchedule"));
  assert.ok(planner.includes("<TenantPlannerForm"));
  assert.ok(planner.includes("<TenantPlannerEventsPanel"));
  assert.ok(planner.includes("<WorkspaceTabsList"));
  assert.ok(tabs.includes("overflow-x-auto"));
  assert.equal(
    planner.match(/forceMount/g)?.length,
    3,
    "planner tab state should stay mounted while switching tasks",
  );
  assert.ok(!planner.includes("Append-only planner surface"));
});

test("every tenant tab surface uses the shared workspace tab standard", async () => {
  const files = await tenantJsxFiles();
  const tabSurfaces = [];

  for (const file of files) {
    const source = await readFile(file, "utf8");
    if (!source.includes("<Tabs")) continue;
    tabSurfaces.push(file.pathname);
    assert.equal(
      source.includes("<TabsList") || source.includes("<TabsTrigger"),
      false,
      `${file.pathname} uses raw tab styling`,
    );
    assert.ok(
      source.includes("<WorkspaceTabsList") &&
        source.includes("<WorkspaceTabsTrigger"),
      `${file.pathname} must use the workspace tab components`,
    );
  }

  assert.ok(
    tabSurfaces.length >= 12,
    "expected all tenant tab surfaces to be checked",
  );
});

test("workspace tab triggers support consistent decorative icons", async () => {
  const tabs = await read("src/components/ui/tabs.jsx");

  assert.match(tabs, /\(\{ className, icon, children, \.\.\.props \}, ref\)/);
  assert.ok(tabs.includes('aria-hidden="true"'));
  assert.ok(tabs.includes("[&_svg]:size-4"));
  assert.ok(tabs.includes("[&_svg]:shrink-0"));
});

test("custom card padding is not overridden at responsive breakpoints", async () => {
  const card = await read("src/components/ui/card.jsx");

  assert.ok(card.includes('cn("min-w-0 p-5 pt-0", className)'));
  assert.equal(card.includes("sm:pt-0"), false);
});

test("staff shells bound wide content to the viewport on mobile", async () => {
  const [sidebar, tenantShell, systemShell, dialog, tabs, table, rules] =
    await Promise.all([
      read("src/components/ui/sidebar.jsx"),
      read("src/pages/Dashboard/Tenant/components/TenantDashboardShell.jsx"),
      read("src/layout/SystemAdminDashboardLayout.jsx"),
      read("src/components/ui/dialog.jsx"),
      read("src/components/ui/tabs.jsx"),
      read("src/components/ui/table.jsx"),
      read("docs/UI_COMPOSITION_RULES.md"),
    ]);

  assert.ok(sidebar.includes("w-full min-w-0 max-w-full"));
  assert.ok(tenantShell.includes("overflow-x-clip"));
  assert.ok(systemShell.includes("overflow-x-clip"));
  assert.ok(dialog.includes("w-[calc(100%-1.5rem)]"));
  assert.ok(tabs.includes("overflow-x-auto overscroll-x-contain"));
  assert.ok(table.includes("max-w-full overflow-auto overscroll-x-contain"));
  assert.ok(table.includes("w-max min-w-full table-auto"));
  assert.ok(table.includes("h-10 whitespace-nowrap"));
  assert.match(rules, /document-level\s+horizontal scrollbar/i);
  assert.match(rules, /character-by-character wrapping/i);
});

test("the dashboard keeps a tracked progressive-disclosure review gate", async () => {
  const [readme, rules] = await Promise.all([
    read("README.md"),
    read("docs/UI_COMPOSITION_RULES.md"),
  ]);

  assert.match(readme, /UI composition and progressive-disclosure rules/);
  assert.match(rules, /one primary task/i);
  assert.match(
    rules,
    /Do not stack more than two independent full-width task surfaces/i,
  );
  assert.match(rules, /scroll horizontally on narrow screens/i);
  assert.match(rules, /never expose API, database, projection/i);
});
