import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  buildTenantQuizEditValues,
  buildTenantQuizPayload,
  buildTenantQuizSearchParams,
  buildTenantQuizUpdatePayload,
  canAccessTenantQuizzes,
  getTenantQuizActionNotice,
  normalizeTenantQuizPagination,
} from "../src/pages/Dashboard/Tenant/quizzes/utils/tenantQuizzes.utils.js";

const classSectionId = "ef69a9aa-e0c5-4cb4-97f5-b551bf2bd8ee";
const classSubjectId = "92fe48ea-5094-4914-b6f9-4ed5d36217bd";
const imageAssetId = "82b7f098-8567-41dd-a410-49e252b075ed";

const context = {
  user: { kind: "TEACHER" },
  permissions: ["quiz:manage"],
  features: [{ key: "quiz.enabled", enabled: true }],
};

test("quiz access requires teacher kind, canonical permission, and enabled feature", () => {
  assert.equal(canAccessTenantQuizzes(context), true);
  assert.equal(
    canAccessTenantQuizzes({ ...context, user: { kind: "PRINCIPAL" } }),
    false,
  );
  assert.equal(canAccessTenantQuizzes({ ...context, permissions: [] }), false);
  assert.equal(
    canAccessTenantQuizzes({
      ...context,
      features: [{ key: "quiz.enabled", enabled: false }],
    }),
    false,
  );
});

test("quiz payload normalizes dates and omits blank optional text", () => {
  const payload = buildTenantQuizPayload({
    classSectionId,
    classSubjectId,
    title: "Science checkpoint",
    description: "",
    instructions: "Choose carefully.",
    availabilityMode: "SCHEDULED",
    availableFrom: "2099-07-20T09:00",
    deadline: "2099-07-20T10:00",
    answerKeyUnlockAt: "2099-07-20T10:00",
    questions: [
      {
        type: "TRUE_FALSE",
        text: "<p>Water <strong>freezes</strong> at zero degrees Celsius.</p>",
        imageAssetId,
        explanation: "",
        points: 2,
        options: [
          { text: "True", imageAssetId, isCorrect: true },
          { text: "False", imageAssetId: "", isCorrect: false },
        ],
      },
    ],
  });
  assert.equal(payload.quiz.classSectionId, classSectionId);
  assert.equal(payload.quiz.description, undefined);
  assert.equal(payload.quiz.instructions, "Choose carefully.");
  assert.match(payload.quiz.availableFrom, /^2099-07-20T/);
  assert.match(payload.quiz.deadline, /^2099-07-20T/);
  assert.equal(payload.quiz.questions[0].explanation, undefined);
  assert.equal(
    payload.quiz.questions[0].text,
    "<p>Water <strong>freezes</strong> at zero degrees Celsius.</p>",
  );
  assert.equal(payload.quiz.questions[0].imageAssetId, imageAssetId);
  assert.equal(payload.quiz.questions[0].options[0].imageAssetId, imageAssetId);
  assert.equal(payload.quiz.questions[0].options[1].imageAssetId, undefined);
});

test("quiz filtering is bounded and pagination is defensive", () => {
  const params = new URLSearchParams(
    buildTenantQuizSearchParams({
      page: 2,
      limit: 20,
      status: "SCHEDULED",
      classSectionId,
    }),
  );
  assert.equal(params.get("page"), "2");
  assert.equal(params.get("status"), "SCHEDULED");
  assert.equal(params.get("classSectionId"), classSectionId);
  assert.throws(() =>
    buildTenantQuizSearchParams({
      page: 1,
      limit: 20,
      status: "MISSED",
      classSectionId: "",
    }),
  );
  assert.deepEqual(
    normalizeTenantQuizPagination(null, { page: 3, limit: 20 }),
    {
      page: 3,
      limit: 20,
      total: 0,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    },
  );
});

test("quiz editor restores Media Vault references and sends lifecycle-bounded updates", () => {
  const data = {
    quiz: {
      classSection: { id: classSectionId },
      classSubjectId,
      title: "Existing quiz",
      description: null,
      instructions: "Read carefully",
      lifecycleState: "SCHEDULED",
      availableFrom: "2099-07-20T09:00:00.000Z",
      deadline: "2099-07-20T10:00:00.000Z",
      answerKeyUnlockAt: "2099-07-20T10:00:00.000Z",
      updatedAt: "2099-07-19T10:00:00.000Z",
      editPolicy: { mode: "FULL" },
    },
    questionAnalytics: [
      {
        type: "TRUE_FALSE",
        text: "The sky appears blue.",
        imageAsset: { id: imageAssetId },
        explanation: null,
        points: 1,
        options: [
          { text: "True", imageAsset: null, isCorrect: true },
          { text: "False", imageAsset: null, isCorrect: false },
        ],
      },
    ],
  };
  const values = buildTenantQuizEditValues(data);
  assert.equal(values.questions[0].imageAssetId, imageAssetId);
  assert.equal(values.availabilityMode, "SCHEDULED");
  const update = buildTenantQuizUpdatePayload(values, data.quiz);
  assert.equal(update.update.mode, "FULL");
  assert.equal(update.update.expectedUpdatedAt, data.quiz.updatedAt);

  const active = buildTenantQuizUpdatePayload(values, {
    ...data.quiz,
    editPolicy: { mode: "ACTIVE_CONFIGURATION" },
  });
  assert.equal(active.update.mode, "ACTIVE_CONFIGURATION");
  assert.equal(active.update.configuration.questions, undefined);
  assert.equal(active.update.configuration.title, "Existing quiz");
});

test("quiz action notices distinguish idempotent reminder retries", () => {
  assert.deepEqual(getTenantQuizActionNotice("REMIND", { recipientCount: 2 }), {
    title: "Reminder sent",
    message: "2 current non-attempters were notified.",
  });
  assert.equal(
    getTenantQuizActionNotice("REMIND", {
      recipientCount: 1,
      idempotentReplay: true,
    }).title,
    "Reminder already sent",
  );
});

test("quiz records open in a dedicated tabbed workspace instead of analytics dialogs", async () => {
  const [routesSource, listSource, detailSource] = await Promise.all([
    readFile(new URL("../src/routes/route.jsx", import.meta.url), "utf8"),
    readFile(
      new URL(
        "../src/pages/Dashboard/Tenant/quizzes/TenantQuizzes.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(
      new URL(
        "../src/pages/Dashboard/Tenant/quizzes/TenantQuizDetail.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
  ]);

  assert.match(routesSource, /routes\.TENANT\.routes\.quizDetail\.path/);
  assert.match(routesSource, /routes\.TENANT\.routes\.quizEditor\.path/);
  assert.match(listSource, /quizDetail\.getPath\(quiz\.id\)/);
  assert.doesNotMatch(listSource, /TenantQuizAnalyticsDialog/);
  assert.match(detailSource, /quizEditor\.getPath\(quiz\.id\)/);
  for (const tab of ["overview", "participants", "questions", "settings"]) {
    assert.match(detailSource, new RegExp(`value="${tab}"`));
  }
});
