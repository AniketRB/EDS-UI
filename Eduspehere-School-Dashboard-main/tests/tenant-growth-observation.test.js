import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { tenantGrowthObservationSchema } from "../src/pages/Dashboard/Tenant/growth/schemas/tenantGrowth.schemas.js";
import { buildTenantGrowthObservationPayload } from "../src/pages/Dashboard/Tenant/growth/utils/tenantGrowth.utils.js";

const studentId = "11111111-1111-4111-8111-111111111111";
const firstTagId = "22222222-2222-4222-8222-222222222222";
const secondTagId = "33333333-3333-4333-8333-333333333333";

test("Growth observations require multi-tag feedback and a zero-to-ten rating", () => {
  const payload = buildTenantGrowthObservationPayload({
    studentId,
    tagIds: [firstTagId, secondTagId],
    feedback:
      "  Collaborated consistently and helped a peer complete the task.  ",
    rating: 9,
  });
  assert.deepEqual(payload, {
    studentId,
    tagIds: [firstTagId, secondTagId],
    feedback: "Collaborated consistently and helped a peer complete the task.",
    rating: 9,
  });
  assert.equal(
    tenantGrowthObservationSchema.safeParse({ ...payload, tagIds: [] }).success,
    false,
  );
  assert.equal(
    tenantGrowthObservationSchema.safeParse({ ...payload, feedback: "" })
      .success,
    false,
  );
  assert.equal(
    tenantGrowthObservationSchema.safeParse({ ...payload, rating: 11 }).success,
    false,
  );
});

test("observation UI uses focused tag groups and an accessible rating slider", async () => {
  const source = await readFile(
    new URL(
      "../src/pages/Dashboard/Tenant/growth/components/GrowthObservationDialog.jsx",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(source, /Strengths/);
  assert.match(source, /Concerns/);
  assert.match(source, /name="tagIds"/);
  assert.match(source, /name="feedback"/);
  assert.match(source, /type="range"/);
  assert.match(source, /min="0"/);
  assert.match(source, /max="10"/);
  assert.match(source, /bounded\s+Growth\s+evidence/);
  assert.doesNotMatch(source, /eligible points/);
  assert.match(source, /never\s+deduct\s+points\s+directly/);
});

test("configuration places achievement category policy inside Growth and learning", async () => {
  const [workspace, manager, hooks] = await Promise.all([
    readFile(
      new URL(
        "../src/pages/Dashboard/SystemAdmin/Schools/workspace/configuration/components/ConfigurationWorkspace.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(
      new URL(
        "../src/pages/Dashboard/Tenant/achievements/components/TenantAchievementCategoryManager.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(
      new URL(
        "../src/pages/Dashboard/Tenant/configuration/hooks/useAchievementCategoryConfiguration.js",
        import.meta.url,
      ),
      "utf8",
    ),
  ]);
  assert.match(workspace, /includesAchievementCategories: true/);
  assert.match(workspace, /section\.includesAchievementCategories/);
  assert.doesNotMatch(workspace, /value="observation-categories"/);
  assert.match(workspace, /schoolId=\{schoolId\}/);
  assert.match(workspace, /tenantMode=\{tenantMode\}/);
  assert.match(manager, /Minimum points/);
  assert.match(manager, /Maximum points/);
  assert.match(manager, /Growth weight/);
  assert.match(manager, /readOnly/);
  assert.match(manager, /aria-expanded=\{expanded\}/);
  assert.match(manager, /Manage categories/);
  assert.match(manager, /aria-expanded=\{editing\}/);
  assert.match(manager, /!readOnly && creating/);
  assert.match(hooks, /SCHOOL_ACHIEVEMENT_CATEGORIES/);
  assert.match(hooks, /tenantMode \|\| Boolean\(schoolId\)/);
});
