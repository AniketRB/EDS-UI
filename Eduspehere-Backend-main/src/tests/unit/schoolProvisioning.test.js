import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSchoolSetupProgress,
  createSchoolIdentifiers,
  hashProvisioningRequest,
  normalizeSchoolName,
} from '@/domain/tenant/schoolProvisioning.js';

test('normalizes school names and creates server-owned identifiers', () => {
  assert.equal(normalizeSchoolName('  Sunrise   Public School  '), 'Sunrise Public School');
  assert.deepEqual(createSchoolIdentifiers('Sunrise Public School', 'Ab12Cd'), {
    slug: 'sunrise-public-school-ab12cd',
    code: 'SCH-AB12CD00',
  });
});

test('provisioning request hash is stable across harmless whitespace changes', () => {
  assert.equal(
    hashProvisioningRequest({ name: 'Sunrise  Public School' }),
    hashProvisioningRequest({ name: '  Sunrise Public School  ' }),
  );
});

test('setup progress is derived and does not block a minimal tenant', () => {
  const progress = buildSchoolSetupProgress({
    school: { name: 'Sunrise', board: null },
    counts: {
      academicYears: 0,
      gradeLevels: 0,
      sections: 0,
      classSections: 0,
      subjects: 0,
      roles: 4,
      permissions: 10,
      featureFlags: 10,
      configs: 20,
      growthCycles: 0,
    },
    userKinds: [],
  });

  assert.equal(progress.totalSteps, 8);
  assert.equal(progress.steps.find((item) => item.key === 'overview').status, 'COMPLETE');
  assert.equal(progress.steps.find((item) => item.key === 'users').status, 'NOT_STARTED');
  assert.equal(progress.steps.find((item) => item.key === 'academics').status, 'NOT_STARTED');
  assert.ok(progress.percent > 0);
  assert.ok(progress.percent < 100);
});
