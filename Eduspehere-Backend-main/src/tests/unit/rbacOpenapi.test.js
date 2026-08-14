import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import YAML from 'yaml';

const document = YAML.parse(fs.readFileSync('docs/api/edusphere-openapi.yaml', 'utf8'));

const tenantPaths = [
  '/school/rbac/roles',
  '/school/rbac/roles/{roleId}',
  '/school/rbac/roles/{roleId}/permissions',
  '/school/rbac/permissions',
  '/school/rbac/permissions/{permissionId}',
  '/school/rbac/users/{userId}',
  '/school/rbac/users/{userId}/role-assignments',
  '/school/rbac/users/{userId}/permission-overrides/{permissionId}',
];

const systemPaths = tenantPaths.map((path) =>
  path.replace('/school/rbac', '/onboarding/schools/{schoolId}/rbac'),
);

test('OpenAPI exposes only explicit tenant and selected-school RBAC operations', () => {
  for (const path of [...tenantPaths, ...systemPaths]) {
    assert.ok(document.paths[path], `Missing RBAC path: ${path}`);
    assert.equal(document.paths[path].delete, undefined, `RBAC deletion is forbidden: ${path}`);
    assert.equal(document.paths[path].patch, undefined, `RBAC history cannot be patched: ${path}`);
  }

  assert.ok(document.paths['/school/rbac/roles'].get);
  assert.ok(document.paths['/school/rbac/roles'].post);
  assert.ok(document.paths['/school/rbac/roles/{roleId}/permissions'].put);
  assert.ok(document.paths['/school/rbac/permissions/{permissionId}'].get);
  assert.ok(document.paths['/school/rbac/users/{userId}/role-assignments'].post);
  assert.ok(document.paths['/school/rbac/users/{userId}/permission-overrides/{permissionId}'].put);
});

test('OpenAPI keeps tenant scope and privileged role fields server owned', () => {
  const roleInput = document.components.schemas.CreateCustomRoleRequest.properties.role;
  assert.equal(roleInput.properties.schoolId, undefined);
  assert.equal(roleInput.properties.slug, undefined);
  assert.equal(roleInput.properties.isSystem, undefined);
  assert.equal(document.components.schemas.AssignUserRoleRequest.properties.schoolId, undefined);
  assert.equal(
    document.components.schemas.SetPermissionOverrideRequest.properties.schoolId,
    undefined,
  );

  const roleProjection = document.components.schemas.RbacRole;
  const permissionProjection = document.components.schemas.RbacPermission;
  assert.equal(roleProjection.properties.schoolId, undefined);
  assert.equal(permissionProjection.properties.schoolId, undefined);
  assert.equal(permissionProjection.properties.createdAt, undefined);
});
