import assert from "node:assert/strict";
import test from "node:test";
import {
  clearTenantQuizDraft,
  getTenantQuizDraftKey,
  readTenantQuizDraft,
  writeTenantQuizDraft,
} from "../src/pages/Dashboard/Tenant/quizzes/utils/tenantQuizDraft.utils.js";

const createStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
};

test("quiz draft key is scoped to the school and staff identity", () => {
  assert.equal(
    getTenantQuizDraftKey({
      school: { id: "school-1" },
      user: { id: "teacher-1" },
    }),
    "edusphere:quiz-draft:school-1:teacher-1",
  );
});

test("quiz draft storage safely round-trips and clears values", () => {
  const storage = createStorage();
  const saved = writeTenantQuizDraft(
    storage,
    "draft",
    { title: "Cells" },
    2,
  );

  assert.equal(saved.step, 2);
  assert.deepEqual(readTenantQuizDraft(storage, "draft").values, {
    title: "Cells",
  });

  clearTenantQuizDraft(storage, "draft");
  assert.equal(readTenantQuizDraft(storage, "draft"), null);
});

test("quiz draft storage ignores malformed or unknown versions", () => {
  const storage = createStorage();
  storage.setItem("draft", "{broken");
  assert.equal(readTenantQuizDraft(storage, "draft"), null);

  storage.setItem(
    "draft",
    JSON.stringify({ version: 2, values: { title: "Old" } }),
  );
  assert.equal(readTenantQuizDraft(storage, "draft"), null);
});
