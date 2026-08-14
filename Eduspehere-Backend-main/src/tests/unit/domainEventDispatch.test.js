import test from 'node:test';
import assert from 'node:assert/strict';
import { DomainEventService } from '@/services/core/DomainEvent.service.js';

test('domain event notification executes void SQL without asking Prisma to deserialize it', async () => {
  const calls = [];
  const client = {
    domainEvent: {
      create: async ({ data }) => ({ ...data, sequence: 42n }),
    },
    $executeRaw: async (strings, ...values) => {
      calls.push({ sql: strings.join('?'), values });
      return 1;
    },
    $queryRaw: async () => {
      throw new Error('$queryRaw must not be used for PostgreSQL void functions');
    },
  };

  const created = await DomainEventService.append(client, {
    schoolId: '00000000-0000-4000-8000-000000000001',
    audience: 'SCHOOL',
    eventType: 'echo.updated',
    domain: 'echo',
    action: 'UPDATED',
  });

  assert.equal(created.sequence, 42n);
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /pg_notify/);
  assert.deepEqual(calls[0].values, ['edusphere_domain_events_v1', '{"sequence":"42"}']);
});
