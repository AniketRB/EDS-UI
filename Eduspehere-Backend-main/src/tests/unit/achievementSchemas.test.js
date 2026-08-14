import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  createAchievementSchema,
  listAchievementVerificationQuerySchema,
  reviewAchievementSchema,
} from '@/schema/edusphere/achievement.schema.js';

test('achievement submission accepts only Media Vault-backed evidence', () => {
  const evidenceAssetId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  assert.equal(
    createAchievementSchema.safeParse({
      achievement: {
        title: 'Regional robotics finalist',
        categoryId,
        description: 'Built and presented an autonomous sorting robot.',
        evidenceAssetId,
      },
    }).success,
    true,
  );
  assert.equal(
    createAchievementSchema.safeParse({
      achievement: {
        title: 'Regional robotics finalist',
        categoryId,
        evidenceUrl: 'https://external.example/robotics.pdf',
      },
    }).success,
    false,
  );
  assert.equal(
    createAchievementSchema.safeParse({
      achievement: {
        title: 'Regional robotics finalist',
        categoryId,
        evidenceAssetId,
        verified: true,
      },
    }).success,
    false,
  );
});

test('teacher submissions may select one student but cannot name a school or verifier', () => {
  const studentUserId = crypto.randomUUID();
  const evidenceAssetId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  assert.equal(
    createAchievementSchema.safeParse({
      achievement: {
        studentUserId,
        title: 'District debate finalist',
        categoryId,
        evidenceAssetId,
      },
    }).success,
    true,
  );
  assert.equal(
    createAchievementSchema.safeParse({
      achievement: {
        studentUserId,
        title: 'District debate finalist',
        categoryId,
        evidenceAssetId,
        schoolId: crypto.randomUUID(),
      },
    }).success,
    false,
  );
});

test('achievement review and queue contracts are bounded enumerations', () => {
  assert.equal(reviewAchievementSchema.safeParse({ review: { action: 'APPROVE' } }).success, true);
  assert.equal(
    reviewAchievementSchema.safeParse({
      review: { action: 'DECLINE', reason: 'INSUFFICIENT_EVIDENCE' },
    }).success,
    true,
  );
  assert.equal(
    reviewAchievementSchema.safeParse({
      review: { action: 'DECLINE', reason: 'free-form private allegation' },
    }).success,
    false,
  );
  assert.deepEqual(listAchievementVerificationQuerySchema.parse({}), {
    page: 1,
    limit: 20,
    status: 'SUBMITTED',
  });
  assert.equal(listAchievementVerificationQuerySchema.safeParse({ limit: 101 }).success, false);
  assert.equal(
    listAchievementVerificationQuerySchema.safeParse({ search: 'private title' }).success,
    false,
  );
});
