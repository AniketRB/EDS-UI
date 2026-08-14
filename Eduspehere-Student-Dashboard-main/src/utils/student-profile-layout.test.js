import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("student profile is a dedicated, tabbed, upbeat visual workspace", async () => {
  const [routeSource, pageSource, overviewSource, shellSource] =
    await Promise.all([
      read("routes/route.jsx"),
      read("pages/Profile/StudentProfilePage.jsx"),
      read("pages/Profile/components/StudentProfileOverview.jsx"),
      read("layout/DashboardLayout.jsx"),
    ]);

  assert.ok(routeSource.includes("<StudentProfilePage />"));
  assert.ok(pageSource.includes("<WorkspaceTabsList"));
  assert.ok(pageSource.includes("Overview"));
  assert.ok(pageSource.includes("Achievements"));
  assert.ok(pageSource.includes("Activity"));
  assert.ok(overviewSource.includes('role="tabpanel"'));
  assert.ok(overviewSource.includes("profile-hero"));
  assert.ok(overviewSource.includes("PersonalOrbit"));
  assert.ok(pageSource.includes("min-w-fit"));
  assert.ok(pageSource.includes("overflow-x-clip"));
  assert.ok(overviewSource.includes("[overflow-wrap:anywhere]"));
  assert.ok(shellSource.includes("min-w-0 max-w-full overflow-x-clip"));
});
