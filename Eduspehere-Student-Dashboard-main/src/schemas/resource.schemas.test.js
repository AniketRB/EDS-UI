import assert from "node:assert/strict";
import test from "node:test";
import {
  buildHomeworkSubmissionBody,
  homeworkSubmissionSchema,
} from "./resource.schemas.js";

const attachmentAssetId = "119e690b-3327-4bf7-8710-589ecd497a84";

test("learning activities accept a response, a vault attachment, or both", () => {
  assert.equal(
    homeworkSubmissionSchema.parse({ response: "My answer", attachmentAssetId: "" })
      .response,
    "My answer",
  );
  assert.equal(
    homeworkSubmissionSchema.parse({
      response: "",
      attachmentAssetId,
    }).attachmentAssetId,
    attachmentAssetId,
  );
  assert.throws(() =>
    homeworkSubmissionSchema.parse({ response: "", attachmentAssetId: "" }),
  );
  assert.throws(() =>
    homeworkSubmissionSchema.parse({
      response: "Answer",
      attachmentAssetId: "not-a-uuid",
    }),
  );
});

test("learning activity transport contains only the strict backend submission object", () => {
  assert.deepEqual(
    buildHomeworkSubmissionBody({
      response: "  Completed explanation  ",
      attachmentAssetId: "",
    }),
    {
      submission: {
        response: "Completed explanation",
        attachmentAssetId: null,
      },
    },
  );
  assert.throws(() =>
    buildHomeworkSubmissionBody({
      response: "Answer",
      attachmentAssetId: "",
      studentId: "server-owned",
    }),
  );
});
