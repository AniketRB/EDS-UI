import assert from "node:assert/strict";
import test from "node:test";
import {
  buildEchoSubmissionBody,
  echoSubmissionSchema,
} from "./echo.schemas.js";

test("accepts a strict 10 to 3000 character named Echo", () => {
  assert.equal(
    echoSubmissionSchema.parse({ text: "  I kept trying.  " }).text,
    "I kept trying.",
  );
  assert.equal(
    echoSubmissionSchema.safeParse({ text: "short" }).success,
    false,
  );
  assert.equal(
    echoSubmissionSchema.safeParse({ text: "x".repeat(3001) }).success,
    false,
  );
  assert.equal(
    echoSubmissionSchema.safeParse({ text: "A valid Echo", anonymous: true })
      .success,
    false,
  );
});

test("builds only the backend Echo object", () => {
  assert.deepEqual(
    buildEchoSubmissionBody({ text: "  A named reflection  " }),
    {
      echo: { text: "A named reflection", category: "REFLECTION" },
    },
  );
});
