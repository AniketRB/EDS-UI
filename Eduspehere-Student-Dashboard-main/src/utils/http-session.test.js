import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyStudentApiFailure,
  STUDENT_API_FAILURE_KIND,
} from "./http-session.js";

test("only 401 responses are treated as student authentication failures", () => {
  assert.equal(
    classifyStudentApiFailure(401),
    STUDENT_API_FAILURE_KIND.AUTHENTICATION,
  );
  for (const status of [400, 403, 404, 409, 422, 500, undefined]) {
    assert.equal(
      classifyStudentApiFailure(status),
      STUDENT_API_FAILURE_KIND.REQUEST,
    );
  }
});
