import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  DEMO_CLASS_BLUEPRINTS,
  DEMO_DATASET_SIGNATURE,
  DEMO_DATASET_SUMMARY,
  DEMO_DATASET_VERSION,
  DEMO_RESET_CONFIRMATION,
  buildDemoSchoolProfile,
  buildDemoTimeline,
  getDemoStudentName,
  hasDemoResetSafetyMarkers,
  hashDemoSchoolOperation,
} from '@/domain/demo/demoSchoolDataset.js';
import {
  createDemoSchoolSchema,
  demoSchoolParamsSchema,
  resetDemoSchoolSchema,
} from '@/schema/edusphere/demoSchool.schema.js';

test('F5 demo blueprint is exact, deterministic, and spans two representative weeks', () => {
  assert.equal(DEMO_CLASS_BLUEPRINTS.length, 4);
  assert.equal(new Set(DEMO_CLASS_BLUEPRINTS.map(({ teacherName }) => teacherName)).size, 4);
  assert.equal(
    new Set(Array.from({ length: 80 }, (_, index) => getDemoStudentName(index))).size,
    80,
  );
  assert.deepEqual(
    {
      principalAccounts: DEMO_DATASET_SUMMARY.principalAccounts,
      teachers: DEMO_DATASET_SUMMARY.teachers,
      currentClasses: DEMO_DATASET_SUMMARY.currentClasses,
      students: DEMO_DATASET_SUMMARY.students,
      quizzes: DEMO_DATASET_SUMMARY.quizzes,
      teacherNotices: DEMO_DATASET_SUMMARY.teacherNotices,
      weeks: DEMO_DATASET_SUMMARY.weeks,
    },
    {
      principalAccounts: 1,
      teachers: 4,
      currentClasses: 4,
      students: 80,
      quizzes: 8,
      teacherNotices: 8,
      weeks: 2,
    },
  );
  const timeline = buildDemoTimeline(new Date('2026-07-12T12:00:00.000Z'));
  assert.equal(
    (timeline.growthEndsOn.getTime() - timeline.growthStartsOn.getTime()) / (24 * 60 * 60 * 1000),
    14,
  );
  assert.equal(
    (timeline.currentWeek.createdAt.getTime() - timeline.previousWeek.createdAt.getTime()) /
      (24 * 60 * 60 * 1000),
    7,
  );
});

test('demo reset requires all independent safety markers', () => {
  const school = {
    isDemo: true,
    demoDatasetVersion: DEMO_DATASET_VERSION,
    profile: buildDemoSchoolProfile(),
  };
  assert.equal(hasDemoResetSafetyMarkers(school), true);
  assert.equal(hasDemoResetSafetyMarkers({ ...school, isDemo: false }), false);
  assert.equal(hasDemoResetSafetyMarkers({ ...school, demoDatasetVersion: null }), false);
  assert.equal(hasDemoResetSafetyMarkers({ ...school, profile: null }), false);
  assert.equal(
    hasDemoResetSafetyMarkers({
      ...school,
      profile: {
        demoDataset: {
          managed: true,
          signature: `${DEMO_DATASET_SIGNATURE}-wrong`,
          version: DEMO_DATASET_VERSION,
        },
      },
    }),
    false,
  );
});

test('demo operation hashes bind action, tenant, and dataset version', () => {
  const schoolId = crypto.randomUUID();
  const createHash = hashDemoSchoolOperation({ action: 'CREATE' });
  assert.equal(createHash, hashDemoSchoolOperation({ action: 'CREATE' }));
  assert.notEqual(createHash, hashDemoSchoolOperation({ action: 'RESET', schoolId }));
  assert.notEqual(
    hashDemoSchoolOperation({ action: 'RESET', schoolId }),
    hashDemoSchoolOperation({ action: 'RESET', schoolId: crypto.randomUUID() }),
  );
});

test('demo HTTP schemas accept no scope controls and require explicit reset confirmation', () => {
  const schoolId = crypto.randomUUID();
  assert.deepEqual(createDemoSchoolSchema.parse({}), {});
  assert.equal(createDemoSchoolSchema.safeParse({ schoolName: 'Unsafe override' }).success, false);
  assert.deepEqual(demoSchoolParamsSchema.parse({ schoolId }), { schoolId });
  assert.deepEqual(resetDemoSchoolSchema.parse({ confirmation: DEMO_RESET_CONFIRMATION }), {
    confirmation: DEMO_RESET_CONFIRMATION,
  });
  for (const input of [
    {},
    { confirmation: 'RESET' },
    { confirmation: DEMO_RESET_CONFIRMATION, schoolId },
  ]) {
    assert.equal(resetDemoSchoolSchema.safeParse(input).success, false);
  }
});
