import assert from "node:assert/strict";
import test from "node:test";
import {
  buildTenantGrowthLeaderFeaturePayload,
  buildTenantHousePointsPayload,
  canFeatureTenantGrowthLeader,
  canManageTenantHonourBoard,
  getTenantGrowthLeaderFeatureFingerprint,
  getTenantHousePointsFingerprint,
  hasTenantHonourBoardAuthority,
  projectTenantHonourBoard,
} from "../src/pages/Dashboard/Tenant/honour-board/utils/tenantHonourBoard.utils.js";

const cycleId = "11111111-1111-4111-8111-111111111111";
const studentId = "22222222-2222-4222-8222-222222222222";
const houseId = "33333333-3333-4333-8333-333333333333";

const contextFor = ({
  kind = "PRINCIPAL",
  permissions = ["honour-board:read", "honour-board:manage", "wall:manage"],
  houseCupEnabled = true,
  wallEnabled = true,
} = {}) => ({
  user: { kind },
  permissions,
  features: [
    { key: "houseCup.enabled", enabled: houseCupEnabled },
    { key: "schoolWall.enabled", enabled: wallEnabled },
  ],
});

test("Honour Board access is administrator-only and feature-plus-permission gated", () => {
  assert.equal(hasTenantHonourBoardAuthority(contextFor()), true);
  assert.equal(canManageTenantHonourBoard(contextFor()), true);
  assert.equal(canFeatureTenantGrowthLeader(contextFor()), true);
  assert.equal(
    hasTenantHonourBoardAuthority(contextFor({ kind: "TEACHER" })),
    false,
  );
  assert.equal(
    hasTenantHonourBoardAuthority(contextFor({ kind: "STUDENT" })),
    false,
  );
  assert.equal(
    hasTenantHonourBoardAuthority(contextFor({ houseCupEnabled: false })),
    false,
  );
  assert.equal(
    hasTenantHonourBoardAuthority(contextFor({ permissions: [] })),
    false,
  );
  assert.equal(
    canManageTenantHonourBoard(
      contextFor({ permissions: ["honour-board:read"] }),
    ),
    false,
  );
  assert.equal(
    canFeatureTenantGrowthLeader(contextFor({ wallEnabled: false })),
    false,
  );
});

test("point and recognition payloads remain strict, scoped, and deterministic", () => {
  const points = buildTenantHousePointsPayload({
    points: "15",
    reason: "  Community garden leadership  ",
  });
  assert.deepEqual(points, {
    points: 15,
    reason: "Community garden leadership",
  });
  assert.equal(
    getTenantHousePointsFingerprint(houseId, points),
    JSON.stringify({ houseId, ...points }),
  );
  assert.throws(() =>
    buildTenantHousePointsPayload({
      points: 15,
      reason: "Community garden leadership",
      growthScore: 99,
    }),
  );

  const feature = buildTenantGrowthLeaderFeaturePayload(cycleId);
  assert.deepEqual(feature, { cycleId });
  assert.equal(
    getTenantGrowthLeaderFeatureFingerprint(studentId, feature),
    JSON.stringify({ studentId, cycleId }),
  );
});

test("server projections preserve explicit culture isolation and safe recognition state", () => {
  const projection = projectTenantHonourBoard({
    cultureOnly: true,
    growthImpact: "NONE",
    houses: [{ id: houseId, name: "Phoenix", points: 25, rank: 1 }],
    topGrowthLeaders: {
      cycle: { id: cycleId, cycleNumber: 2 },
      leaders: [
        {
          studentId,
          fullName: "Asha Rao",
          score: "91.50",
          rank: 1,
          recognition: { state: "PENDING_REVIEW", featured: false },
        },
      ],
    },
  });
  assert.equal(projection.cultureOnly, true);
  assert.equal(projection.growthImpact, "NONE");
  assert.equal(projection.houses[0].growthImpact, "NONE");
  assert.equal(projection.topGrowthLeaders.leaders[0].score, 91.5);
  assert.equal(
    projection.topGrowthLeaders.leaders[0].recognition.state,
    "PENDING_REVIEW",
  );
});
