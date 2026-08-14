import assert from "node:assert/strict";
import test from "node:test";

import { getMainNavigation, MVP_CAPABILITY_KEYS } from "./nav.constant.js";

test("shows My profile when the student may read their own profile", () => {
  const navigation = getMainNavigation({
    permissions: ["school:profile:read"],
    features: {},
  });

  assert.equal(MVP_CAPABILITY_KEYS.includes("profile"), true);
  assert.deepEqual(
    navigation.map((item) => item.routeKey),
    ["dashboard", "profile"],
  );
  assert.equal(navigation[1].url, "/dashboard/profile");
});

test("does not advertise My profile without the self-profile permission", () => {
  const navigation = getMainNavigation({ permissions: [], features: {} });

  assert.equal(
    navigation.some((item) => item.routeKey === "profile"),
    false,
  );
});
