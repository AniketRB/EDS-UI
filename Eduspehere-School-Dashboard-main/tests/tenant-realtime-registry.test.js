import assert from "node:assert/strict";
import test from "node:test";
import {
  getTenantRealtimeNotice,
  invalidateTenantRealtimeDomains,
} from "../src/realtime/tenantRealtime.registry.js";

test("tenant realtime marks active and inactive affected queries stale", async () => {
  const calls = [];
  const queryClient = {
    invalidateQueries: async (input) => calls.push(input),
  };
  await invalidateTenantRealtimeDomains(
    queryClient,
    new Set(["communications"]),
  );
  assert.equal(
    calls.some(({ queryKey }) => queryKey?.[0] === "tenant-notifications"),
    true,
  );
  assert.equal(
    calls.some(
      ({ queryKey }) => queryKey?.[0] === "tenant-sent-teacher-notices",
    ),
    true,
  );
  assert.equal(
    calls.every(
      ({ type, refetchType }) =>
        type === "all" && refetchType === "active",
    ),
    true,
  );
});

test("tenant realtime resync marks the whole cache stale and refreshes active queries", async () => {
  const calls = [];
  await invalidateTenantRealtimeDomains(
    { invalidateQueries: async (input) => calls.push(input) },
    new Set(["all"]),
  );
  assert.deepEqual(calls, [{ type: "all", refetchType: "active" }]);
});

test("tenant realtime exposes privacy-safe Echo activity notices", () => {
  assert.equal(
    getTenantRealtimeNotice({
      eventType: "echo.moderation.requested.v1",
    }),
    "New Echo awaiting review.",
  );
  assert.equal(
    getTenantRealtimeNotice({
      eventType: "echo.school-approval.requested.v1",
    }),
    "A Class Echo is ready for Principal review.",
  );
  assert.equal(
    getTenantRealtimeNotice({ eventType: "echo.moderation.changed.v1" }),
    null,
  );
});
