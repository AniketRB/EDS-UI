import assert from "node:assert/strict";
import test from "node:test";
import {
  buildQuizAnswerBody,
  buildQuizSubmissionBody,
  normalizeSavedQuizAnswerResponse,
  normalizeStudentQuizListResponse,
  normalizeStudentQuizResultResponse,
  normalizeStudentQuizStartResponse,
} from "./quiz.js";

const quizId = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";
const attemptId = "ea73560c-4f4a-4e31-a65b-4b5f8c63b89e";
const questionId = "9424c377-a63b-4713-bef2-fb9bd7ab24bd";
const optionId = "09e3f43c-215f-4d79-9a10-2ce7de98b0cf";
const otherOptionId = "bbc2aabe-d53b-44f0-82ce-36b799e7e49d";
const classId = "afe3461f-90a1-4780-9e3c-745f21ffabf9";
const subjectId = "106cda17-0257-4245-a17d-ded60217395b";
const mediaAssetId = "82b7f098-8567-41dd-a410-49e252b075ed";
const safeMediaAsset = {
  id: mediaAssetId,
  url: "https://cdn.edusphere.local/science.webp",
  mimeType: "image/webp",
  width: 640,
  height: 480,
};

const safeQuestion = {
  id: questionId,
  type: "MULTIPLE_CHOICE",
  text: "<p>Choose <strong>safely</strong></p>",
  points: 2,
  sortOrder: 0,
  options: [
    { id: optionId, text: "First", sortOrder: 0 },
    { id: otherOptionId, text: "Second", sortOrder: 1 },
  ],
};

const quizContext = {
  id: quizId,
  title: "<b>Science check</b>",
  description: "<script>bad()</script><p>Safe description</p>",
  deadline: "2026-07-20T10:00:00.000Z",
  classSection: { id: classId, displayName: "Grade 9 A" },
  subject: { id: subjectId, name: "Science", code: "SCI" },
};

test("normalizes only own safe quiz summaries and strips peer-shaped extras", () => {
  const result = normalizeStudentQuizListResponse({
    success: true,
    data: {
      items: [
        {
          ...quizContext,
          instructions: null,
          answerKeyUnlockAt: "2026-07-20T10:00:00.000Z",
          answerKeyUnlocked: false,
          totalMarks: 2,
          state: "PENDING",
          attempt: null,
          peerScores: [{ name: "Never expose" }],
        },
      ],
      counts: { pending: 1, attempted: 0, missed: 0 },
    },
  });
  assert.equal(result.items[0].title, "Science check");
  assert.equal(result.items[0].description, "Safe description");
  assert.equal(result.items[0].peerScores, undefined);
});

test("fails closed if a started quiz contains answer-key fields", () => {
  assert.throws(() =>
    normalizeStudentQuizStartResponse({
      success: true,
      data: {
        state: "IN_PROGRESS",
        attempt: {
          id: attemptId,
          status: "IN_PROGRESS",
          startedAt: "2026-07-12T10:00:00.000Z",
        },
        savedAnswers: [],
        quiz: {
          ...quizContext,
          instructions: null,
          totalMarks: 2,
          questions: [
            {
              ...safeQuestion,
              options: [
                { ...safeQuestion.options[0], isCorrect: true },
                safeQuestion.options[1],
              ],
            },
          ],
        },
      },
    }),
  );
});

test("normalizes safe question and image-only option media", () => {
  const result = normalizeStudentQuizStartResponse({
    success: true,
    data: {
      state: "IN_PROGRESS",
      attempt: {
        id: attemptId,
        status: "IN_PROGRESS",
        startedAt: "2026-07-12T10:00:00.000Z",
      },
      savedAnswers: [],
      quiz: {
        ...quizContext,
        instructions: null,
        totalMarks: 2,
        questions: [
          {
            ...safeQuestion,
            imageAsset: safeMediaAsset,
            options: [
              {
                id: optionId,
                text: "",
                imageAsset: safeMediaAsset,
                sortOrder: 0,
              },
              safeQuestion.options[1],
            ],
          },
        ],
      },
    },
  });
  assert.equal(result.quiz.questions[0].imageAsset.id, mediaAssetId);
  assert.equal(
    result.quiz.questions[0].text,
    "<p>Choose <strong>safely</strong></p>",
  );
  assert.equal(
    result.quiz.questions[0].options[0].imageAsset.url,
    safeMediaAsset.url,
  );
  assert.equal(result.quiz.questions[0].options[0].text, null);

  assert.throws(() =>
    normalizeStudentQuizStartResponse({
      success: true,
      data: {
        state: "IN_PROGRESS",
        attempt: {
          id: attemptId,
          status: "IN_PROGRESS",
          startedAt: "2026-07-12T10:00:00.000Z",
        },
        savedAnswers: [],
        quiz: {
          ...quizContext,
          instructions: null,
          totalMarks: 2,
          questions: [
            {
              ...safeQuestion,
              imageAsset: {
                ...safeMediaAsset,
                url: "http://unsafe.example/image.webp",
              },
            },
          ],
        },
      },
    }),
  );
});

test("rejects correctness in a locked result and accepts it only after unlock", () => {
  const base = {
    success: true,
    data: {
      idempotentReplay: false,
      attemptId,
      score: 2,
      maxScore: 2,
      submittedAt: "2026-07-12T10:00:00.000Z",
      answerKey: {
        unlocked: false,
        unlockAt: "2026-07-20T10:00:00.000Z",
      },
      overallFeedback: {
        performance: "STRONG",
        percentage: 100,
        summary: "Strong overall performance.",
        strengths: [],
        areasForImprovement: [],
        suggestions: ["Review the missed questions."],
      },
      quiz: {
        ...quizContext,
        questions: [{ ...safeQuestion, selectedOptionId: optionId }],
      },
    },
  };
  const locked = normalizeStudentQuizResultResponse(base);
  assert.equal(locked.quiz.questions[0].isCorrect, undefined);
  assert.throws(() =>
    normalizeStudentQuizResultResponse({
      ...base,
      data: {
        ...base.data,
        quiz: {
          ...base.data.quiz,
          questions: [
            { ...safeQuestion, selectedOptionId: optionId, isCorrect: true },
          ],
        },
      },
    }),
  );

  const unlocked = normalizeStudentQuizResultResponse({
    ...base,
    data: {
      ...base.data,
      answerKey: { ...base.data.answerKey, unlocked: true },
      overallFeedback: {
        ...base.data.overallFeedback,
        strengths: ["Questions answered correctly: 1"],
      },
      quiz: {
        ...base.data.quiz,
        questions: [
          {
            ...safeQuestion,
            selectedOptionId: optionId,
            isCorrect: true,
            awardedScore: 2,
            correctOptionId: optionId,
            explanation: "<p>Because this is correct.</p>",
          },
        ],
      },
    },
  });
  assert.equal(unlocked.quiz.questions[0].isCorrect, true);
  assert.equal(
    unlocked.quiz.questions[0].explanation,
    "<p>Because this is correct.</p>",
  );
});

test("builds the exact ordered submission body from valid choices", () => {
  assert.deepEqual(
    buildQuizSubmissionBody([safeQuestion], { [questionId]: optionId }),
    {
      answers: [{ questionId, selectedOptionId: optionId }],
    },
  );
  assert.throws(() => buildQuizSubmissionBody([safeQuestion], {}));
});

test("normalizes only safe saved answers and builds a strict single-answer body", () => {
  assert.deepEqual(buildQuizAnswerBody(safeQuestion, optionId), {
    answer: { selectedOptionId: optionId },
  });
  assert.throws(() => buildQuizAnswerBody(safeQuestion, quizId));
  assert.deepEqual(
    normalizeSavedQuizAnswerResponse(
      {
        success: true,
        data: {
          questionId,
          selectedOptionId: optionId,
          savedAt: "2026-07-12T10:00:00.000Z",
          idempotentReplay: false,
        },
      },
      safeQuestion,
    ),
    {
      questionId,
      selectedOptionId: optionId,
      savedAt: "2026-07-12T10:00:00.000Z",
      idempotentReplay: false,
    },
  );
  assert.throws(() =>
    normalizeSavedQuizAnswerResponse(
      {
        success: true,
        data: {
          questionId,
          selectedOptionId: optionId,
          savedAt: "2026-07-12T10:00:00.000Z",
          idempotentReplay: false,
          isCorrect: true,
        },
      },
      safeQuestion,
    ),
  );
});

test("hydrates validated own saved answers when resuming an attempt", () => {
  const resumed = normalizeStudentQuizStartResponse({
    success: true,
    data: {
      state: "IN_PROGRESS",
      attempt: {
        id: attemptId,
        status: "IN_PROGRESS",
        startedAt: "2026-07-12T10:00:00.000Z",
      },
      savedAnswers: [
        {
          questionId,
          selectedOptionId: optionId,
          savedAt: "2026-07-12T10:01:00.000Z",
        },
      ],
      quiz: {
        ...quizContext,
        instructions: null,
        totalMarks: 2,
        questions: [safeQuestion],
      },
    },
  });
  assert.deepEqual(resumed.savedAnswers, [
    {
      questionId,
      selectedOptionId: optionId,
      savedAt: "2026-07-12T10:01:00.000Z",
    },
  ]);
});
