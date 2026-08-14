import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSparkResponseBody,
  sparkResponseSchema,
} from "./spark.schemas.js";

test("accepts exactly one text or option Spark response", () => {
  assert.equal(
    sparkResponseSchema.parse({ text: "  I listened.  " }).text,
    "I listened.",
  );
  assert.equal(sparkResponseSchema.safeParse({ text: "x" }).success, false);
  assert.equal(
    sparkResponseSchema.safeParse({ text: "x".repeat(2001) }).success,
    false,
  );
  assert.equal(
    sparkResponseSchema.safeParse({ text: "A response", score: 10 }).success,
    false,
  );
  assert.equal(
    sparkResponseSchema.parse({ selectedOptionId: "option_2" })
      .selectedOptionId,
    "option_2",
  );
  assert.equal(
    sparkResponseSchema.safeParse({
      text: "A response",
      selectedOptionId: "option_2",
    }).success,
    false,
  );
});

test("builds only the backend Spark response object", () => {
  assert.deepEqual(
    buildSparkResponseBody({ text: "  I helped a classmate.  " }),
    {
      response: { text: "I helped a classmate." },
    },
  );
  assert.deepEqual(buildSparkResponseBody({ selectedOptionId: "option_2" }), {
    response: { selectedOptionId: "option_2" },
  });
});
