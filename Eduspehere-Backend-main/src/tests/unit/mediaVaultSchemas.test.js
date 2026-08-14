import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { listMediaVaultQuerySchema } from '@/schema/edusphere/mediaVault.schema.js';

test('Media Vault queries are bounded, user-owned, and strict', () => {
  assert.deepEqual(listMediaVaultQuerySchema.parse({}), { page: 1, limit: 20 });
  assert.equal(listMediaVaultQuerySchema.parse({ kind: 'DOCUMENT' }).kind, 'DOCUMENT');
  assert.equal(listMediaVaultQuerySchema.safeParse({ kind: 'VIDEO' }).success, false);
  assert.equal(listMediaVaultQuerySchema.safeParse({ page: 1, limit: 101 }).success, false);
  assert.equal(
    listMediaVaultQuerySchema.safeParse({
      page: 1,
      limit: 20,
      userId: crypto.randomUUID(),
    }).success,
    false,
  );
});
