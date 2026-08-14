import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertDomainEventInput,
  isDomainEventVisibleTo,
  parseDomainEventCursor,
  toPublicDomainEvent,
} from '@/domain/events/domainEvent.js';

const schoolId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const baseEvent = {
  sequence: 42n,
  id: '33333333-3333-4333-8333-333333333333',
  schoolId,
  audience: 'SCHOOL_STAFF',
  audienceUserId: null,
  eventType: 'communications.changed.v1',
  domain: 'communications',
  action: 'UPDATE',
  occurredAt: new Date('2026-07-31T12:00:00.000Z'),
};

test('domain event visibility is tenant, audience, and user scoped', () => {
  assert.equal(isDomainEventVisibleTo(baseEvent, { id: userId, schoolId, kind: 'TEACHER' }), true);
  assert.equal(isDomainEventVisibleTo(baseEvent, { id: userId, schoolId, kind: 'STUDENT' }), false);
  assert.equal(
    isDomainEventVisibleTo(baseEvent, {
      id: userId,
      schoolId: '44444444-4444-4444-8444-444444444444',
      kind: 'PRINCIPAL',
    }),
    false,
  );
  assert.equal(
    isDomainEventVisibleTo(
      { ...baseEvent, audience: 'USER', audienceUserId: userId },
      { id: userId, schoolId, kind: 'STUDENT' },
    ),
    true,
  );
  assert.equal(
    isDomainEventVisibleTo(
      { ...baseEvent, audience: 'USER', audienceUserId: userId },
      {
        id: '55555555-5555-4555-8555-555555555555',
        schoolId,
        kind: 'STUDENT',
      },
    ),
    false,
  );
});

test('domain event cursors and public projections are safe and deterministic', () => {
  assert.equal(parseDomainEventCursor('42'), 42n);
  assert.equal(parseDomainEventCursor('-1'), null);
  assert.equal(parseDomainEventCursor('not-a-cursor'), null);
  assert.deepEqual(toPublicDomainEvent(baseEvent), {
    id: baseEvent.id,
    sequence: '42',
    eventType: baseEvent.eventType,
    domain: 'communications',
    action: 'UPDATE',
    occurredAt: baseEvent.occurredAt,
  });
  assert.equal(toPublicDomainEvent(baseEvent).schoolId, undefined);
  assert.equal(toPublicDomainEvent(baseEvent).audienceUserId, undefined);
});

test('explicit domain events require a complete server-owned identity and audience', () => {
  assert.doesNotThrow(() =>
    assertDomainEventInput({
      schoolId,
      audience: 'SCHOOL_STAFF',
      eventType: 'academics.changed.v1',
      domain: 'academics',
      action: 'UPDATE',
    }),
  );
  assert.throws(
    () =>
      assertDomainEventInput({
        schoolId,
        audience: 'USER',
        eventType: 'communications.notification.created.v1',
        domain: 'communications',
        action: 'CREATE',
      }),
    /audience user/,
  );
});
