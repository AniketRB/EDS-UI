import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  buildTenantGrowthCycleCreatePayload,
  buildTenantGrowthCycleReasonPayload,
  getTenantGrowthCycleActions,
  getTenantGrowthCycleEndDate,
  projectTenantGrowthCycle,
} from "../src/pages/Dashboard/Tenant/growth/utils/tenantGrowth.utils.js";

const cycle = (overrides = {}) =>
  projectTenantGrowthCycle({
    id: "1b1348fb-2c22-4a73-90b8-49ca8b4ea83e",
    academicYearId: "ca0146ce-b63d-405e-9f25-74d05231fce3",
    cycleNumber: 2,
    startsOn: "2026-07-15T00:00:00.000Z",
    endsOn: "2026-07-29T00:00:00.000Z",
    status: "PLANNED",
    effectiveStatus: "PLANNED",
    ...overrides,
  });

test("Growth cycle projection retains lifecycle dates without timezone drift", () => {
  const projected = cycle();
  assert.equal(projected.startsOn, "2026-07-15");
  assert.equal(projected.endsOn, "2026-07-29");
  assert.equal(projected.cycleNumber, 2);
});

test("Growth cycle actions follow server lifecycle constraints", () => {
  assert.deepEqual(getTenantGrowthCycleActions(cycle(), "2026-07-20"), {
    open: true,
    freeze: false,
    recalculate: false,
    lock: false,
  });
  assert.deepEqual(
    getTenantGrowthCycleActions(
      cycle({ status: "OPEN", effectiveStatus: "FROZEN" }),
      "2026-07-30",
    ),
    { open: false, freeze: true, recalculate: false, lock: false },
  );
  assert.equal(
    getTenantGrowthCycleActions(
      cycle({ status: "COMPUTED", effectiveStatus: "COMPUTED" }),
      "2026-07-30",
    ).lock,
    true,
  );
  assert.deepEqual(
    getTenantGrowthCycleActions(
      cycle({ status: "LOCKED", effectiveStatus: "LOCKED" }),
      "2026-07-30",
    ),
    { open: false, freeze: false, recalculate: false, lock: false },
  );
});

test("Growth cycle creation strips an empty optional term and derives day fifteen", () => {
  assert.deepEqual(
    buildTenantGrowthCycleCreatePayload({
      academicYearId: "ca0146ce-b63d-405e-9f25-74d05231fce3",
      academicTermId: "",
      startsOn: "2026-07-15",
    }),
    {
      academicYearId: "ca0146ce-b63d-405e-9f25-74d05231fce3",
      startsOn: "2026-07-15",
    },
  );
  assert.equal(getTenantGrowthCycleEndDate("2026-07-15"), "2026-07-29");
});

test("Growth lifecycle reasons require meaningful audited context", () => {
  assert.deepEqual(
    buildTenantGrowthCycleReasonPayload({
      reason: "Cycle window has completed",
    }),
    { reason: "Cycle window has completed" },
  );
  assert.throws(() => buildTenantGrowthCycleReasonPayload({ reason: "done" }));
});

test("School Admins can discover the gated Cycles workspace", async () => {
  const source = await readFile(
    new URL(
      "../src/pages/Dashboard/Tenant/growth/components/AdminGrowthHub.jsx",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(source, /WorkspaceTabsTrigger value="cycles"/);
  assert.match(source, /part of the baseline School Admin role/);
  assert.match(source, /you cannot change your own access/);
  assert.match(source, /canManageCycles \? \(/);
});
