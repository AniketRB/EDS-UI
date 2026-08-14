import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  formatStudentProfileDate,
  formatStudentProfileScore,
  normalizeTenantStudentProfile,
} from "../src/pages/Dashboard/Tenant/student-profile/utils/tenantStudentProfile.utils.js";
import {
  projectTenantGrowthStudent,
  projectTenantTeacherGrowthInsights,
} from "../src/pages/Dashboard/Tenant/growth/utils/tenantGrowth.utils.js";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("student profile normalization preserves bounded staff projections", () => {
  const profile = normalizeTenantStudentProfile({
    student: {
      id: "profile-id",
      userId: "user-id",
      fullName: "  Asha Student  ",
      interests: ["Robotics", "", null],
      contact: { email: "asha@example.test", guardianName: "Parent" },
    },
    growth: {
      currentScore: "3.75",
      personalBestScore: "4.1",
      accumulatedPoints: 17,
      history: [{ id: "snapshot" }],
    },
    engagement: {
      spark: { currentStreak: 3, bestStreak: 6, responseCount: 8 },
      echoCount: null,
      quizAttemptCount: 4,
    },
    academics: { quizAttempts: [{ id: "attempt" }] },
    safeguarding: null,
    access: {
      mode: "MAPPED_SUBJECT",
      contactVisible: false,
      observationScope: "OWN",
    },
  });

  assert.equal(profile.student.fullName, "Asha Student");
  assert.deepEqual(profile.student.interests, ["Robotics"]);
  assert.equal(profile.growth.currentScore, 3.75);
  assert.equal(profile.growth.personalBestScore, 4.1);
  assert.equal(profile.growth.accumulatedPoints, 17);
  assert.equal(profile.engagement.echoCount, null);
  assert.equal(profile.academics.quizAttempts.length, 1);
  assert.equal(profile.safeguarding, null);
  assert.equal(profile.access.contactVisible, false);
});

test("student profile formatters fail closed for absent values", () => {
  assert.equal(formatStudentProfileScore(null), "Not calculated");
  assert.equal(formatStudentProfileScore("4"), "4.00");
  assert.equal(formatStudentProfileDate("not-a-date"), "Not recorded");
});

test("student profile is mounted and reachable from roster and teacher Growth", async () => {
  const [route, constants, table, growth] = await Promise.all([
    read("src/routes/route.jsx"),
    read("src/utils/app.constants.js"),
    read("src/pages/Dashboard/Tenant/users/components/TenantUsersTable.jsx"),
    read(
      "src/pages/Dashboard/Tenant/growth/components/TeacherGrowthStudentDetail.jsx",
    ),
  ]);
  assert.ok(route.includes("<TenantStudentProfile />"));
  assert.ok(
    constants.includes(
      'path: "/dashboard/tenant/students/:studentUserId/profile"',
    ),
  );
  assert.ok(
    table.includes("studentProfile.getPath(") && table.includes("user.id"),
  );
  assert.ok(
    growth.includes("studentProfile.getPath(") &&
      growth.includes("data.student.studentUserId"),
  );
});

test("Growth projections retain the user id required by the profile link", () => {
  assert.equal(
    projectTenantGrowthStudent({
      studentId: "student-record-id",
      studentUserId: "student-user-id",
    }).studentUserId,
    "student-user-id",
  );
});

test("teacher Growth insights retain only bounded class patterns and priorities", () => {
  const insight = projectTenantTeacherGrowthInsights({
    totalStudents: 20,
    observedStudentCount: 12,
    observationCoveragePercent: 60,
    dimensions: [
      { code: "ACAD", name: "Academic", averageScore: "3.8", internal: true },
    ],
    priorities: [
      {
        studentId: "student-record-id",
        fullName: "Asha Student",
        priorityReason: "NEEDS_OBSERVATION",
        internalScoreReason: "hidden",
      },
    ],
  });

  assert.equal(insight.observationCoveragePercent, 60);
  assert.equal(insight.dimensions[0].averageScore, 3.8);
  assert.equal(insight.priorities[0].priorityReason, "NEEDS_OBSERVATION");
  assert.equal("internal" in insight.dimensions[0], false);
  assert.equal("internalScoreReason" in insight.priorities[0], false);
});

test("student profile tabs distribute across the full available width", async () => {
  const [profile, tabs] = await Promise.all([
    read("src/pages/Dashboard/Tenant/student-profile/TenantStudentProfile.jsx"),
    read("src/components/ui/tabs.jsx"),
  ]);
  assert.ok(profile.includes("<WorkspaceTabsList"));
  assert.ok(profile.includes("<WorkspaceTabsTrigger"));
  assert.ok(
    tabs.includes("overflow-x-auto"),
    "tabs should scroll instead of wrapping on narrow screens",
  );
  assert.ok(tabs.includes("min-w-28 flex-1"));
  assert.ok(
    profile.includes("#a6533d") && profile.includes("#b9763b"),
    "the profile hero should use the tenant coffee palette",
  );
  assert.doesNotMatch(profile, /from-blue|via-indigo|to-violet/);
});
