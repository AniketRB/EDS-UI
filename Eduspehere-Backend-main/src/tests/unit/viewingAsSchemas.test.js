import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  listViewingAsTargetsQuerySchema,
  startViewingAsSessionSchema,
} from '@/schema/edusphere/viewingAs.schema.js';

test('Viewing As targets are bounded to Student and Teacher identities', () => {
  assert.deepEqual(listViewingAsTargetsQuerySchema.parse({}), { page: 1, limit: 20 });
  assert.equal(listViewingAsTargetsQuerySchema.safeParse({ kind: 'STUDENT' }).success, true);
  assert.equal(listViewingAsTargetsQuerySchema.safeParse({ kind: 'PRINCIPAL' }).success, false);
  assert.equal(listViewingAsTargetsQuerySchema.safeParse({ limit: 101 }).success, false);
});

test('Viewing As start requires a concrete support reason and server-owned read-only policy', () => {
  assert.equal(
    startViewingAsSessionSchema.safeParse({
      session: {
        targetUserId: crypto.randomUUID(),
        reason: 'Reproduce a reported navigation issue in a read-only support preview.',
      },
    }).success,
    true,
  );
  assert.equal(
    startViewingAsSessionSchema.safeParse({
      session: { targetUserId: crypto.randomUUID(), reason: 'support', readOnly: false },
    }).success,
    false,
  );
  assert.equal(
    startViewingAsSessionSchema.safeParse({
      session: {
        targetUserId: crypto.randomUUID(),
        reason: 'A valid reason but tenant control is forbidden.',
        schoolId: crypto.randomUUID(),
      },
    }).success,
    false,
  );
});
