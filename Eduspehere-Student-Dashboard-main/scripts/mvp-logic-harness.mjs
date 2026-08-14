import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  buildDropSubmissionTransport,
  normalizeDropCategoriesResponse,
} from "../src/utils/drop.js";
import {
  buildEchoListQuery,
  buildEchoSubmissionTransport,
} from "../src/utils/echo.js";
import { normalizeOwnGrowthResponse } from "../src/utils/growth.js";
import {
  buildNotificationQuery,
  normalizeNotificationListResponse,
} from "../src/utils/notification-inbox.js";
import {
  buildPublicWallTransport,
  normalizePublicWallResponse,
} from "../src/utils/public-wall.js";
import {
  buildQuizAnswerBody,
  buildQuizSubmissionBody,
} from "../src/utils/quiz.js";
import { buildResourceListQuery } from "../src/utils/resources.js";
import {
  getCapabilityState,
  normalizeSchoolContext,
} from "../src/utils/school-context.js";
import {
  buildSparkSubmissionTransport,
  isSparkSubmissionOpen,
} from "../src/utils/spark.js";
import {
  getMainNavigation,
  MVP_CAPABILITY_KEYS,
} from "../src/utils/nav.constant.js";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const studentRoot = path.resolve(scriptDirectory, "..");
const resolveSiblingProject = (...candidates) => {
  const match = candidates.find((candidate) => existsSync(candidate));
  return match ?? candidates[0];
};
const backendRoot = resolveSiblingProject(
  path.resolve(studentRoot, "../../backend"),
  path.resolve(studentRoot, "../Eduspehere-Backend-main"),
);
const schoolRoot = resolveSiblingProject(
  path.resolve(studentRoot, "../school"),
  path.resolve(studentRoot, "../Eduspehere-School-Dashboard-main"),
);
const checks = [];

const check = async (area, name, action) => {
  try {
    await action();
    checks.push({ area, name, status: "PASS" });
  } catch (error) {
    checks.push({ area, name, status: "FAIL", detail: error.message });
  }
};

const expectThrows = (action, message) => {
  assert.throws(action, undefined, message);
};

const read = (root, relativePath) =>
  readFile(path.join(root, relativePath), "utf8");

const requireText = (source, expected, label) => {
  assert.ok(source.includes(expected), `${label} is missing: ${expected}`);
};

const schoolId = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";
const userId = "ea73560c-4f4a-4e31-a65b-4b5f8c63b89e";
const promptId = "9424c377-a63b-4713-bef2-fb9bd7ab24bd";
const questionId = "09e3f43c-215f-4d79-9a10-2ce7de98b0cf";
const optionId = "bbc2aabe-d53b-44f0-82ce-36b799e7e49d";
const otherOptionId = "afe3461f-90a1-4780-9e3c-745f21ffabf9";
const notificationId = "106cda17-0257-4245-a17d-ded60217395b";

const permissions = [
  "school:profile:read",
  "growth:view-own",
  "spark:participate",
  "echo:participate",
  "wall:read",
  "quiz:participate",
  "resources:participate",
  "notifications:read",
];

const featureKeys = [
  "growth.enabled",
  "spark.enabled",
  "echo.enabled",
  "schoolWall.enabled",
  "classWall.enabled",
  "quiz.enabled",
  "drop.enabled",
];

const authSession = {
  payload: { userId, schoolId, kind: "STUDENT" },
  user: { id: userId, schoolId, kind: "STUDENT" },
};

const contextResponse = ({
  disabledFeature = null,
  launchBlocked = null,
} = {}) => ({
  success: true,
  data: {
    school: { id: schoolId, name: "North Star School", slug: "north-star" },
    user: {
      id: userId,
      schoolId,
      fullName: "Asha Student",
      email: "asha@example.edu",
      kind: "STUDENT",
      status: "ACTIVE",
    },
    roles: [{ slug: "student", name: "Student" }],
    permissions,
    features: featureKeys.map((key) => ({
      key,
      enabled: key !== disabledFeature,
      launchReady: key !== launchBlocked,
    })),
    configuration: {},
  },
});

await check(
  "capabilities",
  "all core MVP capabilities resolve for a valid student",
  () => {
    const context = normalizeSchoolContext(contextResponse(), authSession);
    for (const key of MVP_CAPABILITY_KEYS) {
      assert.equal(
        getCapabilityState(context, key).available,
        true,
        `${key} should be available`,
      );
    }
  },
);

await check(
  "navigation",
  "navigation exposes the complete core set including the student profile",
  () => {
    const context = normalizeSchoolContext(contextResponse(), authSession);
    const titles = getMainNavigation(context).map((item) => item.title);
    assert.deepEqual(titles, [
      "Dashboard",
      "My profile",
      "Growth",
      "Spark",
      "Echo",
      "Walls",
      "Quizzes",
      "Learning activities",
      "Notifications",
      "The Drop",
    ]);
  },
);

await check(
  "gating",
  "disabled and non-launch-ready features fail closed",
  () => {
    const disabled = normalizeSchoolContext(
      contextResponse({ disabledFeature: "spark.enabled" }),
      authSession,
    );
    const blocked = normalizeSchoolContext(
      contextResponse({ launchBlocked: "echo.enabled" }),
      authSession,
    );
    assert.equal(
      getCapabilityState(disabled, "spark").reason,
      "feature-disabled",
    );
    assert.equal(getCapabilityState(blocked, "echo").reason, "api-unavailable");
  },
);

await check(
  "growth",
  "empty own-only Growth state is accepted and peer data is rejected",
  () => {
    const safe = {
      success: true,
      data: {
        profile: {
          currentScore: null,
          currentState: null,
          personalBestScore: null,
          accumulatedPoints: 0,
        },
        current: null,
        history: [],
        timeline: [],
        privacy: "Only your information is included.",
      },
    };
    assert.equal(normalizeOwnGrowthResponse(safe).current, null);
    expectThrows(
      () =>
        normalizeOwnGrowthResponse({
          ...safe,
          data: { ...safe.data, peerScores: [] },
        }),
      "Growth must reject peer data",
    );
  },
);

await check(
  "spark",
  "Spark submission and live-window logic match the backend contract",
  () => {
    assert.deepEqual(
      buildSparkSubmissionTransport({
        promptId,
        values: { text: "  I helped a classmate.  " },
      }),
      {
        url: `/school/spark/prompts/${promptId}/responses`,
        body: { response: { text: "I helped a classmate." } },
      },
    );
    assert.equal(
      isSparkSubmissionOpen(
        {
          availability: "LIVE",
          launchAt: "2026-07-20T08:00:00.000Z",
          deadlineAt: "2026-07-20T18:00:00.000Z",
        },
        new Date("2026-07-20T10:00:00.000Z"),
      ),
      true,
    );
  },
);

await check("echo", "Echo is retry-safe and sends only the reflection", () => {
  const idempotencyKey = "119e690b-3327-4bf7-8710-589ecd497a84";
  assert.deepEqual(
    buildEchoSubmissionTransport({
      values: { text: "  I learned to ask for feedback.  " },
      idempotencyKey,
    }),
    {
      url: "/school/echo",
      body: {
        echo: {
          text: "I learned to ask for feedback.",
          category: "REFLECTION",
        },
      },
      headers: { "Idempotency-Key": idempotencyKey },
    },
  );
  assert.equal(buildEchoListQuery(2), "page=2&limit=10");
});

await check(
  "wall",
  "School Wall uses the public school-scoped read contract",
  () => {
    assert.deepEqual(
      buildPublicWallTransport({
        schoolSlug: "north-star",
        page: 1,
        limit: 12,
      }),
      { url: "/public/wall/north-star", params: { page: 1, limit: 12 } },
    );
    const response = normalizePublicWallResponse(
      {
        success: true,
        data: {
          school: {
            name: "North Star School",
            slug: "north-star",
            logoUrl: null,
            primaryColor: null,
            secondaryColor: null,
          },
          items: [],
          pagination: {
            page: 1,
            limit: 12,
            total: 0,
            totalPages: 1,
            hasNext: false,
            hasPrevious: false,
          },
        },
      },
      { schoolSlug: "north-star", page: 1, limit: 12, contentType: "ALL" },
    );
    assert.equal(response.school.slug, "north-star");
  },
);

await check(
  "quiz",
  "quiz answer autosave and final submission remain exact and ordered",
  () => {
    const question = {
      id: questionId,
      options: [{ id: optionId }, { id: otherOptionId }],
    };
    assert.deepEqual(buildQuizAnswerBody(question, optionId), {
      answer: { selectedOptionId: optionId },
    });
    assert.deepEqual(
      buildQuizSubmissionBody([question], { [questionId]: optionId }),
      {
        answers: [{ questionId, selectedOptionId: optionId }],
      },
    );
    expectThrows(
      () => buildQuizSubmissionBody([question], {}),
      "Quiz must require every answer",
    );
  },
);

await check(
  "resources",
  "resource filters stay within student-owned states and types",
  () => {
    assert.equal(
      buildResourceListQuery({ page: 2, type: "HOMEWORK", state: "ACTIVE" }),
      "page=2&limit=20&state=ACTIVE&type=HOMEWORK",
    );
    expectThrows(
      () => buildResourceListQuery({ page: 1, type: "PEERS", state: "ACTIVE" }),
      "Resources must reject peer views",
    );
  },
);

await check(
  "notifications",
  "notification filters and projection exclude unsafe fields",
  () => {
    assert.equal(
      buildNotificationQuery({
        page: 1,
        limit: 20,
        category: "SCHOOL_NOTICE",
        readState: "UNREAD",
        urgent: true,
      }),
      "page=1&limit=20&readState=UNREAD&category=SCHOOL_NOTICE&urgent=true",
    );
    const result = normalizeNotificationListResponse({
      success: true,
      data: {
        items: [
          {
            recipientId: notificationId,
            id: promptId,
            category: "SCHOOL_NOTICE",
            title: "School update",
            body: "Classes begin at nine.",
            urgent: true,
            requiresAcknowledgement: false,
            actor: {
              fullName: "School Office",
              kind: "SCHOOL_STAFF",
              avatarUrl: null,
            },
            sourceType: "ANNOUNCEMENT",
            sourceId: null,
            createdAt: "2026-07-20T10:00:00.000Z",
            archivedAt: null,
            readAt: null,
            acknowledgedAt: null,
            deleteUrl: "/unsafe",
          },
        ],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      },
    });
    assert.equal(result.items[0].deleteUrl, undefined);
  },
);

await check(
  "drop",
  "Drop remains anonymous, school-scoped, and credential-free",
  () => {
    const transport = buildDropSubmissionTransport({
      schoolSlug: "north-star",
      body: { categorySlug: "ideas", text: "A safe anonymous school idea." },
      deviceToken: "11111111-1111-4111-8111-111111111111",
    });
    assert.equal(transport.url, "/public/drop/north-star/submissions");
    assert.equal(transport.headers.Authorization, undefined);
    const categories = normalizeDropCategoriesResponse(
      {
        success: true,
        data: {
          school: { name: "North Star School", slug: "north-star" },
          categories: [{ slug: "ideas", label: "Ideas" }],
        },
      },
      "north-star",
    );
    assert.equal(categories.categories[0].slug, "ideas");
  },
);

const frontendRoutes = await read(studentRoot, "src/routes/route.jsx");
const frontendEndpoints = await read(studentRoot, "src/utils/api.constants.js");
const backendIndex = await read(backendRoot, "src/routes/v1/index.js");

const routeContracts = [
  {
    area: "growth",
    endpoint: 'ME: "/school/growth/me"',
    mount: "router.use('/school/growth', growthRoutes)",
    routeFile: "src/routes/v1/growth.routes.js",
    required: [
      "'/me'",
      "checkUserType('STUDENT')",
      "checkPermissions('growth:view-own')",
      "growth.enabled",
    ],
    page: "<StudentGrowthPage />",
  },
  {
    area: "spark",
    endpoint: 'TODAY: "/school/spark/today"',
    mount: "router.use('/school/spark', sparkRoutes)",
    routeFile: "src/routes/v1/spark.routes.js",
    required: [
      "'/today'",
      "'spark:participate'",
      "'/prompts/:promptId/responses'",
    ],
    serviceFile: "src/services/v1/spark.service.js",
    serviceRequired: ["spark.enabled", "assertFeatureEnabled"],
    page: "<StudentSparkPage />",
  },
  {
    area: "echo",
    endpoint: 'INDEX: "/school/echo"',
    mount: "router.use('/school/echo', echoRoutes)",
    routeFile: "src/routes/v1/echo.routes.js",
    required: ["'/mine'", "'/feed'", "checkPermissions('echo:participate')"],
    serviceFile: "src/services/v1/echo.service.js",
    serviceRequired: ["echo.enabled", "assertFeatureEnabled"],
    page: "<StudentEchoPage />",
  },
  {
    area: "wall",
    endpoint: "WALL: (schoolSlug)",
    mount: "router.use('/public/wall', publicWallRouter)",
    routeFile: "src/routes/v1/wall.routes.js",
    required: ["'/:schoolSlug'", "WallController.readPublic"],
    serviceFile: "src/services/v1/wall.service.js",
    serviceRequired: ["classWall.enabled"],
    page: "<AuthenticatedWallEntry />",
  },
  {
    area: "quiz",
    endpoint: 'INDEX: "/school/quizzes/student"',
    mount: "router.use('/school/quizzes', quizRoutes)",
    routeFile: "src/routes/v1/quiz.routes.js",
    required: [
      "'/student'",
      "'/student/:quizId/start'",
      "'/student/:quizId/submit'",
      "requireSchoolFeature('quiz.enabled', 'Quiz')",
    ],
    page: "<StudentQuizList />",
  },
  {
    area: "resources",
    endpoint: 'INDEX: "/school/resources"',
    mount: "router.use('/school/resources', resourceRoutes)",
    routeFile: "src/routes/v1/resource.routes.js",
    required: [
      "'/:resourceId/acknowledge'",
      "'/:resourceId/homework-submission'",
      "'resources:participate'",
    ],
    page: "<StudentResourcesPage />",
  },
  {
    area: "notifications",
    endpoint: 'INDEX: "/school/notifications"',
    mount: "router.use('/school/notifications', notificationInboxRoutes)",
    routeFile: "src/routes/v1/notificationInbox.routes.js",
    required: [
      "'/read-all'",
      "'/:recipientId/read'",
      "'/:recipientId/acknowledge'",
      "'notifications:read'",
    ],
    page: "<NotificationInbox />",
  },
  {
    area: "drop",
    endpoint: "CATEGORIES: (schoolSlug)",
    mount: "router.use('/public/drop', publicDropRouter)",
    routeFile: "src/routes/v1/drop.routes.js",
    required: [
      "'/:schoolSlug/categories'",
      "'/:schoolSlug/submissions'",
      "'/:schoolSlug/receipts'",
    ],
    serviceFile: "src/services/v1/drop.service.js",
    serviceRequired: ["drop.enabled"],
    page: "<AuthenticatedDropEntry />",
  },
];

for (const contract of routeContracts) {
  await check(
    "wiring",
    `${contract.area} UI, endpoint, mount, route, and guards agree`,
    async () => {
      requireText(
        frontendEndpoints,
        contract.endpoint,
        `${contract.area} frontend endpoint`,
      );
      requireText(frontendRoutes, contract.page, `${contract.area} page route`);
      requireText(
        backendIndex,
        contract.mount,
        `${contract.area} backend mount`,
      );
      const routeSource = await read(backendRoot, contract.routeFile);
      for (const expected of contract.required) {
        requireText(routeSource, expected, `${contract.area} backend route`);
      }
      if (contract.serviceFile) {
        const serviceSource = await read(backendRoot, contract.serviceFile);
        for (const expected of contract.serviceRequired) {
          requireText(
            serviceSource,
            expected,
            `${contract.area} backend feature guard`,
          );
        }
      }
    },
  );
}

const frontendFlowContracts = [
  {
    area: "growth",
    files: [
      [
        "src/pages/Growth/StudentGrowthPage.jsx",
        ['capability("growth")', "getOwnGrowth(20)"],
      ],
      [
        "src/api/growth.api.js",
        ["API_ENDPOINTS.SCHOOL.GROWTH.ME", "normalizeOwnGrowthResponse"],
      ],
    ],
  },
  {
    area: "spark",
    files: [
      [
        "src/pages/Spark/StudentSparkPage.jsx",
        ['capability("spark")', "getTodaySpark", "submitSparkResponse"],
      ],
      [
        "src/api/spark.api.js",
        ["API_ENDPOINTS.SCHOOL.SPARK.TODAY", "buildSparkSubmissionTransport"],
      ],
    ],
  },
  {
    area: "echo",
    files: [
      [
        "src/pages/Echo/StudentEchoPage.jsx",
        [
          'capability("echo")',
          "getOwnEchoes",
          "getSchoolEchoFeed",
          "submitStudentEcho",
        ],
      ],
      [
        "src/api/echo.api.js",
        [
          "API_ENDPOINTS.SCHOOL.ECHO.MINE",
          "API_ENDPOINTS.SCHOOL.ECHO.FEED",
          "buildEchoSubmissionTransport",
        ],
      ],
    ],
  },
  {
    area: "wall",
    files: [
      [
        "src/pages/Wall/AuthenticatedWallEntry.jsx",
        ['capability("walls")', "routes.PUBLIC_WALL.getPath"],
      ],
      [
        "src/pages/Wall/PublicSchoolWallPage.jsx",
        ["getPublicSchoolWall", "PublicWallPostCard"],
      ],
      [
        "src/api/public-wall.api.js",
        ["buildPublicWallTransport", "normalizePublicWallResponse"],
      ],
    ],
  },
  {
    area: "quiz",
    files: [
      [
        "src/pages/Quiz/StudentQuizList.jsx",
        ['capability("quizzes")', "getStudentQuizzes"],
      ],
      [
        "src/pages/Quiz/StudentQuizAttempt.jsx",
        ["startStudentQuiz", "saveStudentQuizAnswer", "submitStudentQuiz"],
      ],
      ["src/pages/Quiz/StudentQuizResult.jsx", ["getStudentQuizResult"]],
      [
        "src/api/quiz.api.js",
        [
          "API_ENDPOINTS.SCHOOL.QUIZZES.START",
          "API_ENDPOINTS.SCHOOL.QUIZZES.ANSWER",
          "API_ENDPOINTS.SCHOOL.QUIZZES.SUBMIT",
          "API_ENDPOINTS.SCHOOL.QUIZZES.RESULT",
        ],
      ],
    ],
  },
  {
    area: "resources",
    files: [
      [
        "src/pages/Resources/StudentResourcesPage.jsx",
        [
          'capability("resources")',
          "getStudentResources",
          "acknowledgeStudentResource",
          "submitStudentHomework",
        ],
      ],
      [
        "src/api/resource.api.js",
        [
          "API_ENDPOINTS.SCHOOL.RESOURCES.INDEX",
          "API_ENDPOINTS.SCHOOL.RESOURCES.ACKNOWLEDGE",
          "API_ENDPOINTS.SCHOOL.RESOURCES.HOMEWORK_SUBMISSION",
        ],
      ],
    ],
  },
  {
    area: "notifications",
    files: [
      [
        "src/pages/Notifications/NotificationInbox.jsx",
        [
          'capability("notifications")',
          "API_ENDPOINTS.SCHOOL.NOTIFICATIONS.READ_ALL",
          "API_ENDPOINTS.SCHOOL.NOTIFICATIONS.READ",
          "API_ENDPOINTS.SCHOOL.NOTIFICATIONS.ACKNOWLEDGE",
        ],
      ],
    ],
  },
  {
    area: "drop",
    files: [
      [
        "src/pages/Drop/AuthenticatedDropEntry.jsx",
        ['capability("drop")', "routes.PUBLIC_DROP.getPath"],
      ],
      [
        "src/pages/Drop/PublicDropPage.jsx",
        [
          "getDropCategories",
          "submitDrop",
          "getDropReceipt",
          "getDropReceiptFeed",
        ],
      ],
      [
        "src/api/drop.api.js",
        [
          "buildDropSubmissionTransport",
          "API_ENDPOINTS.PUBLIC.DROP.CATEGORIES",
          "API_ENDPOINTS.PUBLIC.DROP.RECEIPTS",
          "normalizeDropSubmissionResponse",
        ],
      ],
    ],
  },
];

for (const contract of frontendFlowContracts) {
  await check(
    "journey",
    `${contract.area} page actions reach the intended API client`,
    async () => {
      for (const [file, expectedValues] of contract.files) {
        const source = await read(studentRoot, file);
        for (const expected of expectedValues) {
          requireText(source, expected, `${contract.area} flow in ${file}`);
        }
      }
    },
  );
}

await check(
  "scope",
  "student and mounted backend route graphs contain no parent surface",
  () => {
    assert.ok(
      !/parent/i.test(frontendRoutes),
      "Student route graph contains a parent surface",
    );
    assert.ok(
      !/parent/i.test(backendIndex),
      "Mounted backend graph contains a parent surface",
    );
  },
);

await check(
  "identity",
  "student roster import is separate from one-time credential issue",
  async () => {
    const schoolRoutes = await read(
      backendRoot,
      "src/routes/v1/school.routes.js",
    );
    const rosterService = await read(
      backendRoot,
      "src/services/v1/studentRoster.service.js",
    );
    const schoolPage = await read(
      schoolRoot,
      "src/pages/Dashboard/Tenant/users/TenantUsers.jsx",
    );
    for (const expected of [
      "'/students/import'",
      "'/students/credentials/issue'",
      "'/students/:studentUserId/credentials/rotate'",
    ]) {
      requireText(schoolRoutes, expected, "student identity route");
    }
    requireText(
      rosterService,
      "passwordExposedOnce: true",
      "one-time credential issue",
    );
    requireText(
      rosterService,
      "reason, sessionsRevoked: true",
      "audited manual rotation",
    );
    assert.ok(
      !rosterService.includes("schoolUserCredentialDelivery"),
      "Student credentials must never enter the staff email-delivery flow",
    );
    requireText(schoolPage, "StudentRosterDialog", "school roster UI");
    requireText(
      schoolPage,
      "OneTimeCredentialsDialog",
      "one-time credential UI",
    );
  },
);

await check(
  "identity",
  "student identity stays independent of class and section changes",
  async () => {
    const rosterService = await read(
      backendRoot,
      "src/services/v1/studentRoster.service.js",
    );
    const schema = await read(backendRoot, "prisma/schema.prisma");
    requireText(
      schema,
      "@@unique([classSectionId, rollNo])",
      "class-local roll-number guard",
    );
    requireText(
      schema,
      "normalizedUsername String?",
      "permanent username identity",
    );
    requireText(
      rosterService,
      "username: user.username",
      "rotation preserves username",
    );
    assert.ok(
      !/data:\s*\{[^}]*username[^}]*classSectionId/s.test(rosterService),
      "Credential rotation must not derive identity from the current class",
    );
  },
);

await check(
  "recovery",
  "verified-email and authorised-school recovery paths are both wired",
  async () => {
    const authRoutes = await read(backendRoot, "src/routes/v1/auth.routes.js");
    const recoveryService = await read(
      backendRoot,
      "src/services/v1/studentRecovery.service.js",
    );
    const studentEndpoints = await read(
      studentRoot,
      "src/utils/api.constants.js",
    );
    const studentRoutes = await read(studentRoot, "src/routes/route.jsx");
    for (const expected of [
      "'/recovery-email'",
      "'/recovery-email/verify'",
      "'/forgot-password'",
      "'/reset-password'",
    ]) {
      requireText(authRoutes, expected, "student recovery route");
    }
    requireText(
      recoveryService,
      "emailVerifiedAt",
      "verified-email recovery requirement",
    );
    requireText(
      recoveryService,
      "sessionsRevoked: true",
      "reset session revocation",
    );
    requireText(
      studentEndpoints,
      'FORGOT_PASSWORD: "/auth/forgot-password"',
      "recovery endpoint",
    );
    requireText(
      studentRoutes,
      "<RecoveryEmailSetupPage />",
      "recovery setup page",
    );
    requireText(studentRoutes, "<ResetPasswordPage />", "password-reset page");
  },
);

const failures = checks.filter((item) => item.status === "FAIL");
for (const item of checks) {
  const marker = item.status === "PASS" ? "✓" : "✗";
  console.log(
    `${marker} [${item.area}] ${item.name}${item.detail ? ` — ${item.detail}` : ""}`,
  );
}

console.log(
  `\nMVP logic harness: ${checks.length - failures.length}/${checks.length} checks passed.`,
);
if (failures.length) process.exitCode = 1;
