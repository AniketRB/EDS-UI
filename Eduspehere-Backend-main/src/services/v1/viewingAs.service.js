import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const SESSION_MINUTES = 30;

const identityFor = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
  permissions: actor?.permissions ?? [],
});

const assertManager = (actor) => {
  const identity = identityFor(actor);
  if (
    !identity.userId ||
    !identity.schoolId ||
    !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind) ||
    !identity.permissions.includes('viewing-as:manage')
  ) {
    throw new CustomError('Viewing As management permission is required', 403);
  }
  return identity;
};

const targetSelect = (now = new Date()) => ({
  id: true,
  kind: true,
  fullName: true,
  avatarUrl: true,
  roles: {
    where: {
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    },
    select: { role: { select: { slug: true, name: true } } },
  },
  studentProfile: {
    select: {
      admissionNo: true,
      enrollments: {
        where: { isCurrent: true },
        take: 1,
        select: { classSection: { select: { displayName: true } } },
      },
    },
  },
  teacherProfile: {
    select: {
      employeeNo: true,
      title: true,
      assignments: {
        where: {
          classSection: { isActive: true },
          OR: [{ startsOn: null }, { startsOn: { lte: now } }],
          AND: [{ OR: [{ endsOn: null }, { endsOn: { gte: now } }] }],
        },
        take: 20,
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
        select: {
          role: true,
          classSection: { select: { displayName: true } },
        },
      },
    },
  },
});

const toTarget = (user) => ({
  id: user.id,
  kind: user.kind,
  fullName: user.fullName,
  avatarUrl: user.avatarUrl,
  roles: user.roles.map(({ role }) => role),
  profile:
    user.kind === 'STUDENT'
      ? {
          admissionNo: user.studentProfile?.admissionNo ?? null,
          classSection: user.studentProfile?.enrollments[0]?.classSection?.displayName ?? null,
        }
      : {
          employeeNo: user.teacherProfile?.employeeNo ?? null,
          title: user.teacherProfile?.title ?? null,
          assignments:
            user.teacherProfile?.assignments.map((assignment) => ({
              role: assignment.role,
              classSection: assignment.classSection.displayName,
            })) ?? [],
        },
});

const toSession = (session) => ({
  id: session.id,
  readOnly: session.readOnly,
  startedAt: session.startedAt,
  expiresAt: session.expiresAt,
  endedAt: session.endedAt,
  target: toTarget(session.impersonatedUser),
});

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

export class ViewingAsService {
  static async listTargets(query, actor) {
    const identity = assertManager(actor);
    const now = new Date();
    const where = {
      schoolId: identity.schoolId,
      status: 'ACTIVE',
      mustChangePassword: false,
      kind: query.kind ? query.kind : { in: ['TEACHER', 'STUDENT'] },
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              {
                studentProfile: {
                  is: { admissionNo: { contains: query.search, mode: 'insensitive' } },
                },
              },
              {
                teacherProfile: {
                  is: { employeeNo: { contains: query.search, mode: 'insensitive' } },
                },
              },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ kind: 'asc' }, { fullName: 'asc' }, { id: 'asc' }],
        select: targetSelect(now),
      }),
      prisma.user.count({ where }),
    ]);
    return {
      items: items.map(toTarget),
      pagination: pagination({ page: query.page, limit: query.limit, total, count: items.length }),
    };
  }

  static async start(input, actor) {
    const identity = assertManager(actor);
    if (input.targetUserId === identity.userId) {
      throw new CustomError('Viewing As cannot target the current administrator', 400);
    }
    const now = new Date();
    const target = await prisma.user.findFirst({
      where: {
        id: input.targetUserId,
        schoolId: identity.schoolId,
        status: 'ACTIVE',
        mustChangePassword: false,
        kind: { in: ['TEACHER', 'STUDENT'] },
      },
      select: targetSelect(now),
    });
    if (!target) throw new CustomError('Viewing As target not found', 404);
    const expiresAt = new Date(now.getTime() + SESSION_MINUTES * 60 * 1000);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`viewing-as:${identity.userId}`}, 0))`;
      await tx.viewingAsSession.updateMany({
        where: { adminUserId: identity.userId, endedAt: null },
        data: { endedAt: now },
      });
      const session = await tx.viewingAsSession.create({
        data: {
          schoolId: identity.schoolId,
          adminUserId: identity.userId,
          impersonatedUserId: target.id,
          readOnly: true,
          startedAt: now,
          expiresAt,
          reason: input.reason,
        },
        include: { impersonatedUser: { select: targetSelect(now) } },
      });
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'IMPERSONATE',
          entityType: 'ViewingAsSession',
          entityId: session.id,
          after: {
            id: session.id,
            targetUserId: target.id,
            targetKind: target.kind,
            readOnly: true,
            expiresAt,
            hasReason: true,
          },
          metadata: { source: 'viewing-as-start' },
        },
      });
      return toSession(session);
    });
  }

  static async end(sessionId, actor) {
    const identity = assertManager(actor);
    const now = new Date();
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`viewing-as-session:${sessionId}`}, 0))`;
      const session = await tx.viewingAsSession.findFirst({
        where: { id: sessionId, schoolId: identity.schoolId, adminUserId: identity.userId },
        include: { impersonatedUser: { select: targetSelect(now) } },
      });
      if (!session) throw new CustomError('Viewing As session not found', 404);
      if (session.endedAt) return { session: toSession(session), idempotentReplay: true };
      const endedAt = new Date();
      const ended = await tx.viewingAsSession.update({
        where: { id: session.id },
        data: { endedAt },
        include: { impersonatedUser: { select: targetSelect(now) } },
      });
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'IMPERSONATE',
          entityType: 'ViewingAsSession',
          entityId: session.id,
          after: { id: session.id, targetKind: session.impersonatedUser.kind, endedAt },
          metadata: { source: 'viewing-as-end' },
        },
      });
      return { session: toSession(ended), idempotentReplay: false };
    });
  }
}
