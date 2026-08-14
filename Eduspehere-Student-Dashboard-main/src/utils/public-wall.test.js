import assert from "node:assert/strict";
import test from "node:test";
import {
  PUBLIC_WALL_CONTENT_TYPES,
  buildPublicWallTransport,
  isValidPublicWallSchoolSlug,
  normalizePublicWallResponse,
} from "./public-wall.js";

const postId = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";
const context = {
  schoolSlug: "sunrise-school",
  page: 1,
  limit: 12,
  contentType: "ALL",
};

const wallResponse = (overrides = {}) => ({
  success: true,
  data: {
    school: {
      name: "<b>Sunrise School</b>",
      slug: "sunrise-school",
      logoUrl: "https://cdn.example.edu/sunrise.png",
      primaryColor: "#1d4ed8",
      secondaryColor: "#7c3aed",
    },
    items: [
      {
        id: postId,
        contentType: "TEACHER_POST",
        title: "<b>Science showcase</b>",
        body: "<script>bad()</script><p>Students shared their working models.</p>",
        media: [
          {
            url: "https://cdn.example.edu/showcase.jpg",
            alt: "<b>Students presenting science models</b>",
          },
        ],
        publishedAt: "2026-07-12T10:00:00.000Z",
        pinExpiry: null,
        author: { fullName: "<b>Meera Teacher</b>", kind: "TEACHER" },
        students: [
          {
            fullName: "<b>Asha Student</b>",
            avatarUrl: "https://cdn.example.edu/asha.png",
          },
        ],
      },
    ],
    pagination: {
      page: 1,
      limit: 12,
      total: 1,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    },
    ...overrides,
  },
});

test("normalizes only the minimal approved public Wall projection", () => {
  const result = normalizePublicWallResponse(wallResponse(), context);
  assert.equal(result.school.name, "Sunrise School");
  assert.equal(result.school.primaryColor, "#1D4ED8");
  assert.equal(result.items[0].title, "Science showcase");
  assert.equal(result.items[0].body, "Students shared their working models.");
  assert.equal(result.items[0].media[0].alt, "Students presenting science models");
  assert.equal(result.items[0].author.fullName, "Meera Teacher");
  assert.equal(result.items[0].students[0].fullName, "Asha Student");
  assert.equal(result.items[0].status, undefined);
  assert.equal(result.items[0].sourceId, undefined);
});

test("rejects workflow, consent, identity, reaction, comment, and write fields", () => {
  for (const extraField of [
    { status: "PUBLISHED" },
    { public: true },
    { consentFlag: true },
    { sourceId: postId },
    { schoolId: postId },
    { reviews: [] },
    { reactions: [] },
    { comments: [] },
    { edit: { allowed: true } },
  ]) {
    assert.throws(() =>
      normalizePublicWallResponse(
        wallResponse({
          items: [{ ...wallResponse().data.items[0], ...extraField }],
        }),
        context,
      ),
    );
  }
  assert.throws(() =>
    normalizePublicWallResponse(
      wallResponse({
        items: [
          {
            ...wallResponse().data.items[0],
            students: [
              {
                ...wallResponse().data.items[0].students[0],
                studentId: postId,
              },
            ],
          },
        ],
      }),
      context,
    ),
  );
});

test("requires safe branding, HTTPS media, public author kinds, and identity-free students", () => {
  assert.throws(() =>
    normalizePublicWallResponse(
      wallResponse({ school: { ...wallResponse().data.school, primaryColor: "red" } }),
      context,
    ),
  );
  assert.throws(() =>
    normalizePublicWallResponse(
      wallResponse({
        items: [
          {
            ...wallResponse().data.items[0],
            media: [{ url: "http://unsafe.example/image.jpg", alt: "Unsafe" }],
          },
        ],
      }),
      context,
    ),
  );
  assert.throws(() =>
    normalizePublicWallResponse(
      wallResponse({
        items: [
          {
            ...wallResponse().data.items[0],
            author: { fullName: "Asha Student", kind: "STUDENT" },
          },
        ],
      }),
      context,
    ),
  );
  const minimal = normalizePublicWallResponse(
    wallResponse({
      school: {
        ...wallResponse().data.school,
        logoUrl: null,
        primaryColor: null,
        secondaryColor: "",
      },
      items: [
        {
          ...wallResponse().data.items[0],
          body: null,
          media: [],
          author: null,
          students: [],
        },
      ],
    }),
    context,
  );
  assert.equal(minimal.school.primaryColor, null);
  assert.equal(minimal.items[0].author, null);
});

test("enforces content filters and pagination against the requested query", () => {
  const filtered = normalizePublicWallResponse(wallResponse(), {
    ...context,
    contentType: "TEACHER_POST",
  });
  assert.equal(filtered.items[0].contentType, "TEACHER_POST");
  assert.throws(() =>
    normalizePublicWallResponse(wallResponse(), {
      ...context,
      contentType: "ACHIEVEMENT",
    }),
  );
  assert.throws(() =>
    normalizePublicWallResponse(
      wallResponse({
        pagination: { ...wallResponse().data.pagination, hasNext: true },
      }),
      context,
    ),
  );
  assert.throws(() =>
    normalizePublicWallResponse(
      wallResponse({ items: [] }),
      context,
    ),
  );
  assert.throws(() =>
    normalizePublicWallResponse(
      wallResponse({
        items: [wallResponse().data.items[0], wallResponse().data.items[0]],
        pagination: {
          ...wallResponse().data.pagination,
          total: 2,
        },
      }),
      context,
    ),
  );
  assert.throws(() =>
    normalizePublicWallResponse(wallResponse(), { ...context, page: 2 }),
  );
});

test("builds a bounded read-only public Wall transport", () => {
  assert.deepEqual(buildPublicWallTransport(context), {
    url: "/public/wall/sunrise-school",
    params: { page: 1, limit: 12 },
  });
  assert.deepEqual(
    buildPublicWallTransport({
      ...context,
      page: 2,
      contentType: "PHOTO_GALLERY",
    }),
    {
      url: "/public/wall/sunrise-school",
      params: { page: 2, limit: 12, contentType: "PHOTO_GALLERY" },
    },
  );
  assert.equal(PUBLIC_WALL_CONTENT_TYPES.length, 7);
  assert.equal(isValidPublicWallSchoolSlug("sunrise-school"), true);
  assert.equal(isValidPublicWallSchoolSlug("Sunrise School"), false);
  assert.throws(() => buildPublicWallTransport({ ...context, page: 0 }));
  assert.throws(() => buildPublicWallTransport({ ...context, limit: 101 }));
  assert.throws(() =>
    buildPublicWallTransport({ ...context, contentType: "PENDING_REVIEW" }),
  );
});
