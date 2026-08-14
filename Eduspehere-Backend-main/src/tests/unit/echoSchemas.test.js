import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  createEchoSchema,
  listClassEchoFeedQuerySchema,
  listEchoModerationQuerySchema,
  listSchoolEchoModerationQuerySchema,
  moderateEchoSchema,
} from '@/schema/edusphere/echo.schema.js';

test('Echo submission is named by the server identity and accepts bounded categories', () => {
  assert.equal(
    createEchoSchema.safeParse({
      echo: { text: 'I learned that asking for help can improve the whole team.' },
    }).success,
    true,
  );
  assert.equal(
    createEchoSchema.safeParse({
      echo: {
        text: 'A suggestion for making the library easier to use.',
        category: 'SUGGESTION',
      },
    }).success,
    true,
  );
  assert.equal(
    createEchoSchema.safeParse({
      echo: {
        text: 'A category invented by the client is not accepted.',
        category: 'ANNOUNCEMENT',
      },
    }).success,
    false,
  );
  assert.equal(createEchoSchema.safeParse({ echo: { text: 'too short' } }).success, false);
  assert.equal(
    createEchoSchema.safeParse({
      echo: {
        text: 'The server must derive my identity and class.',
        studentId: crypto.randomUUID(),
      },
    }).success,
    false,
  );
  assert.equal(
    createEchoSchema.safeParse({
      echo: { text: 'Anonymous input is not part of Echo.', anonymous: true },
    }).success,
    false,
  );
});

test('Echo moderation exposes only promote or remarked discard outcomes', () => {
  assert.equal(
    moderateEchoSchema.safeParse({ moderation: { action: 'PROMOTE_TO_WALL' } }).success,
    true,
  );
  assert.equal(
    moderateEchoSchema.safeParse({ moderation: { action: 'ACKNOWLEDGE' } }).success,
    false,
  );
  assert.equal(
    moderateEchoSchema.safeParse({
      moderation: {
        action: 'ARCHIVE',
        reason: 'NOT_SUITABLE',
        remark: 'This needs a private supportive follow-up.',
      },
    }).success,
    true,
  );
  assert.equal(
    moderateEchoSchema.safeParse({
      moderation: { action: 'ARCHIVE', reason: 'Free-form private allegation' },
    }).success,
    false,
  );
  assert.equal(moderateEchoSchema.safeParse({ moderation: { action: 'APPROVE' } }).success, false);
  assert.equal(moderateEchoSchema.safeParse({ moderation: { action: 'REJECT' } }).success, false);
  assert.equal(
    moderateEchoSchema.safeParse({
      moderation: { action: 'ARCHIVE', reason: 'OTHER', remark: '  ' },
    }).success,
    false,
  );
});

test('Echo moderation queue is bounded and cannot search reflection text', () => {
  assert.deepEqual(listEchoModerationQuerySchema.parse({}), {
    page: 1,
    limit: 20,
    state: 'PENDING',
    overdueOnly: false,
  });
  assert.equal(listEchoModerationQuerySchema.safeParse({ search: 'private text' }).success, false);
  assert.equal(listEchoModerationQuerySchema.safeParse({ limit: 101 }).success, false);
});

test('class-wall and principal queues accept only bounded relationship filters', () => {
  const classSectionId = crypto.randomUUID();
  assert.deepEqual(listClassEchoFeedQuerySchema.parse({ classSectionId }), {
    page: 1,
    limit: 20,
    classSectionId,
  });
  assert.deepEqual(listSchoolEchoModerationQuerySchema.parse({}), {
    page: 1,
    limit: 20,
  });
  assert.equal(
    listSchoolEchoModerationQuerySchema.safeParse({ schoolId: crypto.randomUUID() }).success,
    false,
  );
});
