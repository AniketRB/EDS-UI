import assert from "node:assert/strict";
import test from "node:test";
import {
  directionLabel,
  normalizeOwnGrowthResponse,
  normalizeOwnObservationsResponse,
  normalizeOwnPointHistoryResponse,
} from "./growth.js";

const snapshotId = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";
const cycleId = "ea73560c-4f4a-4e31-a65b-4b5f8c63b89e";

const dimensions = [
  ["ACAD", "Academic", 72, 0.35],
  ["ENGG", "Engagement", 64, 0.3],
  ["COND", "Conduct & Observation", 70, 0.2],
  ["PART", "Participation & Growth", 66.67, 0.15],
].map(([code, name, value, weight]) => ({
  code,
  name,
  value,
  weight,
  insight: `<b>${name} insight</b>`,
  actionableTip: `<script>unsafe()</script><p>${name} next step</p>`,
}));

const snapshot = {
  id: snapshotId,
  version: 2,
  score: 3.73,
  direction: "UP",
  computedAt: "2026-07-30T10:00:00.000Z",
  summary: "<b>A completed cycle snapshot.</b>",
  state: { code: "steady", label: "Steady", color: "#3B82F6" },
  cycle: {
    id: cycleId,
    cycleNumber: 4,
    startsOn: "2026-07-15T00:00:00.000Z",
    endsOn: "2026-07-29T00:00:00.000Z",
    status: "LOCKED",
  },
  dimensions,
};

const response = (overrides = {}) => ({
  success: true,
  data: {
    profile: {
      currentScore: 3.73,
      currentState: "Steady",
      personalBestScore: 4.12,
      accumulatedPoints: 17,
    },
    current: snapshot,
    history: [snapshot],
    timeline: [
      {
        id: `snapshot-${snapshotId}`,
        type: "CYCLE_SCORE",
        occurredAt: "2026-07-30T10:00:00.000Z",
        cycleId,
        message: "<b>Cycle 4 is ready.</b>",
        score: 3.73,
      },
      {
        id: "concern-neutral",
        type: "CONCERN_NOTE",
        occurredAt: "2026-07-28T10:00:00.000Z",
        cycleId,
        message: "Unsafe detailed incident wording",
      },
    ],
    privacy: "Only your information is included.",
    ...overrides,
  },
});

test("normalizes an own-only Growth timeline and renders untrusted text as plain text", () => {
  const growth = normalizeOwnGrowthResponse(response());
  assert.equal(growth.current.score, 3.73);
  assert.equal(growth.current.summary, "A completed cycle snapshot.");
  assert.equal(growth.current.dimensions[0].insight, "Academic insight");
  assert.equal(
    growth.current.dimensions[0].actionableTip,
    "Academic next step",
  );
  assert.equal(growth.timeline[1].message, "A concern was noted.");
  assert.equal(directionLabel("NEEDS_ATTENTION"), "Needs attention");
});

test("fails closed on comparison, identity, or ranking-shaped response fields", () => {
  assert.throws(
    () => normalizeOwnGrowthResponse(response({ peerScores: [] })),
    /disallowed/,
  );
  assert.throws(
    () => normalizeOwnGrowthResponse(response({ classRank: 3 })),
    /disallowed/,
  );
  assert.throws(
    () => normalizeOwnGrowthResponse(response({ studentId: cycleId })),
    /disallowed/,
  );
});

test("requires the fixed four dimensions and canonical weights", () => {
  assert.throws(() =>
    normalizeOwnGrowthResponse(
      response({
        current: { ...snapshot, dimensions: dimensions.slice(0, 3) },
        history: [{ ...snapshot, dimensions: dimensions.slice(0, 3) }],
      }),
    ),
  );
  assert.throws(() =>
    normalizeOwnGrowthResponse(
      response({
        current: {
          ...snapshot,
          dimensions: dimensions.map((dimension) =>
            dimension.code === "ACAD"
              ? { ...dimension, weight: 0.5 }
              : dimension,
          ),
        },
        history: [snapshot],
      }),
    ),
  );
});

test("accepts an empty own history without inventing a score", () => {
  const growth = normalizeOwnGrowthResponse(
    response({
      profile: {
        currentScore: null,
        currentState: null,
        personalBestScore: null,
        accumulatedPoints: 0,
      },
      current: null,
      history: [],
      timeline: [],
    }),
  );
  assert.equal(growth.current, null);
  assert.equal(growth.profile.currentScore, null);
});

test("normalizes a source-linked own points ledger", () => {
  const points = normalizeOwnPointHistoryResponse({
    success: true,
    data: {
      summary: { balance: 6, earned: 8, reversed: 2, entries: 2 },
      items: [
        {
          id: "78f6603b-7bdd-4b7d-b70a-27f54c435a84",
          type: "ACHIEVEMENT_VERIFIED",
          label: "<b>Achievement verified</b>",
          source: "Achievement",
          scope: "Achievement · Debate",
          points: 8,
          occurredAt: "2026-08-08T10:00:00.000Z",
          cycle: {
            cycleNumber: 1,
            startsOn: "2026-08-01T00:00:00.000Z",
            endsOn: "2026-08-15T00:00:00.000Z",
          },
          scoring: {
            category: "Debate",
            maximumPoints: 10,
            growthWeight: 4,
            growthContribution: 3.2,
            growthDimension: "PART",
          },
        },
        {
          id: "0660e621-8996-4b98-9fd5-bcbcd7a52d24",
          type: "REVERSAL",
          label: "Earlier points reversed",
          source: "Points ledger",
          scope: "Points ledger",
          points: -2,
          occurredAt: "2026-08-09T10:00:00.000Z",
          cycle: null,
          scoring: null,
        },
      ],
      pagination: {
        page: 1,
        limit: 20,
        total: 2,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      },
      privacy: "Only your own points ledger is included.",
    },
  });
  assert.equal(points.items[0].label, "Achievement verified");
  assert.equal(points.items[0].scoring.growthContribution, 3.2);
  assert.equal(points.summary.balance, 6);
});

test("rejects an irreconcilable points summary", () => {
  assert.throws(
    () =>
      normalizeOwnPointHistoryResponse({
        success: true,
        data: {
          summary: { balance: 9, earned: 8, reversed: 2, entries: 0 },
          items: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 1,
            hasNext: false,
            hasPrevious: false,
          },
        },
      }),
    /incomplete/,
  );
});

test("normalizes every own observation including non-scoring concerns", () => {
  const observations = normalizeOwnObservationsResponse({
    success: true,
    data: {
      items: [
        {
          id: "78f6603b-7bdd-4b7d-b70a-27f54c435a84",
          type: "PRAISE",
          feedback: "<b>Clear and thoughtful contribution.</b>",
          rating: 8,
          awardedPoints: 3,
          pointStatus: "AWARDED",
          categories: [
            {
              label: "Collaboration",
              minPoints: 1,
              maxPoints: 3,
              awardedPoints: 3,
            },
          ],
          teacher: {
            fullName: "Ananya Rao",
            avatarUrl: "https://example.edu/teacher.png",
          },
          cycle: {
            cycleNumber: 2,
            startsOn: "2026-08-01T00:00:00.000Z",
            endsOn: "2026-08-15T00:00:00.000Z",
          },
          createdAt: "2026-08-09T10:00:00.000Z",
        },
        {
          id: "0660e621-8996-4b98-9fd5-bcbcd7a52d24",
          type: "CONCERN",
          feedback: "Please ask for support when the task feels unclear.",
          rating: 3,
          awardedPoints: 0,
          pointStatus: "NON_SCORING_CONCERN",
          categories: [
            {
              label: "Needs support",
              minPoints: 0,
              maxPoints: 0,
              awardedPoints: 0,
            },
          ],
          teacher: { fullName: "Ananya Rao", avatarUrl: null },
          cycle: {
            cycleNumber: 2,
            startsOn: "2026-08-01T00:00:00.000Z",
            endsOn: "2026-08-15T00:00:00.000Z",
          },
          createdAt: "2026-08-08T10:00:00.000Z",
        },
      ],
      pagination: {
        page: 1,
        limit: 20,
        total: 2,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      },
      privacy: "Only your observations are included.",
    },
  });
  assert.equal(
    observations.items[0].feedback,
    "Clear and thoughtful contribution.",
  );
  assert.equal(observations.items[1].pointStatus, "NON_SCORING_CONCERN");
  assert.equal(observations.items[0].teacher.fullName, "Ananya Rao");
});

test("rejects observation identity leakage and unexpected projection fields", () => {
  const base = {
    success: true,
    data: {
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      },
    },
  };
  assert.throws(() =>
    normalizeOwnObservationsResponse({
      ...base,
      data: { ...base.data, teacherUserId: cycleId },
    }),
  );
  assert.throws(() =>
    normalizeOwnObservationsResponse({
      ...base,
      data: {
        ...base.data,
        items: [
          {
            id: "78f6603b-7bdd-4b7d-b70a-27f54c435a84",
            type: "PRAISE",
            feedback: "Good work",
            rating: 8,
            awardedPoints: 0,
            pointStatus: "NO_POINTS",
            categories: [
              {
                label: "Collaboration",
                minPoints: 0,
                maxPoints: 0,
                awardedPoints: 0,
              },
            ],
            teacher: { id: cycleId, fullName: "Ananya Rao", avatarUrl: null },
            cycle: {
              cycleNumber: 2,
              startsOn: "2026-08-01T00:00:00.000Z",
              endsOn: "2026-08-15T00:00:00.000Z",
            },
            createdAt: "2026-08-09T10:00:00.000Z",
          },
        ],
      },
    }),
  );
});
