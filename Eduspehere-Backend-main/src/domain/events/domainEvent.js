import { CustomError } from '@/services/core/CustomResponse.js';

export const DOMAIN_EVENT_CHANNEL = 'edusphere_domain_events_v1';
export const DOMAIN_EVENT_RETENTION_DAYS = 7;
export const DOMAIN_EVENT_REPLAY_LIMIT = 500;
export const DOMAIN_EVENT_HEARTBEAT_MS = 15_000;

export const DOMAIN_EVENT_AUDIENCES = Object.freeze({
  USER: 'USER',
  SCHOOL: 'SCHOOL',
  SCHOOL_STAFF: 'SCHOOL_STAFF',
  SCHOOL_LEADERS: 'SCHOOL_LEADERS',
});

const STAFF_KINDS = new Set(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']);
const LEADER_KINDS = new Set(['PRINCIPAL', 'SCHOOL_ADMIN']);

export const assertDomainEventInput = (event) => {
  if (!event?.schoolId || !event?.eventType || !event?.domain || !event?.action) {
    throw new CustomError('Domain event identity and scope are required', 500);
  }
  if (event.audience === DOMAIN_EVENT_AUDIENCES.USER && !event.audienceUserId) {
    throw new CustomError('User domain events require an audience user', 500);
  }
  return event;
};

export const isDomainEventVisibleTo = (event, identity) => {
  if (!event || !identity?.schoolId || event.schoolId !== identity.schoolId) {
    return false;
  }
  if (event.audience === DOMAIN_EVENT_AUDIENCES.SCHOOL) return true;
  if (event.audience === DOMAIN_EVENT_AUDIENCES.USER) {
    return event.audienceUserId === (identity.id ?? identity.userId);
  }
  if (event.audience === DOMAIN_EVENT_AUDIENCES.SCHOOL_STAFF) {
    return STAFF_KINDS.has(identity.kind ?? identity.userType);
  }
  if (event.audience === DOMAIN_EVENT_AUDIENCES.SCHOOL_LEADERS) {
    return LEADER_KINDS.has(identity.kind ?? identity.userType);
  }
  return false;
};

export const toPublicDomainEvent = (event) => ({
  id: event.id,
  sequence: String(event.sequence),
  eventType: event.eventType,
  domain: event.domain,
  action: event.action,
  occurredAt: event.occurredAt,
});

export const parseDomainEventCursor = (value) => {
  const normalized = String(value ?? '').trim();
  if (!/^\d+$/u.test(normalized)) return null;
  try {
    const cursor = BigInt(normalized);
    return cursor >= 0n ? cursor : null;
  } catch {
    return null;
  }
};
