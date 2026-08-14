import assert from "node:assert/strict";
import test from "node:test";
import {
  buildOwnStudentProfileUrl,
  normalizeOwnStudentProfileResponse,
} from "./student-profile.js";

const achievementId = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";
const badgeId = "ea73560c-4f4a-4e31-a65b-4b5f8c63b89e";
const activityId = "7dde4d3d-1f18-4a66-bade-39d3b39f242c";

const profileResponse = (overrides = {}) => ({
  success: true,
  data: {
    profile: {
      fullName: "<b>Asha Student</b>",
      avatarUrl: "https://cdn.example.edu/asha.png",
      email: "asha@example.edu",
      phone: "+91 98765 43210",
      status: "ACTIVE",
      admissionNo: "ADM-101",
      rollNo: "09-A-07",
      dateOfBirth: "2012-05-10T00:00:00.000Z",
      aspiration: "<p>Build accessible technology.</p>",
      interests: ["Robotics", "Design"],
    },
    school: {
      name: "EduSphere School",
      slug: "edusphere-school",
      logoUrl: "https://cdn.example.edu/logo.png",
      timezone: "Asia/Kolkata",
      status: "ACTIVE",
    },
    enrollment: {
      rollNo: "09-A-07",
      joinedOn: "2025-04-01T00:00:00.000Z",
      academicYear: {
        name: "2026-27",
        startsOn: "2026-04-01T00:00:00.000Z",
        endsOn: "2027-03-31T00:00:00.000Z",
      },
      classSection: {
        displayName: "Grade 9 A",
        gradeLevel: { name: "Grade 9", gradeNumber: 9 },
        section: { name: "A" },
      },
    },
    growth: {
      currentScore: "3.75",
      currentState: "Growing steadily",
      personalBestScore: "4.10",
      accumulatedPoints: 17,
    },
    spark: {
      currentStreak: 3,
      bestStreak: 8,
      lastParticipationDate: "2026-07-12T00:00:00.000Z",
      goldBadgeEarned: true,
      responseCount: 14,
    },
    activityCounts: { quizAttempts: 6, sparkResponses: 14, echoes: 4 },
    achievements: [
      {
        id: achievementId,
        title: "<b>Robotics finalist</b>",
        category: "Innovation",
        description: "<script>bad()</script><p>Built a safe rover.</p>",
        evidenceUrl: "https://evidence.example/rover",
        verifiedAt: "2026-07-10T10:00:00.000Z",
      },
    ],
    badges: [
      {
        id: badgeId,
        type: "SPARK_GOLD_STREAK",
        label: "20-day Spark Gold streak",
        visibility: "SCHOOL",
        permanent: true,
        earnedAt: "2026-07-11T10:00:00.000Z",
      },
    ],
    activityTimeline: [
      {
        id: activityId,
        type: "SPARK_ATTEMPTED",
        label: "Spark response submitted",
        occurredAt: "2026-07-12T10:00:00.000Z",
      },
      {
        id: "f5819178-be6b-4388-972d-58597fdc7cb7",
        type: "ECHO_SUBMITTED",
        label: "Echo submitted",
        occurredAt: "2026-08-01T15:20:38.293Z",
      },
    ],
    ...overrides,
  },
});

test("normalizes the complete own-only student profile projection", () => {
  const result = normalizeOwnStudentProfileResponse(profileResponse());
  assert.equal(result.profile.fullName, "Asha Student");
  assert.equal(result.profile.aspiration, "Build accessible technology.");
  assert.equal(result.school.name, "EduSphere School");
  assert.equal(result.enrollment.classSection.gradeLevel.gradeNumber, 9);
  assert.equal(result.growth.currentScore, 3.75);
  assert.equal(result.spark.responseCount, 14);
  assert.equal(result.achievements[0].title, "Robotics finalist");
  assert.equal(result.achievements[0].description, "Built a safe rover.");
  assert.equal(result.badges[0].permanent, true);
  assert.equal(result.activityTimeline[0].label, "Spark response submitted");
  assert.equal(result.activityTimeline[1].label, "Echo submitted");
  assert.equal(result.profile.id, undefined);
  assert.equal(result.school.id, undefined);
});

test("rejects profile IDs, peer comparisons, protected behavior, and source fields", () => {
  const privateValues = [
    { profile: { ...profileResponse().data.profile, id: achievementId } },
    { school: { ...profileResponse().data.school, schoolId: achievementId } },
    { peerResponses: [] },
    { classRank: 2 },
    { classAggregate: { score: 4 } },
    { concerns: [] },
    { incidents: [] },
    { observations: [] },
    { manualAdjustment: { points: 2 } },
    { reversal: { reason: "private" } },
    { sourceRequestId: achievementId },
  ];
  for (const privateValue of privateValues) {
    assert.throws(() =>
      normalizeOwnStudentProfileResponse(profileResponse(privateValue)),
    );
  }
});

test("accepts only verified portfolio rows, own safe badges, and neutral activity labels", () => {
  assert.throws(() =>
    normalizeOwnStudentProfileResponse(
      profileResponse({
        achievements: [
          { ...profileResponse().data.achievements[0], status: "SUBMITTED" },
        ],
      }),
    ),
  );
  assert.throws(() =>
    normalizeOwnStudentProfileResponse(
      profileResponse({
        achievements: [
          { ...profileResponse().data.achievements[0], verifiedAt: null },
        ],
      }),
    ),
  );
  assert.throws(() =>
    normalizeOwnStudentProfileResponse(
      profileResponse({
        badges: [
          { ...profileResponse().data.badges[0], visibility: "STAFF_ONLY" },
        ],
      }),
    ),
  );
  assert.throws(() =>
    normalizeOwnStudentProfileResponse(
      profileResponse({
        activityTimeline: [
          {
            ...profileResponse().data.activityTimeline[0],
            label: "A teacher privately scored this response",
          },
        ],
      }),
    ),
  );
  assert.throws(() =>
    normalizeOwnStudentProfileResponse(
      profileResponse({
        activityTimeline: [
          {
            ...profileResponse().data.activityTimeline[0],
            type: "OBSERVATION_LOGGED",
            label: "Observation logged",
          },
        ],
      }),
    ),
  );
});

test("enforces Growth, Spark, collection, and activity-count invariants", () => {
  assert.throws(() =>
    normalizeOwnStudentProfileResponse(
      profileResponse({
        growth: {
          currentScore: 4.5,
          currentState: "Growing",
          personalBestScore: 4,
          accumulatedPoints: 0,
        },
      }),
    ),
  );
  assert.throws(() =>
    normalizeOwnStudentProfileResponse(
      profileResponse({
        spark: {
          ...profileResponse().data.spark,
          currentStreak: 9,
          bestStreak: 8,
        },
      }),
    ),
  );
  assert.throws(() =>
    normalizeOwnStudentProfileResponse(
      profileResponse({
        activityCounts: { quizAttempts: 6, sparkResponses: 13, echoes: 4 },
      }),
    ),
  );
  const withoutEnrollment = normalizeOwnStudentProfileResponse(
    profileResponse({
      enrollment: null,
      achievements: [],
      badges: [],
      activityTimeline: [],
    }),
  );
  assert.equal(withoutEnrollment.enrollment, null);
});

test("builds only the bounded canonical own-profile query", () => {
  assert.equal(
    buildOwnStudentProfileUrl(),
    "/school/student-profile/me?activityLimit=50",
  );
  assert.equal(
    buildOwnStudentProfileUrl(100),
    "/school/student-profile/me?activityLimit=100",
  );
  assert.throws(() => buildOwnStudentProfileUrl(0));
  assert.throws(() => buildOwnStudentProfileUrl(101));
  assert.throws(() => buildOwnStudentProfileUrl("50"));
});
