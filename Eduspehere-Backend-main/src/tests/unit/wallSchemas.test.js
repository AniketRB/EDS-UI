import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  createPublicationConsentSchema,
  createWallPostSchema,
  publicWallQuerySchema,
  reviewWallPostSchema,
} from '@/schema/edusphere/wall.schema.js';

test('Wall submission is scope-aware, Media-Vault-backed, and tenant neutral', () => {
  const sourceId = crypto.randomUUID();
  const assetId = crypto.randomUUID();
  assert.equal(
    createWallPostSchema.safeParse({
      post: {
        scope: 'SCHOOL',
        contentType: 'SPARK_PICK',
        title: 'Thoughtful voices from this week',
        sourceId,
        media: [{ assetId, alt: 'Students sharing ideas' }],
      },
    }).success,
    true,
  );
  assert.equal(
    createWallPostSchema.safeParse({
      post: {
        scope: 'CLASS',
        classSectionId: crypto.randomUUID(),
        contentType: 'PHOTO_GALLERY',
        media: [{ url: 'https://external.example/science.jpg', alt: 'Science fair display' }],
      },
    }).success,
    false,
  );
  assert.equal(
    createWallPostSchema.safeParse({
      post: {
        scope: 'SCHOOL',
        contentType: 'ADMIN_POST',
        title: 'A school update',
        schoolId: crypto.randomUUID(),
        status: 'PUBLISHED',
      },
    }).success,
    false,
  );
  assert.equal(
    createWallPostSchema.safeParse({
      post: {
        scope: 'CLASS',
        contentType: 'TEACHER_POST',
        body: 'A thought for our class.',
      },
    }).success,
    false,
  );
});

test('School Wall review requires bounded actions and notes for negative outcomes', () => {
  assert.equal(reviewWallPostSchema.safeParse({ review: { action: 'APPROVE' } }).success, true);
  assert.equal(
    reviewWallPostSchema.safeParse({ review: { action: 'REQUEST_CHANGES' } }).success,
    false,
  );
  assert.equal(
    reviewWallPostSchema.safeParse({
      review: { action: 'DECLINE', note: 'The submitted image does not include consent.' },
    }).success,
    true,
  );
  assert.equal(
    reviewWallPostSchema.safeParse({ review: { action: 'DELETE', note: 'Not allowed' } }).success,
    false,
  );
});

test('publication consent is explicit, evidence-safe, and server-scoped', () => {
  const studentUserId = crypto.randomUUID();
  const evidenceAssetId = crypto.randomUUID();
  assert.equal(
    createPublicationConsentSchema.safeParse({
      consent: {
        studentUserId,
        guardianName: 'Asha Sharma',
        evidenceAssetId,
        grantedAt: '2026-07-12T08:00:00.000Z',
        expiresAt: '2027-07-12T08:00:00.000Z',
      },
    }).success,
    true,
  );
  assert.equal(
    createPublicationConsentSchema.safeParse({
      consent: {
        studentUserId,
        guardianName: 'Asha Sharma',
        evidenceUrl: 'https://external.example/consent.pdf',
        grantedAt: '2026-07-12T08:00:00.000Z',
        schoolId: crypto.randomUUID(),
      },
    }).success,
    false,
  );
});

test('public Wall filters are bounded and expose no workflow-state query', () => {
  assert.deepEqual(publicWallQuerySchema.parse({}), { page: 1, limit: 20 });
  assert.equal(
    publicWallQuerySchema.safeParse({ contentType: 'ECHO_HIGHLIGHT', limit: 100 }).success,
    true,
  );
  assert.equal(publicWallQuerySchema.safeParse({ status: 'PENDING_REVIEW' }).success, false);
  assert.equal(publicWallQuerySchema.safeParse({ limit: 101 }).success, false);
});
