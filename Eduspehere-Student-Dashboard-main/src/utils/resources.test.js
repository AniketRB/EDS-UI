import assert from "node:assert/strict";
import test from "node:test";
import {
  buildResourceListQuery,
  normalizeHomeworkSubmissionResponse,
  normalizeResourceAcknowledgementResponse,
  normalizeStudentResourceListResponse,
} from "./resources.js";

const resourceId = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";
const submissionId = "ea73560c-4f4a-4e31-a65b-4b5f8c63b89e";
const studentId = "9424c377-a63b-4713-bef2-fb9bd7ab24bd";
const creatorId = "09e3f43c-215f-4d79-9a10-2ce7de98b0cf";

const pagination = {
  page: 1,
  limit: 20,
  total: 1,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
};

test("normalizes only the current student's assigned resource projection", () => {
  const result = normalizeStudentResourceListResponse({
    success: true,
    data: {
      visibility: "OWN_ASSIGNED",
      items: [
        {
          id: resourceId,
          type: "REFLECTION",
          targetType: "WHOLE_CLASS",
          title: "<b>Science reflection</b>",
          body: "<script>bad()</script><p>Explain the result.</p>",
          attachmentUrl: "https://example.edu/brief.pdf",
          deadline: "2026-07-20T10:00:00.000Z",
          archived: false,
          createdAt: "2026-07-12T10:00:00.000Z",
          updatedAt: "2026-07-12T10:00:00.000Z",
          creator: { id: creatorId, fullName: "Asha Teacher" },
          classSection: null,
          classSubject: null,
          acknowledgedAt: null,
          submission: null,
          peerSubmissions: [{ studentId }],
        },
      ],
      pagination,
    },
  });
  assert.equal(result.items[0].title, "Science reflection");
  assert.equal(result.items[0].body, "Explain the result.");
  assert.equal(result.items[0].completionState, "PENDING");
  assert.equal(result.items[0].peerSubmissions, undefined);
  assert.equal(result.items[0].creatorName, "Asha Teacher");
});

test("rejects teacher visibility and unsafe resource links", () => {
  assert.throws(() =>
    normalizeStudentResourceListResponse({
      success: true,
      data: { visibility: "OWN_CREATED", items: [], pagination },
    }),
  );
  assert.throws(() =>
    normalizeStudentResourceListResponse({
      success: true,
      data: {
        visibility: "OWN_ASSIGNED",
        items: [
          {
            id: resourceId,
            type: "LINK",
            targetType: "WHOLE_CLASS",
            title: "Unsafe",
            attachmentUrl: "javascript:alert(1)",
            deadline: null,
            archived: false,
            createdAt: "2026-07-12T10:00:00.000Z",
            updatedAt: "2026-07-12T10:00:00.000Z",
            creator: { id: creatorId, fullName: "Teacher" },
            classSection: null,
            classSubject: null,
            acknowledgedAt: null,
            submission: null,
          },
        ],
        pagination,
      },
    }),
  );
});

test("mutation responses validate resource ownership and drop student identifiers", () => {
  const acknowledgement = normalizeResourceAcknowledgementResponse(
    {
      success: true,
      data: {
        acknowledgement: {
          id: submissionId,
          resourceId,
          studentId,
          acknowledgedAt: "2026-07-12T10:00:00.000Z",
        },
        idempotentReplay: true,
      },
    },
    resourceId,
  );
  assert.equal(acknowledgement.idempotentReplay, true);
  assert.equal(acknowledgement.studentId, undefined);

  const homework = normalizeHomeworkSubmissionResponse(
    {
      success: true,
      data: {
        submission: {
          id: submissionId,
          resourceId,
          studentId,
          status: "LATE",
          response: "Completed",
          attachmentUrl: null,
          submittedAt: "2026-07-21T10:00:00.000Z",
          reviewedAt: null,
          feedback: null,
        },
        idempotentReplay: false,
      },
    },
    resourceId,
  );
  assert.equal(homework.submission.status, "LATE");
  assert.equal(homework.submission.studentId, undefined);
});

test("resource list queries admit only supported type and archive states", () => {
  assert.equal(
    buildResourceListQuery({ page: 2, type: "HOMEWORK", state: "ARCHIVED" }),
    "page=2&limit=20&state=ARCHIVED&type=HOMEWORK",
  );
  assert.equal(
    buildResourceListQuery({ page: 1, type: "SURVEY", state: "ACTIVE" }),
    "page=1&limit=20&state=ACTIVE&type=SURVEY",
  );
  assert.throws(() =>
    buildResourceListQuery({ page: 1, type: "PEERS", state: "ACTIVE" }),
  );
  assert.throws(() =>
    buildResourceListQuery({ page: 1, type: "ALL", state: "DELETED" }),
  );
});

test("fails closed on empty activity responses and invalid acknowledgement dates", () => {
  assert.throws(() =>
    normalizeHomeworkSubmissionResponse(
      {
        success: true,
        data: {
          submission: {
            id: submissionId,
            resourceId,
            status: "SUBMITTED",
            response: null,
            attachmentUrl: null,
            submittedAt: "2026-07-21T10:00:00.000Z",
            reviewedAt: null,
            feedback: null,
          },
          idempotentReplay: false,
        },
      },
      resourceId,
    ),
  );

  assert.throws(() =>
    normalizeResourceAcknowledgementResponse(
      {
        success: true,
        data: {
          acknowledgement: {
            id: submissionId,
            resourceId,
            acknowledgedAt: "not-a-date",
          },
          idempotentReplay: false,
        },
      },
      resourceId,
    ),
  );
});
