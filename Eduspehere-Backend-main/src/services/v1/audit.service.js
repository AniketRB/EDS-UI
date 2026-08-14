import { prisma } from '@/config/app.config.js';
import { buildEffectivePermissions } from '@/domain/identity/effectivePermissions.js';
import { SCHOOL_ACCESS_MODES, authorizeSchoolAccess } from '@/domain/tenant/schoolAccess.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const MAX_DETAIL_DEPTH = 5;
const MAX_ARRAY_ITEMS = 50;

const normalizeKey = (key) =>
  String(key)
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();

const isSensitiveAuditKey = (key) => {
  const normalized = normalizeKey(key);
  if (
    [
      'body',
      'payload',
      'request',
      'requestbody',
      'rawbody',
      'authorization',
      'cookie',
      'text',
      'sourcetext',
      'submissiontext',
      'anonymoussourcetext',
      'internalnotes',
    ].includes(normalized)
  ) {
    return true;
  }
  if (
    normalized.includes('password') ||
    normalized.includes('credential') ||
    normalized.includes('secret') ||
    normalized.includes('token') ||
    normalized.includes('session') ||
    normalized.includes('device') ||
    normalized.includes('hash')
  ) {
    return true;
  }
  return ['ip', 'ipaddress', 'clientip', 'remoteip', 'remoteaddress', 'xforwardedfor'].includes(
    normalized,
  );
};

const sanitizeGenericAuditValue = (value, depth = 0) => {
  if (value === null || value === undefined) return value ?? null;
  if (depth >= MAX_DETAIL_DEPTH) return '[TRUNCATED]';
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => sanitizeGenericAuditValue(item, depth + 1));
  }
  if (typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value).flatMap(([key, nestedValue]) =>
      isSensitiveAuditKey(key) ? [] : [[key, sanitizeGenericAuditValue(nestedValue, depth + 1)]],
    ),
  );
};

export const sanitizeAuditSnapshot = (entityType, snapshot) => {
  if (snapshot === null || snapshot === undefined) return null;
  const normalizedEntityType = normalizeKey(entityType);
  if (normalizedEntityType === 'usercredential') return null;
  if (normalizedEntityType === 'configvalue') {
    return typeof snapshot === 'object' && !Array.isArray(snapshot) && snapshot.key
      ? { key: snapshot.key }
      : null;
  }
  if (normalizedEntityType === 'dropsubmission') {
    if (typeof snapshot !== 'object' || Array.isArray(snapshot)) return null;
    return Object.fromEntries(
      ['status', 'addressedAt'].flatMap((key) =>
        snapshot[key] === undefined ? [] : [[key, snapshot[key]]],
      ),
    );
  }
  return sanitizeGenericAuditValue(snapshot);
};

const sanitizeAuditMetadata = (metadata) => {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;
  return typeof metadata.source === 'string' ? { source: metadata.source.slice(0, 160) } : null;
};

const canonicalTenantPermissions = async (actorUserId, schoolId) => {
  const user = await prisma.user.findFirst({
    where: { id: actorUserId, schoolId },
    select: {
      schoolId: true,
      roles: {
        include: {
          role: {
            include: {
              permissions: { include: { permission: true } },
            },
          },
        },
      },
      permissionOverrides: { include: { permission: true } },
    },
  });
  if (!user) throw new CustomError('School tenant context is unavailable', 403);
  return buildEffectivePermissions(user);
};

const auditLogSelect = {
  id: true,
  schoolId: true,
  actorUserId: true,
  action: true,
  entityType: true,
  entityId: true,
  before: true,
  after: true,
  metadata: true,
  createdAt: true,
  actor: {
    select: {
      id: true,
      schoolId: true,
      fullName: true,
      kind: true,
    },
  },
};

const toSafeAuditLog = (record) => {
  const actorIsVisible =
    record.actor &&
    (record.actor.schoolId === record.schoolId ||
      (record.actor.kind === 'SYSTEM_ADMIN' && record.actor.schoolId === null));
  return {
    id: record.id,
    schoolId: record.schoolId,
    action: record.action,
    entityType: record.entityType,
    entityId: record.entityId,
    actor: actorIsVisible
      ? {
          id: record.actor.id,
          fullName: record.actor.fullName,
          kind: record.actor.kind,
        }
      : null,
    before: sanitizeAuditSnapshot(record.entityType, record.before),
    after: sanitizeAuditSnapshot(record.entityType, record.after),
    metadata: sanitizeAuditMetadata(record.metadata),
    createdAt: record.createdAt,
  };
};

export class AuditService {
  static async getSchoolAudit({ schoolId, actor, accessMode, auditId }) {
    const access = authorizeSchoolAccess({
      actor,
      requestedSchoolId: schoolId,
      mode: accessMode,
    });
    let visibility = 'SCHOOL';
    if (access.mode !== SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL) {
      const permissions = await canonicalTenantPermissions(access.actorUserId, access.schoolId);
      if (!permissions.includes('audit:view-school')) {
        if (!permissions.includes('audit:view-own')) {
          throw new CustomError('You do not have permission to view audit activity', 403);
        }
        visibility = 'OWN';
      }
    }
    const record = await prisma.auditLog.findFirst({
      where: {
        id: auditId,
        schoolId: access.schoolId,
        ...(visibility === 'OWN' ? { actorUserId: access.actorUserId } : {}),
      },
      select: auditLogSelect,
    });
    if (!record) throw new CustomError('Audit record not found', 404);
    return { visibility, item: toSafeAuditLog(record) };
  }

  static async listSchoolAudit({ schoolId, actor, accessMode, query }) {
    const access = authorizeSchoolAccess({
      actor,
      requestedSchoolId: schoolId,
      mode: accessMode,
    });

    let visibility = 'SCHOOL';
    if (access.mode === SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL) {
      const schoolExists = await prisma.school.findUnique({
        where: { id: access.schoolId },
        select: { id: true },
      });
      if (!schoolExists) throw new CustomError('School not found', 404);
    } else {
      const permissions = await canonicalTenantPermissions(access.actorUserId, access.schoolId);
      if (!permissions.includes('audit:view-school')) {
        if (!permissions.includes('audit:view-own')) {
          throw new CustomError('You do not have permission to view audit activity', 403);
        }
        visibility = 'OWN';
      }
    }

    const where = {
      schoolId: access.schoolId,
      ...(visibility === 'OWN' ? { actorUserId: access.actorUserId } : {}),
      ...(query.action ? { action: query.action } : {}),
      ...(query.entityType
        ? { entityType: { equals: query.entityType, mode: 'insensitive' } }
        : {}),
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [records, total] = await prisma.$transaction([
      prisma.auditLog.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: auditLogSelect,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return {
      visibility,
      items: records.map(toSafeAuditLog),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
        hasNext: skip + records.length < total,
        hasPrevious: query.page > 1,
      },
    };
  }
}
