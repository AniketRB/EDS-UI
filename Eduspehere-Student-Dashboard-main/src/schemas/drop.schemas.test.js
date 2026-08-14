import assert from "node:assert/strict";
import test from "node:test";

import {
  buildDropSubmissionBody,
  dropReceiptLookupSchema,
  dropSubmissionSchema,
} from "./drop.schemas.js";

test("accepts the exact anonymous Drop submission contract", () => {
  const value = dropSubmissionSchema.parse({
    categorySlug: "bullying-safety",
    text: "  Please review a safety concern near the corridor.  ",
  });

  assert.deepEqual(value, {
    categorySlug: "bullying-safety",
    text: "Please review a safety concern near the corridor.",
  });
});

test("rejects short, oversized, and unexpected Drop fields", () => {
  assert.equal(
    dropSubmissionSchema.safeParse({ categorySlug: "ideas", text: "short" })
      .success,
    false
  );
  assert.equal(
    dropSubmissionSchema.safeParse({
      categorySlug: "ideas",
      text: "x".repeat(2001),
    }).success,
    false
  );
  assert.equal(
    dropSubmissionSchema.safeParse({
      categorySlug: "ideas",
      text: "A valid anonymous suggestion.",
      email: "must-not-be-sent@example.test",
    }).success,
    false
  );
});

test("builds only categorySlug and text for the submission body", () => {
  assert.deepEqual(
    buildDropSubmissionBody({
      categorySlug: "ideas",
      text: "A valid anonymous suggestion for the school.",
    }),
    {
      categorySlug: "ideas",
      text: "A valid anonymous suggestion for the school.",
    }
  );
});

test("requires an unguessable UUID receipt identifier", () => {
  assert.equal(
    dropReceiptLookupSchema.safeParse({
      submissionId: "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe",
    }).success,
    true
  );
  assert.equal(
    dropReceiptLookupSchema.safeParse({ submissionId: "receipt-123" }).success,
    false
  );
});
