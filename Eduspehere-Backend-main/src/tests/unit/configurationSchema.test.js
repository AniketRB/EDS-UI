import test from 'node:test';
import assert from 'node:assert/strict';
import { updateSchoolConfigurationSchema } from '@/schema/edusphere/configuration.schema.js';

test('configuration updates are non-empty, strict, and reject duplicate keys', () => {
  assert.deepEqual(
    updateSchoolConfigurationSchema.parse({
      values: [{ key: 'growth.cycle.lengthDays', value: 20 }],
    }),
    {
      values: [{ key: 'growth.cycle.lengthDays', value: 20 }],
      features: [],
    },
  );
  assert.throws(() => updateSchoolConfigurationSchema.parse({}));
  assert.throws(() =>
    updateSchoolConfigurationSchema.parse({
      values: [
        { key: 'growth.cycle.lengthDays', value: 15 },
        { key: 'growth.cycle.lengthDays', value: 20 },
      ],
    }),
  );
  assert.throws(() =>
    updateSchoolConfigurationSchema.parse({ values: [{ key: 'missing-value' }] }),
  );
});
