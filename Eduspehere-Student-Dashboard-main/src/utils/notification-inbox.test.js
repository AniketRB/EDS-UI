import assert from "node:assert/strict";
import test from "node:test";

import {
  buildNotificationQuery,
  normalizeNotificationListResponse,
} from "./notification-inbox.js";

const recipientId = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";
const notificationId = "ea73560c-4f4a-4e31-a65b-4b5f8c63b89e";

test("builds only supported notification filters", () => {
  assert.equal(
    buildNotificationQuery({
      page: 2,
      limit: 20,
      category: "SCHOOL_NOTICE",
      readState: "UNREAD",
      urgent: true,
    }),
    "page=2&limit=20&readState=UNREAD&category=SCHOOL_NOTICE&urgent=true"
  );
  assert.throws(() => buildNotificationQuery({ category: "PRIVATE" }));
  assert.throws(() => buildNotificationQuery({ readState: "DELETED" }));
});

test("normalizes notification bodies to plain text and drops extra fields", () => {
  const result = normalizeNotificationListResponse({
    success: true,
    data: {
      items: [
        {
          recipientId,
          id: notificationId,
          category: "SCHOOL_NOTICE",
          title: "<b>School update</b>",
          body: "<script>bad()</script><p>Classes begin at nine.</p>",
          urgent: true,
          requiresAcknowledgement: true,
          actor: {
            fullName: "<b>Ms Sharma</b>",
            kind: "TEACHER",
            avatarUrl: null,
          },
          sourceType: "ANNOUNCEMENT",
          sourceId: null,
          createdAt: "2026-07-12T10:00:00.000Z",
          archivedAt: null,
          readAt: null,
          acknowledgedAt: null,
          schoolId: "must-not-leak",
          deleteUrl: "/must-not-exist",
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

  assert.equal(result.items[0].title, "School update");
  assert.equal(result.items[0].body, "Classes begin at nine.");
  assert.equal(result.items[0].actor.fullName, "Ms Sharma");
  assert.equal(result.items[0].actor.kind, "TEACHER");
  assert.equal(result.items[0].requiresAcknowledgement, true);
  assert.equal(result.items[0].schoolId, undefined);
  assert.equal(result.items[0].deleteUrl, undefined);
});

test("rejects invalid notification envelopes and identities", () => {
  assert.throws(() => normalizeNotificationListResponse({ success: false }));
  assert.throws(() =>
    normalizeNotificationListResponse({
      success: true,
      data: {
        items: [
          {
            recipientId: "not-a-uuid",
            id: notificationId,
            category: "SYSTEM",
            title: "Notice",
            body: "A valid message.",
            actor: {
              fullName: "EduSphere System",
              kind: "SYSTEM",
              avatarUrl: null,
            },
            createdAt: "2026-07-12T10:00:00.000Z",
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
    })
  );
});

test("rejects notifications without a displayable actor", () => {
  assert.throws(() =>
    normalizeNotificationListResponse({
      success: true,
      data: {
        items: [
          {
            recipientId,
            id: notificationId,
            category: "SYSTEM",
            title: "Notice",
            body: "A valid message.",
            createdAt: "2026-07-12T10:00:00.000Z",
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
    })
  );
});
