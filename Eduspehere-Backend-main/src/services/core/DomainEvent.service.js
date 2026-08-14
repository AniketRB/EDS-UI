import { prisma } from '@/config/app.config.js';
import {
  DOMAIN_EVENT_CHANNEL,
  DOMAIN_EVENT_RETENTION_DAYS,
  assertDomainEventInput,
} from '@/domain/events/domainEvent.js';

const expiresAtFor = (occurredAt) =>
  new Date(occurredAt.getTime() + DOMAIN_EVENT_RETENTION_DAYS * 24 * 60 * 60 * 1000);

export class DomainEventService {
  static async append(client, input) {
    const event = assertDomainEventInput(input);
    const occurredAt = event.occurredAt ?? new Date();
    const created = await client.domainEvent.create({
      data: {
        schoolId: event.schoolId,
        audience: event.audience,
        audienceUserId: event.audienceUserId ?? null,
        eventType: event.eventType,
        domain: event.domain,
        action: event.action,
        aggregateType: event.aggregateType ?? null,
        aggregateId: event.aggregateId ?? null,
        payload: event.payload ?? undefined,
        occurredAt,
        expiresAt: event.expiresAt ?? expiresAtFor(occurredAt),
      },
    });
    await client.$executeRaw`
      SELECT pg_notify(
        ${DOMAIN_EVENT_CHANNEL},
        ${JSON.stringify({ sequence: String(created.sequence) })}
      )
    `;
    return created;
  }

  static async removeExpired() {
    return prisma.domainEvent.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
  }
}
