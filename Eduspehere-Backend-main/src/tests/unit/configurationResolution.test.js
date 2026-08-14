import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveConfigurationRows } from '@/domain/configuration/resolveConfiguration.js';

const definitions = [
  {
    key: 'example.key',
    scope: 'SCHOOL',
    valueType: 'NUMBER',
    defaultValue: 10,
    description: 'Example',
  },
];

test('configuration resolution is school override then platform then code default', () => {
  assert.deepEqual(resolveConfigurationRows({ definitions })[0], {
    id: null,
    schoolId: null,
    scope: 'SCHOOL',
    key: 'example.key',
    value: 10,
    valueType: 'NUMBER',
    description: 'Example',
    isSecret: false,
    resolvedFrom: 'DEFAULT',
  });
  assert.equal(
    resolveConfigurationRows({
      definitions,
      platformRows: [{ key: 'example.key', value: 20, valueType: 'NUMBER', scope: 'PLATFORM' }],
    })[0].resolvedFrom,
    'PLATFORM',
  );
  const school = resolveConfigurationRows({
    definitions,
    platformRows: [{ key: 'example.key', value: 20, valueType: 'NUMBER', scope: 'PLATFORM' }],
    schoolRows: [
      {
        key: 'example.key',
        schoolId: 'school-a',
        value: 30,
        valueType: 'NUMBER',
        scope: 'SCHOOL',
      },
    ],
  })[0];
  assert.equal(school.value, 30);
  assert.equal(school.resolvedFrom, 'SCHOOL');
});
