import assert from "node:assert/strict";
import test from "node:test";
import {
  tenantCustomRoleSchema,
  tenantPermissionOverrideSchema,
  tenantRoleAssignmentSchema,
} from "../src/pages/Dashboard/Tenant/rbac/schemas/tenantRbac.schemas.js";
import {
  buildTenantCustomRolePayload,
  buildTenantPermissionOverridePayload,
  buildTenantRoleAssignmentPayload,
  buildTenantRolePermissionPayload,
  canActorGrantTenantRole,
  canAssignTenantRole,
  getAssignableTenantRoles,
  getTenantRoleMutationBlock,
  getTenantUserMutationBlock,
  groupTenantPermissions,
  isTenantRoleAssignmentActive,
} from "../src/pages/Dashboard/Tenant/rbac/utils/tenantRbac.utils.js";

const roleId = "11111111-1111-4111-8111-111111111111";
const permissionId = "22222222-2222-4222-8222-222222222222";
const otherPermissionId = "33333333-3333-4333-8333-333333333333";
const permissions = [
  {
    id: permissionId,
    slug: "roles:read",
    name: "View roles",
    module: "rbac",
  },
  {
    id: otherPermissionId,
    slug: "audit:view-school",
    name: "View school audit",
    module: "audit",
  },
];

test("tenant RBAC policy blocks Principal, self, and SchoolAdmin system-role mutation", () => {
  assert.match(
    getTenantRoleMutationBlock({
      actorKind: "PRINCIPAL",
      canManage: true,
      role: { slug: "principal", isSystem: true },
    }),
    /Principal role/,
  );
  assert.match(
    getTenantRoleMutationBlock({
      actorKind: "SCHOOL_ADMIN",
      canManage: true,
      role: { slug: "teacher", isSystem: true },
    }),
    /cannot change system roles/,
  );
  assert.equal(
    getTenantRoleMutationBlock({
      actorKind: "SCHOOL_ADMIN",
      canManage: true,
      role: { slug: "mentor", isSystem: false },
    }),
    null,
  );
  assert.match(
    getTenantUserMutationBlock({
      actorUserId: roleId,
      canManage: true,
      targetUser: { id: roleId, kind: "SCHOOL_ADMIN" },
    }),
    /own roles/,
  );
  assert.match(
    getTenantUserMutationBlock({
      actorUserId: roleId,
      canManage: true,
      targetUser: { id: "other", kind: "PRINCIPAL" },
    }),
    /Principal access/,
  );
});

test("assignable roles enforce user kind and the actor permission subset", () => {
  const target = { id: "teacher", kind: "TEACHER" };
  const roles = [
    {
      id: "principal",
      slug: "principal",
      isSystem: true,
      permissions: [],
    },
    {
      id: "teacher",
      slug: "teacher",
      isSystem: true,
      permissions: [{ slug: "roles:read" }],
    },
    {
      id: "student",
      slug: "student",
      isSystem: true,
      permissions: [],
    },
    {
      id: "mentor",
      slug: "mentor",
      isSystem: false,
      permissions: [{ slug: "roles:read" }],
    },
    {
      id: "auditor",
      slug: "auditor",
      isSystem: false,
      permissions: [{ slug: "audit:view-school" }],
    },
  ];
  assert.equal(canAssignTenantRole(roles[0], target), false);
  assert.equal(canAssignTenantRole(roles[1], target), true);
  assert.equal(canAssignTenantRole(roles[2], target), false);
  assert.equal(canActorGrantTenantRole(roles[4], ["roles:read"]), false);
  assert.equal(
    canActorGrantTenantRole(
      { id: "incomplete", slug: "incomplete", isSystem: false },
      ["roles:read"],
    ),
    false,
  );
  assert.deepEqual(
    getAssignableTenantRoles(roles, target, ["roles:read"]).map(
      (role) => role.id,
    ),
    ["teacher", "mentor"],
  );
});

test("custom-role and replacement payloads never accept scope or unauthorized grants", () => {
  const payload = buildTenantCustomRolePayload(
    {
      name: "  Class Mentor  ",
      description: "  Supports assigned classes  ",
      permissionIds: [permissionId, permissionId],
    },
    permissions,
    ["roles:read"],
  );
  assert.deepEqual(payload, {
    role: {
      name: "Class Mentor",
      description: "Supports assigned classes",
      permissionIds: [permissionId],
    },
  });
  assert.equal(payload.role.schoolId, undefined);
  assert.equal(payload.role.slug, undefined);
  assert.equal(payload.role.isSystem, undefined);
  assert.throws(
    () =>
      buildTenantRolePermissionPayload([otherPermissionId], permissions, [
        "roles:read",
      ]),
    /currently hold/,
  );
  assert.equal(
    tenantCustomRoleSchema.safeParse({
      name: "Mentor",
      description: "",
      permissionIds: [],
      schoolId: roleId,
    }).success,
    false,
  );
});

test("assignment windows are append-only payloads with ordered ISO validity", () => {
  const payload = buildTenantRoleAssignmentPayload({
    roleId,
    startsAt: "2030-01-01T09:00",
    endsAt: "2030-02-01T09:00",
  });
  assert.equal(payload.roleId, roleId);
  assert.match(payload.startsAt, /^2030-01-01T/);
  assert.match(payload.endsAt, /^2030-02-01T/);
  assert.equal(payload.userId, undefined);
  assert.equal(payload.schoolId, undefined);
  assert.equal(
    tenantRoleAssignmentSchema.safeParse({
      roleId,
      startsAt: "2030-02-01T09:00",
      endsAt: "2030-01-01T09:00",
    }).success,
    false,
  );
  assert.equal(
    isTenantRoleAssignmentActive(
      {
        startsAt: "2029-01-01T00:00:00.000Z",
        endsAt: "2031-01-01T00:00:00.000Z",
      },
      new Date("2030-01-01T00:00:00.000Z"),
    ),
    true,
  );
});

test("permission overrides require a bounded reason and expose only allowed plus reason", () => {
  assert.deepEqual(
    buildTenantPermissionOverridePayload({
      permissionId,
      allowed: false,
      reason: "  Temporary restriction  ",
    }),
    { allowed: false, reason: "Temporary restriction" },
  );
  assert.equal(
    tenantPermissionOverrideSchema.safeParse({
      permissionId,
      allowed: true,
      reason: "no",
    }).success,
    false,
  );
});

test("permission groups are deterministic by module and display name", () => {
  assert.deepEqual(
    groupTenantPermissions(permissions).map((group) => group.moduleName),
    ["audit", "rbac"],
  );
});
