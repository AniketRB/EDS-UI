import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSparkSubmissionTransport,
  isSparkSubmissionOpen,
  normalizeSparkSubmissionResponse,
  normalizeSparkTodayResponse,
} from "./spark.js";

const promptId = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";
const responseId = "ea73560c-4f4a-4e31-a65b-4b5f8c63b89e";
const classId = "9424c377-a63b-4713-bef2-fb9bd7ab24bd";
const classSection = { id: classId, displayName: "Grade 9 A" };
const streak = {
  currentStreak: 3,
  bestStreak: 5,
  lastParticipationDate: "2026-07-11T00:00:00.000Z",
  goldBadgeEarned: false,
};
const participationCalendar = {
  from: "2025-07-13",
  to: "2026-07-12",
  dates: ["2026-07-10", "2026-07-11", "2026-07-12"],
};
const prompt = {
  id: promptId,
  promptText: "<b>How did you help someone learn today?</b>",
  promptDate: "2026-07-12T00:00:00.000Z",
  launchAt: "2026-07-12T02:30:00.000Z",
  deadlineAt: "2026-07-12T18:30:00.000Z",
  availability: "LIVE",
  classSection: null,
};

test("normalizes today's own-only participation projection", () => {
  const result = normalizeSparkTodayResponse({
    success: true,
    data: {
      prompt,
      ownResponse: {
        id: responseId,
        text: "<p>I explained the first step.</p>",
        autoTag: "Empathetic",
        displayStatus: "SUBMITTED",
        submittedAt: "2026-07-12T05:00:00.000Z",
      },
      classResponseRate: { responded: 12, total: 20, percentage: 60 },
      streak,
      participationCalendar,
      classSection,
    },
  });
  assert.equal(
    result.prompt.promptText,
    "How did you help someone learn today?",
  );
  assert.equal(result.ownResponse.text, "I explained the first step.");
  assert.equal(result.classSection.displayName, "Grade 9 A");
  assert.equal(result.classResponseRate.percentage, 60);
  assert.deepEqual(
    result.participationCalendar.dates,
    participationCalendar.dates,
  );
});

test("normalizes image-option Sparks without exposing answer keys", () => {
  const result = normalizeSparkTodayResponse({
    success: true,
    data: {
      prompt: {
        ...prompt,
        type: "MCQ",
        options: [
          { id: "kind", text: "Help someone", imageUrl: null },
          {
            id: "listen",
            text: null,
            imageUrl: "https://cdn.example.edu/listen.png",
          },
        ],
      },
      ownResponse: null,
      classResponseRate: { responded: 0, total: 20, percentage: 0 },
      streak,
      participationCalendar,
      classSection,
    },
  });
  assert.equal(result.prompt.type, "MCQ");
  assert.equal(
    result.prompt.options[1].imageUrl,
    "https://cdn.example.edu/listen.png",
  );
});

test("rejects scoring, correctness, leaderboard, peer, and raw workflow fields", () => {
  for (const privateField of [
    { score: 8 },
    { correctness: true },
    { leaderboard: [] },
    { peers: [] },
    { status: "PENDING" },
  ]) {
    assert.throws(() =>
      normalizeSparkTodayResponse({
        success: true,
        data: {
          prompt: { ...prompt, ...privateField },
          ownResponse: null,
          classResponseRate: { responded: 0, total: 20, percentage: 0 },
          streak,
          participationCalendar,
          classSection,
        },
      }),
    );
  }
});

test("accepts no-prompt state and validates aggregate and streak invariants", () => {
  const empty = normalizeSparkTodayResponse({
    success: true,
    data: {
      prompt: null,
      ownResponse: null,
      classResponseRate: { responded: 0, total: 0, percentage: 0 },
      streak: {
        currentStreak: 0,
        bestStreak: 0,
        lastParticipationDate: null,
        goldBadgeEarned: false,
      },
      participationCalendar: { ...participationCalendar, dates: [] },
      classSection,
    },
  });
  assert.equal(empty.prompt, null);
  assert.throws(() =>
    normalizeSparkTodayResponse({
      success: true,
      data: {
        prompt,
        ownResponse: null,
        classResponseRate: { responded: 5, total: 4, percentage: 125 },
        streak,
        participationCalendar,
        classSection,
      },
    }),
  );
  assert.throws(() =>
    normalizeSparkTodayResponse({
      success: true,
      data: {
        prompt,
        ownResponse: null,
        classResponseRate: { responded: 0, total: 20, percentage: 0 },
        streak,
        participationCalendar: {
          ...participationCalendar,
          dates: ["2026-07-12", "2026-07-11"],
        },
        classSection,
      },
    }),
  );
});

test("builds the exact single-response transport and validates replay output", () => {
  assert.deepEqual(
    buildSparkSubmissionTransport({
      promptId,
      values: { text: "  I helped with the first step.  " },
    }),
    {
      url: `/school/spark/prompts/${promptId}/responses`,
      body: { response: { text: "I helped with the first step." } },
    },
  );
  const result = normalizeSparkSubmissionResponse(
    {
      success: true,
      data: {
        response: {
          id: responseId,
          text: "I helped with the first step.",
          autoTag: "Practical",
          displayStatus: "FEATURED",
          submittedAt: "2026-07-12T05:00:00.000Z",
        },
        streak: { ...streak, currentStreak: 5, bestStreak: 5 },
        goldBadgeEarnedNow: true,
        idempotentReplay: false,
      },
    },
    { text: "I helped with the first step." },
  );
  assert.equal(result.response.displayStatus, "FEATURED");
  assert.equal(result.goldBadgeEarnedNow, true);

  assert.deepEqual(
    buildSparkSubmissionTransport({
      promptId,
      values: { selectedOptionId: "listen" },
    }),
    {
      url: `/school/spark/prompts/${promptId}/responses`,
      body: { response: { selectedOptionId: "listen" } },
    },
  );
  const optionResult = normalizeSparkSubmissionResponse(
    {
      success: true,
      data: {
        response: {
          id: responseId,
          text: "Image option selected",
          autoTag: "Selected option",
          displayStatus: "SUBMITTED",
          submittedAt: "2026-07-12T05:00:00.000Z",
          selectedOptionId: "listen",
        },
        streak,
        goldBadgeEarnedNow: false,
        idempotentReplay: false,
      },
    },
    { selectedOptionId: "listen" },
  );
  assert.equal(optionResult.response.selectedOptionId, "listen");
});

test("opens submission only during a server-live absolute window", () => {
  assert.equal(
    isSparkSubmissionOpen(prompt, new Date("2026-07-12T05:00:00.000Z")),
    true,
  );
  assert.equal(
    isSparkSubmissionOpen(prompt, new Date("2026-07-12T18:30:00.000Z")),
    false,
  );
  assert.equal(
    isSparkSubmissionOpen(
      { ...prompt, availability: "UPCOMING" },
      new Date("2026-07-12T05:00:00.000Z"),
    ),
    false,
  );
});
