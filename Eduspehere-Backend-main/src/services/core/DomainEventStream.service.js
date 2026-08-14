import { Client } from 'pg';
import { prisma } from '@/config/app.config.js';
import {
  DOMAIN_EVENT_CHANNEL,
  DOMAIN_EVENT_HEARTBEAT_MS,
  DOMAIN_EVENT_REPLAY_LIMIT,
  isDomainEventVisibleTo,
  parseDomainEventCursor,
  toPublicDomainEvent,
} from '@/domain/events/domainEvent.js';
import { customLogger } from '@/middlewares/logging.middleware.js';
import { DomainEventService } from '@/services/core/DomainEvent.service.js';

const FALLBACK_POLL_MS = 5_000;
const LISTENER_RETRY_MS = 10_000;

const eventSelect = {
  sequence: true,
  id: true,
  schoolId: true,
  audience: true,
  audienceUserId: true,
  eventType: true,
  domain: true,
  action: true,
  occurredAt: true,
};

const writeSse = (response, { id, event, data }) => {
  if (response.destroyed || response.writableEnded) return false;
  if (id !== undefined) response.write(`id: ${id}\n`);
  if (event) response.write(`event: ${event}\n`);
  response.write(`data: ${JSON.stringify(data)}\n\n`);
  response.flush?.();
  return true;
};

class DomainEventStreamBroker {
  constructor() {
    this.connections = new Set();
    this.lastSeen = 0n;
    this.started = false;
    this.listener = null;
    this.listenerRetry = null;
    this.pollTimer = null;
    this.cleanupTimer = null;
  }

  async start() {
    if (this.started) return;
    this.started = true;
    const latest = await prisma.domainEvent.aggregate({ _max: { sequence: true } });
    this.lastSeen = latest._max.sequence ?? 0n;
    await this.connectListener();
    this.pollTimer = setInterval(() => {
      void this.pollMissedEvents().catch((error) =>
        customLogger.error('Realtime fallback polling failed', {
          message: error.message,
        }),
      );
    }, FALLBACK_POLL_MS);
    this.pollTimer.unref?.();
    this.cleanupTimer = setInterval(
      () => {
        void DomainEventService.removeExpired().catch((error) =>
          customLogger.error('Realtime event cleanup failed', {
            message: error.message,
          }),
        );
      },
      60 * 60 * 1000,
    );
    this.cleanupTimer.unref?.();
  }

  async connectListener() {
    if (this.listener) return;
    const listener = new Client({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 5_000,
    });
    listener.on('notification', ({ channel, payload }) => {
      if (channel !== DOMAIN_EVENT_CHANNEL) return;
      const sequence = parseDomainEventCursor(
        (() => {
          try {
            return JSON.parse(payload ?? '{}').sequence;
          } catch {
            return null;
          }
        })(),
      );
      if (sequence !== null) {
        void this.deliverSequence(sequence).catch((error) =>
          customLogger.error('Realtime event delivery failed', {
            message: error.message,
          }),
        );
      }
    });
    listener.on('error', (error) => {
      customLogger.error('Realtime database listener disconnected', {
        message: error.message,
      });
      this.listener = null;
      this.scheduleListenerReconnect();
    });
    try {
      await listener.connect();
      await listener.query(`LISTEN ${DOMAIN_EVENT_CHANNEL}`);
      this.listener = listener;
    } catch (error) {
      await listener.end().catch(() => undefined);
      customLogger.error('Realtime database listener is unavailable; polling remains active', {
        message: error.message,
      });
      this.scheduleListenerReconnect();
    }
  }

  scheduleListenerReconnect() {
    if (this.listenerRetry) return;
    this.listenerRetry = setTimeout(() => {
      this.listenerRetry = null;
      void this.connectListener();
    }, LISTENER_RETRY_MS);
    this.listenerRetry.unref?.();
  }

  async deliverSequence(sequence) {
    const event = await prisma.domainEvent.findUnique({
      where: { sequence },
      select: eventSelect,
    });
    if (!event) return;
    this.lastSeen = event.sequence > this.lastSeen ? event.sequence : this.lastSeen;
    this.broadcast(event);
  }

  async pollMissedEvents() {
    if (this.connections.size === 0) return;
    const events = await prisma.domainEvent.findMany({
      where: {
        sequence: { gt: this.lastSeen },
        expiresAt: { gt: new Date() },
      },
      orderBy: { sequence: 'asc' },
      take: DOMAIN_EVENT_REPLAY_LIMIT,
      select: eventSelect,
    });
    events.forEach((event) => {
      this.lastSeen = event.sequence;
      this.broadcast(event);
    });
  }

  broadcast(event) {
    for (const connection of this.connections) {
      if (
        event.sequence <= connection.cursor ||
        !isDomainEventVisibleTo(event, connection.identity)
      ) {
        continue;
      }
      if (
        writeSse(connection.response, {
          id: String(event.sequence),
          event: 'domain-event',
          data: toPublicDomainEvent(event),
        })
      ) {
        connection.cursor = event.sequence;
      }
    }
  }

  async replay(connection, requestedCursor) {
    const events = await prisma.domainEvent.findMany({
      where: {
        schoolId: connection.identity.schoolId,
        sequence: { gt: requestedCursor },
        expiresAt: { gt: new Date() },
      },
      orderBy: { sequence: 'asc' },
      take: DOMAIN_EVENT_REPLAY_LIMIT + 1,
      select: eventSelect,
    });
    if (events.length > DOMAIN_EVENT_REPLAY_LIMIT) {
      const latest = events.at(-1).sequence;
      connection.cursor = latest;
      writeSse(connection.response, {
        id: String(latest),
        event: 'resync',
        data: { reason: 'replay-window-exceeded', domains: ['all'] },
      });
      return;
    }
    events.forEach((event) => {
      if (isDomainEventVisibleTo(event, connection.identity)) {
        writeSse(connection.response, {
          id: String(event.sequence),
          event: 'domain-event',
          data: toPublicDomainEvent(event),
        });
      }
      connection.cursor = event.sequence;
    });
    const latestReplayed = events.at(-1)?.sequence;
    if (latestReplayed) {
      writeSse(connection.response, {
        id: String(latestReplayed),
        event: 'cursor',
        data: {},
      });
    }
  }

  async subscribe({ identity, response, lastEventId }) {
    await this.start();
    const requestedCursor = parseDomainEventCursor(lastEventId);
    const latest = await prisma.domainEvent.aggregate({
      where: { schoolId: identity.schoolId },
      _max: { sequence: true },
    });
    const initialCursor = requestedCursor ?? latest._max.sequence ?? 0n;
    const connection = {
      identity,
      response,
      cursor: initialCursor,
      heartbeat: null,
    };
    this.connections.add(connection);

    writeSse(response, {
      event: 'ready',
      data: { cursor: String(initialCursor), retryAfterMs: 5_000 },
    });
    await this.replay(connection, initialCursor);

    connection.heartbeat = setInterval(() => {
      if (response.destroyed || response.writableEnded) return;
      response.write(`: heartbeat ${Date.now()}\n\n`);
      response.flush?.();
    }, DOMAIN_EVENT_HEARTBEAT_MS);
    connection.heartbeat.unref?.();

    return () => {
      clearInterval(connection.heartbeat);
      this.connections.delete(connection);
    };
  }
}

export const domainEventStreamBroker = new DomainEventStreamBroker();
