import assert from "node:assert/strict";
import test from "node:test";
import {
  getStudentRealtimeNotice,
  invalidateStudentRealtimeDomains,
} from "../realtime/studentRealtime.registry.js";

test("student realtime marks notification queries stale and refreshes active ones", async () => {
  const calls = [];
  await invalidateStudentRealtimeDomains(
    { invalidateQueries: async (input) => calls.push(input) },
    new Set(["communications"]),
  );
  assert.deepEqual(calls, [
    {
      queryKey: ["school.notifications"],
      type: "all",
      refetchType: "active",
    },
  ]);
});

test("student realtime resync marks the cache stale and refreshes active queries", async () => {
  const calls = [];
  await invalidateStudentRealtimeDomains(
    { invalidateQueries: async (input) => calls.push(input) },
    new Set(["all"]),
  );
  assert.deepEqual(calls, [{ type: "all", refetchType: "active" }]);
});

test("student realtime shows only student-owned Echo activity", () => {
  assert.equal(
    getStudentRealtimeNotice({
      eventType: "echo.student-status.changed.v1",
    }),
    "Your Echo has a new update.",
  );
  assert.equal(
    getStudentRealtimeNotice({
      eventType: "echo.school-approval.requested.v1",
    }),
    null,
  );
});
