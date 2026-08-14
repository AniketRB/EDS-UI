import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("student Echo uses the shared responsive workspace tabs", async () => {
  const [tabs, echo] = await Promise.all([
    read("components/ui/workspace-tabs.jsx"),
    read("pages/Echo/StudentEchoPage.jsx"),
  ]);

  assert.ok(tabs.includes('role="tablist"'));
  assert.ok(tabs.includes('role="tab"'));
  assert.ok(tabs.includes("overflow-x-auto"));
  assert.ok(tabs.includes("flex-1"));
  assert.ok(tabs.includes("bg-background text-foreground shadow-sm"));
  assert.ok(tabs.includes('"ArrowLeft"'));
  assert.ok(tabs.includes('"ArrowRight"'));
  assert.ok(echo.includes("<WorkspaceTabsList"));
  assert.equal(echo.includes("grid grid-cols-3"), false);
  assert.ok(echo.includes('role="tabpanel"'));
});
