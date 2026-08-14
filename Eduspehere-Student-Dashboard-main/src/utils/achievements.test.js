import assert from "node:assert/strict";
import test from "node:test";
import {
  ACHIEVEMENT_REVIEW_DISPLAY_STATUSES,
  buildAchievementListQuery,
  buildAchievementSubmissionTransport,
  createAchievementIdempotencyKey,
  normalizeAchievementSubmissionResponse,
  normalizeOwnAchievementListResponse,
} from "./achievements.js";

const achievementId = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";
const classId = "ea73560c-4f4a-4e31-a65b-4b5f8c63b89e";
const categoryId = "119e690b-3327-4bf7-8710-589ecd497a84";
const pagination = {
  page: 1,
  limit: 10,
  total: 1,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
};

const ownAchievement = (overrides = {}) => ({
  id: achievementId,
  title: "<b>Robotics finalist</b>",
  category: "Innovation",
  categoryId,
  pointRange: { min: 1, max: 20 },
  growthWeight: 20,
  awardedPoints: null,
  description: "<script>bad()</script><p>Built a safe rover.</p>",
  evidenceUrl: "https://evidence.example/rover",
  displayStatus: "UNDER_REVIEW",
  createdAt: "2026-07-12T10:00:00.000Z",
  updatedAt: "2026-07-12T10:00:00.000Z",
  verifiedAt: null,
  classSection: { id: classId, displayName: "Grade 9 A" },
  submittedBy: { fullName: "Asha Student", kind: "STUDENT" },
  ...overrides,
});

test("normalizes only the hardened own achievement projection", () => {
  const result = normalizeOwnAchievementListResponse({
    success: true,
    data: { items: [ownAchievement()], pagination },
  });
  assert.equal(result.items[0].title, "Robotics finalist");
  assert.equal(result.items[0].description, "Built a safe rover.");
  assert.equal(result.items[0].displayStatus, "UNDER_REVIEW");
  assert.equal(result.items[0].classSection.id, undefined);
  assert.equal(result.items[0].student, undefined);
});

test("rejects raw workflow, verifier, anomaly, and unsafe evidence fields", () => {
  for (const privateField of [
    { status: "SUBMITTED" },
    { student: { id: classId } },
    { verifiedBy: { id: classId } },
    { secondApprover: { id: classId } },
    { anomalyDetails: { count: 2 } },
  ]) {
    assert.throws(() =>
      normalizeOwnAchievementListResponse({
        success: true,
        data: {
          items: [ownAchievement(privateField)],
          pagination,
        },
      }),
    );
  }
  assert.throws(() =>
    normalizeOwnAchievementListResponse({
      success: true,
      data: {
        items: [ownAchievement({ evidenceUrl: "http://unsafe.example/file" })],
        pagination,
      },
    }),
  );
});

test("requires verified timestamps only for the Verified display state", () => {
  const result = normalizeAchievementSubmissionResponse({
    success: true,
    data: {
      achievement: ownAchievement({
        displayStatus: "VERIFIED",
        verifiedAt: "2026-07-13T10:00:00.000Z",
      }),
      idempotentReplay: true,
    },
  });
  assert.equal(result.achievement.displayStatus, "VERIFIED");
  assert.equal(result.idempotentReplay, true);
  assert.throws(() =>
    normalizeAchievementSubmissionResponse({
      success: true,
      data: {
        achievement: ownAchievement({ displayStatus: "VERIFIED" }),
        idempotentReplay: false,
      },
    }),
  );
});

test("requires filtered achievement lists to match the requested review state", () => {
  const response = {
    success: true,
    data: { items: [ownAchievement()], pagination },
  };
  assert.equal(
    normalizeOwnAchievementListResponse(response, {
      expectedDisplayStatus: "UNDER_REVIEW",
    }).items.length,
    1,
  );
  assert.throws(() =>
    normalizeOwnAchievementListResponse(response, {
      expectedDisplayStatus: "NOT_VERIFIED",
    }),
  );
  assert.throws(() =>
    normalizeOwnAchievementListResponse(response, {
      expectedDisplayStatus: "PRIVATE_REVIEW",
    }),
  );
});

test("builds strict retry-safe submission and neutral-filter transports", () => {
  assert.deepEqual(ACHIEVEMENT_REVIEW_DISPLAY_STATUSES, [
    "UNDER_REVIEW",
    "ADDITIONAL_REVIEW",
    "NOT_VERIFIED",
  ]);
  const key = "119e690b-3327-4bf7-8710-589ecd497a84";
  assert.equal(createAchievementIdempotencyKey({ randomUUID: () => key }), key);
  assert.deepEqual(
    buildAchievementSubmissionTransport({
      values: {
        title: "Robotics finalist",
        categoryId,
        description: "",
        evidenceAssetId: key,
      },
      idempotencyKey: key,
    }),
    {
      url: "/school/achievements",
      body: {
        achievement: {
          title: "Robotics finalist",
          categoryId,
          evidenceAssetId: key,
        },
      },
      headers: { "Idempotency-Key": key },
    },
  );
  assert.equal(
    buildAchievementListQuery({
      page: 2,
      displayStatus: "ADDITIONAL_REVIEW",
    }),
    "status=NEEDS_SECOND_APPROVAL&page=2&limit=10",
  );
  assert.throws(() =>
    buildAchievementListQuery({ page: 1, displayStatus: "DECLINED" }),
  );
});
