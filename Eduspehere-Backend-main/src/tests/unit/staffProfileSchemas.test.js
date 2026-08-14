import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import YAML from 'yaml';
import { updateOwnStaffProfileSchema } from '@/schema/edusphere/staffProfile.schema.js';

const openapi = YAML.parse(fs.readFileSync('docs/api/edusphere-openapi.yaml', 'utf8'));

test('staff self-profile edits admit only bounded profile and contact fields', () => {
  assert.deepEqual(
    updateOwnStaffProfileSchema.parse({
      phone: '+919999999999',
      title: 'Senior Teacher',
      experience: '8 years',
      education: 'M.Ed.',
      bio: 'Supports project-based learning.',
    }),
    {
      phone: '+919999999999',
      title: 'Senior Teacher',
      experience: '8 years',
      education: 'M.Ed.',
      bio: 'Supports project-based learning.',
    },
  );
  assert.deepEqual(updateOwnStaffProfileSchema.parse({ years: 12, bio: null }), {
    years: 12,
    bio: null,
  });
});

test('staff self-profile edits reject empty, assignment, identity, and unbounded payloads', () => {
  assert.throws(() => updateOwnStaffProfileSchema.parse({}));
  assert.throws(() => updateOwnStaffProfileSchema.parse({ employeeNo: 'EDIT-ME' }));
  assert.throws(() => updateOwnStaffProfileSchema.parse({ fullName: 'Escalated Name' }));
  assert.throws(() => updateOwnStaffProfileSchema.parse({ years: 81 }));
  assert.throws(() => updateOwnStaffProfileSchema.parse({ bio: 'x'.repeat(4001) }));
});

test('OpenAPI keeps own edits separate from managed faculty profiles and excludes work-log fields', () => {
  assert.ok(openapi.paths['/school/staff-profile/me'].get);
  assert.ok(openapi.paths['/school/staff-profile/me'].patch);
  assert.ok(openapi.paths['/school/staff-profile/teachers/{staffUserId}'].get);
  assert.equal(openapi.paths['/school/staff-profile/teachers/{staffUserId}'].patch, undefined);
  assert.equal(openapi.paths['/school/staff-profile/{userId}'], undefined);
  assert.equal(
    openapi.components.schemas.UpdateStaffProfileRequest.properties.employeeNo,
    undefined,
  );
  assert.equal(openapi.components.schemas.UpdateStaffProfileRequest.properties.roles, undefined);
  assert.equal(openapi.components.schemas.StaffProfile.properties.workUpdates, undefined);
  assert.equal(openapi.components.schemas.StaffProfile.properties.sharedWorkLogs, undefined);
});
