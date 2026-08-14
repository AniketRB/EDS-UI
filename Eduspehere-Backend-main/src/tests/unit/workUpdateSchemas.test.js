import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  createWorkUpdateSchema,
  listWorkUpdatesQuerySchema,
  updateWorkUpdateSchema,
} from '@/schema/edusphere/workUpdate.schema.js';

test('work update commands are strict and private by default', () => {
  assert.deepEqual(
    createWorkUpdateSchema.parse({ workUpdate: { text: 'Prepared the weekly lesson plan.' } }),
    {
      workUpdate: {
        text: 'Prepared the weekly lesson plan.',
        sharedWithAdmin: false,
        completed: true,
      },
    },
  );
  assert.equal(
    createWorkUpdateSchema.safeParse({
      workUpdate: { text: 'Valid text', teacherUserId: crypto.randomUUID() },
    }).success,
    false,
  );
  assert.equal(updateWorkUpdateSchema.safeParse({ workUpdate: {} }).success, false);
});

test('work update filters are bounded, ordered, and have no keyword search', () => {
  assert.deepEqual(listWorkUpdatesQuerySchema.parse({}), { page: 1, limit: 20 });
  assert.equal(
    listWorkUpdatesQuerySchema.safeParse({
      from: '2026-07-12T10:00:00.000Z',
      to: '2026-07-11T10:00:00.000Z',
    }).success,
    false,
  );
  assert.equal(listWorkUpdatesQuerySchema.safeParse({ search: 'private phrase' }).success, false);
  assert.equal(listWorkUpdatesQuerySchema.safeParse({ limit: 101 }).success, false);
});
