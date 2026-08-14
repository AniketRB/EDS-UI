import assert from "node:assert/strict";
import test from "node:test";
import { getCanonicalActorPath } from "../src/pages/Dashboard/Tenant/utils/actorIdentity.utils.js";

const context = (kind, permissions, id = "viewer-1") => ({
  user: { id, kind },
  permissions,
});

test("UX-16 links an in-scope student only when relationship and permission permit it", () => {
  const actor = { userId: "student-1", kind: "STUDENT" };
  assert.equal(
    getCanonicalActorPath({
      actor,
      tenantContext: context("TEACHER", ["growth:view-assigned"]),
      tenantScoped: true,
      relationshipScoped: true,
    }),
    "/dashboard/tenant/students/student-1/profile",
  );
  assert.equal(
    getCanonicalActorPath({
      actor,
      tenantContext: context("TEACHER", ["growth:view-assigned"]),
      tenantScoped: true,
    }),
    null,
  );
});

test("UX-16 links teacher profiles only for administrators with user authority", () => {
  const actor = { userId: "teacher-1", kind: "TEACHER" };
  assert.equal(
    getCanonicalActorPath({
      actor,
      tenantContext: context("PRINCIPAL", ["school:users:manage"]),
      tenantScoped: true,
    }),
    "/dashboard/tenant/people/faculty/teacher-1",
  );
  assert.equal(
    getCanonicalActorPath({
      actor,
      tenantContext: context("TEACHER", ["school:users:manage"]),
      tenantScoped: true,
    }),
    null,
  );
});

test("UX-16 never emits a route for hidden, unidentified, or unattested identities", () => {
  const tenantContext = context("PRINCIPAL", ["academics:read", "school:users:manage"]);
  const actor = { userId: "student-1", kind: "STUDENT" };
  assert.equal(getCanonicalActorPath({ actor, tenantContext }), null);
  assert.equal(
    getCanonicalActorPath({ actor, tenantContext, tenantScoped: true, identityHidden: true }),
    null,
  );
  assert.equal(
    getCanonicalActorPath({
      actor: { fullName: "No exposed identifier", kind: "STUDENT" },
      tenantContext,
      tenantScoped: true,
    }),
    null,
  );
});

test("UX-16 keeps the current staff identity on the canonical self profile", () => {
  assert.equal(
    getCanonicalActorPath({
      actor: { userId: "viewer-1", kind: "TEACHER" },
      tenantContext: context("TEACHER", []),
      tenantScoped: true,
    }),
    "/dashboard/tenant/staff-profile",
  );
});
