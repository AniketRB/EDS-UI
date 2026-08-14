import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEATURE_DEFINITIONS,
  assertGrowthWeightsSumToOne,
  getConfigDefinition,
  getDefaultConfigRows,
  validateConfigValue,
} from '@/config/edusphere/config.registry.js';

test('registry exposes typed metadata and valid defaults', () => {
  const definition = getConfigDefinition('growth.cycle.lengthDays');
  assert.equal(definition.valueType, 'NUMBER');
  assert.equal(definition.scope, 'SCHOOL');
  assert.equal(definition.defaultValue, 15);
  assert.equal(definition.audited, true);
  assert.equal(assertGrowthWeightsSumToOne(getDefaultConfigRows()), true);
  const growthFeature = FEATURE_DEFINITIONS.find((feature) => feature.key === 'growth.enabled');
  assert.equal(growthFeature.enabled, true);
  assert.equal(growthFeature.launchReady, true);
  for (const key of ['spark.enabled', 'spark.perClass']) {
    const sparkFeature = FEATURE_DEFINITIONS.find((feature) => feature.key === key);
    assert.equal(sparkFeature.enabled, true);
    assert.equal(sparkFeature.launchReady, true);
  }
  const schoolWallFeature = FEATURE_DEFINITIONS.find(
    (feature) => feature.key === 'schoolWall.enabled',
  );
  assert.equal(schoolWallFeature.enabled, true);
  assert.equal(schoolWallFeature.launchReady, true);
  assert.equal(FEATURE_DEFINITIONS.length, 10);
  assert.equal(
    FEATURE_DEFINITIONS.some((feature) => feature.key === 'parentLinks.enabled'),
    false,
  );
  assert.equal(
    FEATURE_DEFINITIONS.every((feature) => feature.enabled && feature.launchReady),
    true,
  );
  const privateSparkBadge = getConfigDefinition('spark.privateBadge.streakDays');
  assert.equal(privateSparkBadge.defaultValue, 5);
  assert.equal(privateSparkBadge.editable, false);
  const echoMinimumGrade = getConfigDefinition('echo.participation.minimumGrade');
  assert.equal(echoMinimumGrade.defaultValue, 9);
  assert.equal(echoMinimumGrade.editable, true);
  assert.equal(echoMinimumGrade.optionSource, 'CURRENT_CLASS_GRADES');
  assert.equal(getConfigDefinition('echo.participation.maxSubmissionsPerDay').defaultValue, 5);
  assert.equal(getConfigDefinition('echo.points.submission').defaultValue, 1);
  assert.equal(getConfigDefinition('echo.points.acknowledgement'), null);
  assert.equal(getConfigDefinition('echo.points.classWallPromotion').defaultValue, 10);
  assert.equal(getConfigDefinition('echo.points.schoolWallPromotion').defaultValue, 10);
});

test('registry rejects unsupported keys and invalid values', () => {
  assert.throws(
    () => validateConfigValue('arbitrary.json.key', {}),
    /Unsupported configuration key/,
  );
  assert.throws(
    () => validateConfigValue('growth.cycle.lengthDays', 0),
    /Invalid value for configuration key/,
  );
  assert.equal(validateConfigValue('growth.cycle.lengthDays', 15).key, 'growth.cycle.lengthDays');
  assert.throws(
    () => validateConfigValue('spark.privateBadge.streakDays', 7),
    /Invalid value for configuration key/,
  );
  assert.equal(
    validateConfigValue('echo.participation.minimumGrade', 8).key,
    'echo.participation.minimumGrade',
  );
  assert.throws(
    () => validateConfigValue('echo.participation.minimumGrade', 13),
    /Invalid value for configuration key/,
  );
  assert.equal(
    validateConfigValue('echo.participation.maxSubmissionsPerDay', 5).key,
    'echo.participation.maxSubmissionsPerDay',
  );
  for (const invalidLimit of [0, 11]) {
    assert.throws(
      () => validateConfigValue('echo.participation.maxSubmissionsPerDay', invalidLimit),
      /Invalid value for configuration key/,
    );
  }
  for (const key of [
    'echo.points.submission',
    'echo.points.classWallPromotion',
    'echo.points.schoolWallPromotion',
  ]) {
    assert.equal(validateConfigValue(key, 0).key, key);
    assert.equal(validateConfigValue(key, 100).key, key);
    assert.throws(() => validateConfigValue(key, 101), /Invalid value for configuration key/);
  }
});

test('growth weights cannot silently drift away from one', () => {
  const rows = getDefaultConfigRows().map((row) =>
    row.key === 'growth.weights.academic' ? { ...row, value: 0.5 } : row,
  );
  assert.throws(() => assertGrowthWeightsSumToOne(rows), /must sum to 1/);
});
