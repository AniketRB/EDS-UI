import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { listAuditQuerySchema } from '@/schema/edusphere/audit.schema.js';
import { sanitizeAuditSnapshot } from '@/services/v1/audit.service.js';

test('audit filters are strict, bounded, and chronologically valid', () => {
  assert.deepEqual(listAuditQuerySchema.parse({}), { page: 1, limit: 20 });
  assert.deepEqual(
    listAuditQuerySchema.parse({
      page: '2',
      limit: '50',
      action: 'UPDATE',
      entityType: 'School',
      from: '2026-07-01T00:00:00.000Z',
      to: '2026-07-31T23:59:59.999Z',
    }),
    {
      page: 2,
      limit: 50,
      action: 'UPDATE',
      entityType: 'School',
      from: '2026-07-01T00:00:00.000Z',
      to: '2026-07-31T23:59:59.999Z',
    },
  );
  assert.throws(() => listAuditQuerySchema.parse({ limit: '101' }));
  assert.throws(() => listAuditQuerySchema.parse({ action: 'PASSWORD_RESET' }));
  assert.throws(() => listAuditQuerySchema.parse({ actorUserId: crypto.randomUUID() }));
  assert.throws(() =>
    listAuditQuerySchema.parse({
      from: '2026-07-31T00:00:00.000Z',
      to: '2026-07-01T00:00:00.000Z',
    }),
  );
});

test('audit snapshots recursively remove credentials and request or client identifiers', () => {
  const safe = sanitizeAuditSnapshot('School', {
    name: 'Safe School',
    nested: {
      passwordHash: 'credential-hash',
      temporaryPassword: 'Temporary-Password1!',
      accessToken: 'access-token',
      sessionId: 'session-id',
      deviceId: 'device-id',
      ipAddress: '127.0.0.1',
      requestBody: { secret: 'request-secret' },
      safeField: 'visible',
    },
  });
  assert.deepEqual(safe, {
    name: 'Safe School',
    nested: { safeField: 'visible' },
  });
  const serialized = JSON.stringify(safe);
  assert.doesNotMatch(
    serialized,
    /credential-hash|Temporary-Password1|access-token|session-id|device-id|127\.0\.0\.1|request-secret/,
  );
});

test('audit snapshots use entity-specific allowlists for secrets and anonymous Drop data', () => {
  assert.deepEqual(
    sanitizeAuditSnapshot('ConfigValue', {
      key: 'smtp.password',
      value: 'secret-config-value',
    }),
    { key: 'smtp.password' },
  );
  assert.deepEqual(
    sanitizeAuditSnapshot('DropSubmission', {
      text: 'anonymous source text',
      internalNotes: 'private note',
      addressedPublicNote: 'public note',
      status: 'ADDRESSED',
      addressedAt: '2026-07-12T00:00:00.000Z',
    }),
    { status: 'ADDRESSED', addressedAt: '2026-07-12T00:00:00.000Z' },
  );
  assert.equal(sanitizeAuditSnapshot('UserCredential', { passwordHash: 'never-visible' }), null);
});
