import assert from "node:assert/strict";
import test from "node:test";
import {
  buildEchoListQuery,
  buildEchoSubmissionTransport,
  createEchoIdempotencyKey,
  getEchoSubmissionErrorMessage,
  getEchoViewCopy,
  normalizeEchoFeedResponse,
  normalizeEchoSubmissionResponse,
  normalizeOwnEchoListResponse,
} from "./echo.js";

test("Echo view copy matches personal, class, and school scope", () => {
  assert.match(getEchoViewCopy("mine").subtitle, /your submitted/i);
  assert.match(getEchoViewCopy("class").subtitle, /current class/i);
  assert.match(getEchoViewCopy("class").emptyDescription, /Class Teacher/i);
  assert.match(getEchoViewCopy("school").subtitle, /Principal/i);
  assert.match(getEchoViewCopy("school").emptyDescription, /school/i);
  assert.throws(() => getEchoViewCopy("unsupported"), /view is invalid/i);
});

const echoId = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";
const studentId = "ea73560c-4f4a-4e31-a65b-4b5f8c63b89e";
const userId = "9424c377-a63b-4713-bef2-fb9bd7ab24bd";
const classId = "09e3f43c-215f-4d79-9a10-2ce7de98b0cf";
const teacherId = "30f147aa-94cf-4a70-9e1c-20e80562a696";
const pagination = {
  page: 1,
  limit: 10,
  total: 1,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
};

const ownEcho = (overrides = {}) => ({
  id: echoId,
  text: "<b>I helped my team solve a difficult problem.</b>",
  displayStatus: "UNDER_REVIEW",
  conductBonus: 0,
  createdAt: "2026-07-12T10:00:00.000Z",
  moderatedAt: null,
  classSection: { id: classId, displayName: "Grade 9 A" },
  remark: null,
  ...overrides,
});

test("normalizes own Echoes using only neutral student-visible states", () => {
  const result = normalizeOwnEchoListResponse({
    success: true,
    data: { items: [ownEcho()], pagination },
  });
  assert.equal(
    result.items[0].text,
    "I helped my team solve a difficult problem.",
  );
  assert.equal(result.items[0].displayStatus, "UNDER_REVIEW");
  assert.equal(result.items[0].classSection.id, undefined);

  assert.throws(() =>
    normalizeOwnEchoListResponse({
      success: true,
      data: {
        items: [ownEcho({ archiveReason: "NOT_SUITABLE" })],
        pagination,
      },
    }),
  );
  assert.throws(() =>
    normalizeOwnEchoListResponse({
      success: true,
      data: { items: [ownEcho({ status: "ARCHIVED" })], pagination },
    }),
  );
});

test("keeps legacy acknowledged Echoes readable", () => {
  const result = normalizeOwnEchoListResponse({
    success: true,
    data: {
      items: [
        ownEcho({
          displayStatus: "ACKNOWLEDGED",
          conductBonus: 10,
          moderatedAt: "2026-07-12T11:00:00.000Z",
        }),
      ],
      pagination,
    },
  });
  assert.equal(result.items[0].displayStatus, "ACKNOWLEDGED");
  assert.equal(result.items[0].conductBonus, 10);
  assert.equal(result.items[0].remark, null);
});

test("normalizes published school feed rows with cumulative points", () => {
  const result = normalizeEchoFeedResponse({
    success: true,
    data: {
      items: [
        {
          id: echoId,
          text: "A thoughtful reflection",
          status: "APPROVED",
          conductBonus: 21,
          createdAt: "2026-07-12T10:00:00.000Z",
          moderatedAt: "2026-07-12T11:00:00.000Z",
          student: {
            id: studentId,
            user: {
              id: userId,
              fullName: "Asha Student",
              avatarUrl: "https://example.edu/asha.png",
            },
          },
          classSection: { id: classId, displayName: "Grade 9 A" },
          remark: {
            text: "Excellent reflection.",
            createdAt: "2026-07-12T11:00:00.000Z",
            teacher: { id: teacherId, fullName: "Mira Teacher" },
          },
        },
      ],
      pagination,
    },
  });
  assert.equal(result.items[0].displayStatus, "PUBLISHED");
  assert.equal(result.items[0].conductBonus, 21);
  assert.equal(result.items[0].remark.teacherName, "Mira Teacher");
  assert.equal(result.items[0].studentName, "Asha Student");
  assert.equal(result.items[0].status, undefined);
  assert.equal(result.items[0].student, undefined);

  assert.throws(() =>
    normalizeEchoFeedResponse({
      success: true,
      data: {
        items: [
          {
            id: echoId,
            text: "A private row",
            status: "ARCHIVED",
            conductBonus: 0,
            createdAt: "2026-07-12T10:00:00.000Z",
            moderatedAt: "2026-07-12T11:00:00.000Z",
            student: {
              id: studentId,
              user: { id: userId, fullName: "Asha Student", avatarUrl: null },
            },
            classSection: { id: classId, displayName: "Grade 9 A" },
            remark: null,
          },
        ],
        pagination,
      },
    }),
  );
});

test("validates submission replays and configurable cumulative points", () => {
  const submitted = normalizeEchoSubmissionResponse({
    success: true,
    data: { echo: ownEcho(), idempotentReplay: true },
  });
  assert.equal(submitted.idempotentReplay, true);
  const awarded = normalizeEchoSubmissionResponse({
    success: true,
    data: {
      echo: ownEcho({ conductBonus: 7, remark: null }),
      idempotentReplay: false,
    },
  });
  assert.equal(awarded.echo.conductBonus, 7);
  assert.throws(() =>
    normalizeEchoSubmissionResponse({
      success: true,
      data: { echo: ownEcho({ conductBonus: 301 }), idempotentReplay: false },
    }),
  );
  assert.throws(() =>
    normalizeEchoSubmissionResponse({
      success: true,
      data: {
        echo: ownEcho({ conductBonus: null }),
        idempotentReplay: false,
      },
    }),
  );
});

test("builds the exact retry-safe Echo transport and list query", () => {
  const key = "119e690b-3327-4bf7-8710-589ecd497a84";
  assert.equal(createEchoIdempotencyKey({ randomUUID: () => key }), key);
  assert.deepEqual(
    buildEchoSubmissionTransport({
      values: { text: "  A named Grade 9 reflection  " },
      idempotencyKey: key,
    }),
    {
      url: "/school/echo",
      body: {
        echo: {
          text: "A named Grade 9 reflection",
          category: "REFLECTION",
        },
      },
      headers: { "Idempotency-Key": key },
    },
  );
  assert.equal(buildEchoListQuery(2), "page=2&limit=10");
  assert.throws(() => buildEchoListQuery(0));
});

test("turns Echo eligibility failures into local student-facing guidance", () => {
  assert.equal(
    getEchoSubmissionErrorMessage({
      success: false,
      message: "Echo is available from Grade 8 onward",
    }),
    "Echo submissions begin in Grade 8. You can continue viewing your school’s Echoes below.",
  );
  assert.equal(
    getEchoSubmissionErrorMessage({
      message:
        "You have reached your daily Echo limit of 5. Try again tomorrow.",
    }),
    "You have used today’s 5 Echo submissions. You can submit again tomorrow.",
  );
  assert.equal(
    getEchoSubmissionErrorMessage({ message: "Unexpected failure" }),
    "Your Echo could not be submitted. Your draft is still here; try again.",
  );
});
