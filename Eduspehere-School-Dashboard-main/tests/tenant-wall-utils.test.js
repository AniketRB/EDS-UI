import assert from "node:assert/strict";
import test from "node:test";
import {
  tenantWallConsentSchema,
  tenantWallPostSchema,
  tenantWallReviewSchema,
} from "../src/pages/Dashboard/Tenant/wall/schemas/tenantWall.schemas.js";
import {
  buildTenantWallConsentPayload,
  buildTenantWallConsentSearchParams,
  buildTenantWallPostPayload,
  buildTenantWallPostSearchParams,
  buildTenantWallPublicTogglePayload,
  buildTenantWallRevisionPayload,
  buildTenantWallReviewPayload,
  canEnterTenantWall,
  canReviewTenantWallPost,
  canReviseTenantWallPost,
  getTenantWallAvailableContentTypes,
  getTenantWallClassTeacherClasses,
  getTenantWallMappedClasses,
  getTenantWallPublicPath,
  hasTenantWallAuthority,
  isTenantWallSelfReviewBlocked,
  projectTenantWallConsent,
  projectTenantWallPost,
} from "../src/pages/Dashboard/Tenant/wall/utils/tenantWall.utils.js";
import { API_ENDPOINTS, QUERY_KEYS } from "../src/utils/api.constants.js";
import {
  PERMISSIONS,
  ROUTE_PERMISSIONS,
} from "../src/utils/permissions.constants.js";

const classSectionId = "11111111-1111-4111-8111-111111111111";
const studentUserId = "22222222-2222-4222-8222-222222222222";
const sourceId = "33333333-3333-4333-8333-333333333333";
const actorUserId = "44444444-4444-4444-8444-444444444444";
const otherUserId = "55555555-5555-4555-8555-555555555555";
const assetId = "66666666-6666-4666-8666-666666666666";

const contextFor = ({
  kind = "TEACHER",
  permissions = ["wall:submit"],
  wallEnabled = true,
  sparkEnabled = false,
  echoEnabled = false,
} = {}) => ({
  user: { id: actorUserId, kind },
  permissions,
  features: [
    { key: "schoolWall.enabled", enabled: wallEnabled },
    { key: "spark.enabled", enabled: sparkEnabled },
    { key: "echo.enabled", enabled: echoEnabled },
  ],
});

const classTeacherClasses = [
  { id: classSectionId, roles: ["CLASS_TEACHER"], subjects: [] },
];

const basePostValues = () => ({
  scope: "CLASS",
  contentType: "TEACHER_POST",
  title: "  Class garden update  ",
  body: "  Students documented the first seedlings.  ",
  media: [
    {
      assetId,
      url: "https://media.example.edu/garden.jpg",
      alt: "  Seedlings in the class garden  ",
    },
  ],
  sourceId: "",
  studentUserIds: [studentUserId],
  classSectionId,
  sourceWeekStart: "2030-01-07",
  pinExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
});

test("Wall entry requires the enabled feature, role permission, and mapped teacher context", () => {
  const teacher = contextFor();
  assert.equal(hasTenantWallAuthority(teacher), true);
  assert.equal(canEnterTenantWall(teacher, classTeacherClasses, true), true);
  assert.equal(canEnterTenantWall(teacher, [], true), false);
  assert.equal(canEnterTenantWall(teacher, classTeacherClasses, false), false);
  assert.equal(
    canEnterTenantWall(
      contextFor({ kind: "SCHOOL_ADMIN", permissions: ["wall:manage"] }),
      [],
      false,
    ),
    true,
  );
  assert.equal(
    hasTenantWallAuthority(contextFor({ wallEnabled: false })),
    false,
  );
  assert.equal(hasTenantWallAuthority(contextFor({ permissions: [] })), false);
  assert.equal(
    hasTenantWallAuthority(
      contextFor({ kind: "SCHOOL_ADMIN", permissions: ["wall:submit"] }),
    ),
    false,
  );
});

test("available Wall types follow staff role and real candidate API capability", () => {
  const classes = [
    ...classTeacherClasses,
    { id: "subject", roles: [], subjects: [{ id: "subject-map" }] },
  ];
  assert.deepEqual(getTenantWallMappedClasses(classes), classes);
  assert.deepEqual(
    getTenantWallClassTeacherClasses(classes),
    classTeacherClasses,
  );
  assert.deepEqual(getTenantWallAvailableContentTypes(contextFor()), [
    "TEACHER_POST",
    "PHOTO_GALLERY",
  ]);
  assert.deepEqual(
    getTenantWallAvailableContentTypes(
      contextFor({
        permissions: ["wall:submit", "spark:moderate", "achievement:verify"],
        sparkEnabled: true,
      }),
      { classTeacherClasses },
    ),
    [
      "TEACHER_POST",
      "PHOTO_GALLERY",
      "ASK_A_RESPONSE",
      "SPARK_PICK",
      "ACHIEVEMENT",
    ],
  );
  assert.deepEqual(
    getTenantWallAvailableContentTypes(
      contextFor({
        kind: "PRINCIPAL",
        permissions: ["wall:manage", "echo:moderate"],
        echoEnabled: true,
      }),
    ),
    ["ADMIN_POST", "PHOTO_GALLERY", "ECHO_HIGHLIGHT"],
  );
});

test("staff-authored and source-backed post payloads strip UI scope fields", () => {
  const values = basePostValues();
  const authored = buildTenantWallPostPayload(values, contextFor());
  assert.deepEqual(authored.post.studentUserIds, [studentUserId]);
  assert.equal(authored.post.scope, "CLASS");
  assert.equal(authored.post.classSectionId, classSectionId);
  assert.equal(authored.post.sourceWeekStart, undefined);
  assert.equal(authored.post.schoolId, undefined);
  assert.equal(authored.post.title, "Class garden update");
  assert.deepEqual(authored.post.media, [
    {
      assetId,
      alt: "Seedlings in the class garden",
    },
  ]);

  const sourceContext = contextFor({
    permissions: ["wall:submit", "spark:moderate"],
    sparkEnabled: true,
  });
  const source = buildTenantWallPostPayload(
    {
      ...values,
      contentType: "SPARK_PICK",
      sourceId,
      studentUserIds: [],
    },
    sourceContext,
    { classTeacherClasses },
  );
  assert.equal(source.post.sourceId, sourceId);
  assert.equal(source.post.studentUserIds, undefined);
  assert.equal(source.post.classSectionId, classSectionId);
  assert.equal(
    tenantWallPostSchema.safeParse({
      ...values,
      contentType: "SPARK_PICK",
      sourceId,
    }).success,
    false,
  );
  assert.equal(
    tenantWallPostSchema.safeParse({
      ...values,
      contentType: "PHOTO_GALLERY",
      media: [],
    }).success,
    false,
  );
  assert.equal(
    tenantWallPostSchema.safeParse({
      ...values,
      media: [{ url: "https://media.example.edu/a.jpg", alt: "Missing vault asset" }],
    }).success,
    false,
  );
});

test("post filters and requested-change revisions are bounded and immutable", () => {
  assert.equal(
    buildTenantWallPostSearchParams({
      page: 2,
      limit: 20,
      status: "REQUESTED_CHANGES",
      scope: "ALL",
      classSectionId: "",
      contentType: "TEACHER_POST",
    }),
    "page=2&limit=20&status=REQUESTED_CHANGES&scope=ALL&contentType=TEACHER_POST",
  );
  const post = {
    id: "post-1",
    title: "Old title",
    body: "Old body",
    media: [],
    contentType: "TEACHER_POST",
    authorUserId: actorUserId,
    status: "REQUESTED_CHANGES",
  };
  assert.deepEqual(
    buildTenantWallRevisionPayload(
      { title: "New title", body: "Old body", media: [] },
      post,
    ),
    { post: { title: "New title" } },
  );
  assert.throws(
    () =>
      buildTenantWallRevisionPayload(
        { title: "Old title", body: "Old body", media: [] },
        post,
      ),
    /Change at least one/,
  );
  const revision = buildTenantWallRevisionPayload(
    { title: "New title", body: "", media: [] },
    post,
  ).post;
  assert.equal(revision.body, null);
  assert.equal(revision.contentType, undefined);
  assert.equal(revision.studentUserIds, undefined);
  assert.equal(revision.sourceId, undefined);
});

test("review payloads and School Admin self-review policy mirror the server", () => {
  assert.deepEqual(
    buildTenantWallReviewPayload({ action: "APPROVE", note: "must strip" }),
    { review: { action: "APPROVE" } },
  );
  assert.deepEqual(
    buildTenantWallReviewPayload({
      action: "REQUEST_CHANGES",
      note: "  Add descriptive image text.  ",
    }),
    {
      review: {
        action: "REQUEST_CHANGES",
        note: "Add descriptive image text.",
      },
    },
  );
  assert.equal(
    tenantWallReviewSchema.safeParse({ action: "DECLINE", note: "" }).success,
    false,
  );
  const admin = contextFor({
    kind: "SCHOOL_ADMIN",
    permissions: ["wall:manage"],
  });
  const own = { status: "PENDING_REVIEW", authorUserId: actorUserId };
  const other = { status: "PENDING_REVIEW", authorUserId: otherUserId };
  assert.equal(canReviewTenantWallPost(own, admin), false);
  assert.equal(isTenantWallSelfReviewBlocked(own, admin), true);
  assert.equal(canReviewTenantWallPost(other, admin), true);
  assert.equal(
    canReviseTenantWallPost(
      { status: "REQUESTED_CHANGES", authorUserId: actorUserId },
      admin,
    ),
    true,
  );
});

test("consent payloads require ordered dates, vault evidence, and exact filters", () => {
  const grantedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  assert.deepEqual(
    buildTenantWallConsentPayload({
      studentUserId,
      guardianName: "  Guardian One  ",
      evidenceAssetId: actorUserId,
      grantedAt,
      expiresAt,
    }),
    {
      consent: {
        studentUserId,
        guardianName: "Guardian One",
        evidenceAssetId: actorUserId,
        grantedAt,
        expiresAt,
      },
    },
  );
  assert.equal(
    tenantWallConsentSchema.safeParse({
      studentUserId,
      guardianName: "Guardian One",
      evidenceAssetId: "not-a-uuid",
      grantedAt,
      expiresAt,
    }).success,
    false,
  );
  assert.equal(
    tenantWallConsentSchema.safeParse({
      studentUserId,
      guardianName: "Guardian One",
      evidenceAssetId: "",
      grantedAt: expiresAt,
      expiresAt: grantedAt,
    }).success,
    false,
  );
  assert.equal(
    buildTenantWallConsentSearchParams({
      page: 1,
      limit: 20,
      currentOnly: true,
      studentUserId,
    }),
    `page=1&limit=20&currentOnly=true&studentUserId=${studentUserId}`,
  );
});

test("internal Wall projections retain only action keys and UX-16 actor references", () => {
  const post = projectTenantWallPost({
    id: "post-1",
    authorUserId: actorUserId,
    contentType: "TEACHER_POST",
    title: "Title",
    media: [
      { url: "javascript:alert(1)", alt: "Unsafe" },
      { url: "https://media.example.edu/a.jpg", alt: "Safe" },
    ],
    status: "PENDING_REVIEW",
    sourceId,
    students: [
      {
        id: "private-profile",
        admissionNo: "A-101",
        user: {
          id: studentUserId,
          fullName: "Student One",
          email: "private@example.edu",
        },
      },
    ],
    reviews: [
      {
        id: "private-review",
        action: "REQUEST_CHANGES",
        note: "Update",
        reviewer: { id: otherUserId, fullName: "Admin One" },
      },
    ],
  });
  assert.equal(post.authorUserId, actorUserId);
  assert.equal(post.sourceId, undefined);
  assert.equal(post.media.length, 1);
  assert.equal(post.students[0].id, undefined);
  assert.equal(post.students[0].userId, studentUserId);
  assert.equal(post.students[0].email, undefined);
  assert.equal(post.reviews[0].id, undefined);
  assert.equal(post.reviews[0].reviewer.id, undefined);
  assert.equal(post.reviews[0].reviewer.userId, otherUserId);

  const consent = projectTenantWallConsent({
    id: "consent-1",
    guardianName: "Guardian One",
    evidenceUrl: "javascript:alert(1)",
    isCurrent: true,
    student: {
      id: "private-profile",
      admissionNo: "A-101",
      user: { id: studentUserId, fullName: "Student One", email: "private" },
    },
    recordedBy: { id: actorUserId, fullName: "Admin One" },
  });
  assert.equal(consent.studentUserId, studentUserId);
  assert.equal(consent.student.id, undefined);
  assert.equal(consent.student.userId, studentUserId);
  assert.equal(consent.student.email, undefined);
  assert.equal(consent.recordedBy.id, undefined);
  assert.equal(consent.recordedBy.userId, actorUserId);
  assert.equal(consent.evidenceUrl, null);
});

test("Wall endpoints, permissions, query keys, and public toggle are canonical", () => {
  assert.equal(PERMISSIONS.SUBMIT_TENANT_WALL, "wall:submit");
  assert.equal(PERMISSIONS.MANAGE_TENANT_WALL, "wall:manage");
  assert.deepEqual(ROUTE_PERMISSIONS["/dashboard/tenant/wall"], [
    "wall:submit",
    "wall:manage",
  ]);
  assert.equal(API_ENDPOINTS.SCHOOL.WALL, "/school/wall");
  assert.equal(
    API_ENDPOINTS.SCHOOL.WALL_REVIEW("post/value"),
    "/school/wall/post%2Fvalue/review",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.WALL_CONSENT_REVOKE("consent/value"),
    "/school/wall/consents/consent%2Fvalue/revoke",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.WALL_OVERDUE_SCAN,
    "/school/wall/overdue-scan",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.PUBLIC_WALL("school/value"),
    "/public/wall/school%2Fvalue",
  );
  assert.deepEqual(QUERY_KEYS.TENANT.WALL_POSTS, ["tenant-wall-posts"]);
  assert.deepEqual(buildTenantWallPublicTogglePayload(true), {
    school: { publicWallEnabled: true },
  });
  assert.equal(
    getTenantWallPublicPath("green-school"),
    "/public/wall/green-school",
  );
});
