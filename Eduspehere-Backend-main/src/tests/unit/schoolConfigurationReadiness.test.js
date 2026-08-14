import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSchoolConfigurationReadiness } from '@/domain/configuration/schoolConfigurationReadiness.js';

test('academic features remain unavailable without current composite master data', () => {
  const readiness = buildSchoolConfigurationReadiness();
  for (const key of [
    'growth.enabled',
    'spark.enabled',
    'spark.perClass',
    'echo.enabled',
    'quiz.enabled',
    'classWall.enabled',
  ]) {
    assert.equal(readiness.features[key].ready, false, key);
  }
  assert.equal(readiness.features['schoolWall.enabled'].ready, true);
  assert.equal(readiness.features['houseCup.enabled'].ready, false);
  assert.equal(readiness.features['drop.enabled'].ready, false);
  assert.deepEqual(readiness.gradeOptions, []);
});

test('feature readiness and Echo grade choices derive from current class curricula', () => {
  const readiness = buildSchoolConfigurationReadiness({
    minimumEchoGrade: 9,
    classSections: [
      {
        id: 'eight-a',
        gradeLevel: { name: 'Grade 8', gradeNumber: 8 },
        classSubjectCount: 0,
      },
      {
        id: 'eight-b',
        gradeLevel: { name: 'Grade 8', gradeNumber: 8 },
        classSubjectCount: 1,
      },
      {
        id: 'ten-a',
        gradeLevel: { name: 'Grade 10', gradeNumber: 10 },
        classSubjectCount: 2,
      },
    ],
    activeHouseCount: 4,
    activeDropCategoryCount: 1,
  });

  assert.deepEqual(readiness.gradeOptions, [
    { value: 8, label: 'Grade 8 · 2 classes', classSectionCount: 2 },
    { value: 10, label: 'Grade 10 · 1 class', classSectionCount: 1 },
  ]);
  assert.equal(readiness.summary.eligibleEchoClassCount, 1);
  assert.equal(readiness.features['growth.enabled'].ready, true);
  assert.equal(readiness.features['spark.enabled'].ready, true);
  assert.equal(readiness.features['echo.enabled'].ready, true);
  assert.equal(readiness.features['quiz.enabled'].ready, true);
  assert.equal(readiness.features['houseCup.enabled'].ready, true);
  assert.equal(readiness.features['drop.enabled'].ready, true);
});

test('Echo readiness follows the selected minimum grade', () => {
  const readiness = buildSchoolConfigurationReadiness({
    minimumEchoGrade: 11,
    classSections: [
      {
        id: 'ten-a',
        gradeLevel: { name: 'Grade 10', gradeNumber: 10 },
        classSubjectCount: 1,
      },
    ],
  });
  assert.equal(readiness.features['echo.enabled'].ready, false);
  assert.match(readiness.features['echo.enabled'].missing[0], /Grade 11/);
});
