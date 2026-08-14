import crypto from 'node:crypto';
import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import {
  buildNotificationAudience,
  STUDENT_NOTIFICATION_EVENTS,
} from '@/domain/notifications/notificationAudience.js';

const actorIdentity = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
});

const assertAnnouncementManager = (actor) => {
  const identity = actorIdentity(actor);
  if (
    !identity.userId ||
    !identity.schoolId ||
    !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)
  ) {
    throw new CustomError('Announcement administration is required', 403);
  }
  return identity;
};

const normalizeKey = (value) => String(value ?? '').trim();
const requestHash = (announcement) =>
  crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        ...announcement,
        classSectionIds: [...announcement.classSectionIds].sort(),
        expiresAt: announcement.expiresAt ?? null,
      }),
    )
    .digest('hex');

const safeSelect = {
  id: true,
  schoolId: true,
  authorUserId: true,
  target: true,
  priority: true,
  title: true,
  body: true,
  requiresAck: true,
  expiresAt: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, fullName: true, kind: true } },
  classTargets: {
    select: {
      classSection: {
        select: {
          id: true,
          displayName: true,
          academicYear: { select: { id: true, name: true } },
        },
      },
    },
  },
};

const toSafeAnnouncement = (announcement, recipientCount = 0, now = new Date()) => ({
  ...announcement,
  classTargets: announcement.classTargets.map(({ classSection }) => classSection),
  recipientCount,
  state: announcement.expiresAt && announcement.expiresAt <= now ? 'EXPIRED' : 'ACTIVE',
});

const resolveClassSections = async (tx, schoolId, classSectionIds) => {
  if (classSectionIds.length === 0) return [];
  const classes = await tx.classSection.findMany({
    where: { schoolId, id: { in: classSectionIds }, isActive: true },
    select: { id: true },
  });
  if (classes.length !== classSectionIds.length) {
    throw new CustomError('Every class target must be active and belong to this school', 400);
  }
  return classes.map(({ id }) => id);
};

const resolveAudience = async (
  tx,
  { schoolId, authorUserId, target, classSectionIds, materializeStudents },
) => {
  const includesStudents = ['ALL', 'STUDENTS_ONLY', 'SPECIFIC_CLASS'].includes(target);
  const studentWhere = {
    schoolId,
    user: { schoolId, kind: 'STUDENT', status: 'ACTIVE' },
    ...(target === 'SPECIFIC_CLASS'
      ? { enrollments: { some: { classSectionId: { in: classSectionIds }, isCurrent: true } } }
      : {}),
  };
  const studentRows =
    includesStudents && materializeStudents
      ? await tx.studentProfile.findMany({ where: studentWhere, select: { id: true } })
      : [];
  const studentCount = includesStudents
    ? materializeStudents
      ? studentRows.length
      : await tx.studentProfile.count({ where: studentWhere })
    : 0;
  const staffKinds =
    target === 'TEACHERS_ONLY'
      ? ['TEACHER']
      : target === 'ALL'
        ? ['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']
        : [];
  const staff = staffKinds.length
    ? await tx.user.findMany({
        where: {
          schoolId,
          status: 'ACTIVE',
          kind: { in: staffKinds },
          id: { not: authorUserId },
        },
        select: { id: true },
      })
    : [];
  return {
    studentIds: studentRows.map(({ id }) => id),
    userIds: staff.map(({ id }) => id),
    audienceSize: studentCount + staff.length,
  };
};

const findIdempotent = (authorUserId, idempotencyKey) =>
  prisma.announcement.findUnique({
    where: { authorUserId_idempotencyKey: { authorUserId, idempotencyKey } },
    select: { ...safeSelect, requestHash: true },
  });

const idempotentResult = async (existing, expectedHash) => {
  if (!existing) return null;
  if (existing.requestHash !== expectedHash) {
    throw new CustomError('Idempotency-Key was already used for another announcement', 409);
  }
  const notification = await prisma.notification.findFirst({
    where: { sourceType: 'Announcement', sourceId: existing.id },
    select: { audienceSize: true },
  });
  const { requestHash: _requestHash, ...safe } = existing;
  return {
    announcement: toSafeAnnouncement(safe, notification?.audienceSize ?? 0),
    idempotentReplay: true,
  };
};

export class AnnouncementService {
  static async list(query, actor) {
    const identity = assertAnnouncementManager(actor);
    const now = new Date();
    const where = {
      schoolId: identity.schoolId,
      ...(query.target ? { target: query.target } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.state === 'ACTIVE'
        ? { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }
        : {}),
      ...(query.state === 'EXPIRED' ? { expiresAt: { lte: now } } : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.announcement.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        select: safeSelect,
      }),
      prisma.announcement.count({ where }),
    ]);
    const notifications = await prisma.notification.findMany({
      where: { sourceType: 'Announcement', sourceId: { in: items.map(({ id }) => id) } },
      select: { sourceId: true, audienceSize: true },
    });
    const counts = new Map(
      notifications.map((notification) => [notification.sourceId, notification.audienceSize]),
    );
    return {
      items: items.map((item) => toSafeAnnouncement(item, counts.get(item.id) ?? 0, now)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
        hasNext: skip + items.length < total,
        hasPrevious: query.page > 1,
      },
    };
  }

  static async create(input, actor, rawIdempotencyKey) {
    const identity = assertAnnouncementManager(actor);
    const idempotencyKey = normalizeKey(rawIdempotencyKey);
    if (!idempotencyKey || idempotencyKey.length > 160) {
      throw new CustomError('A valid Idempotency-Key header is required', 400);
    }
    const expectedHash = requestHash(input);
    const replay = await idempotentResult(
      await findIdempotent(identity.userId, idempotencyKey),
      expectedHash,
    );
    if (replay) return replay;

    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
    const now = new Date();
    if (expiresAt && expiresAt <= now) {
      throw new CustomError('Announcement expiry must be in the future', 400);
    }
    if (expiresAt && expiresAt > new Date(now.getTime() + 366 * 24 * 60 * 60 * 1000)) {
      throw new CustomError('Announcement expiry cannot be more than one year away', 400);
    }

    try {
      return await prisma.$transaction(async (tx) => {
        const classSectionIds = await resolveClassSections(
          tx,
          identity.schoolId,
          input.classSectionIds,
        );
        const audience = await resolveAudience(tx, {
          schoolId: identity.schoolId,
          authorUserId: identity.userId,
          target: input.target,
          classSectionIds,
          materializeStudents: input.priority === 'URGENT',
        });
        const created = await tx.announcement.create({
          data: {
            schoolId: identity.schoolId,
            authorUserId: identity.userId,
            idempotencyKey,
            requestHash: expectedHash,
            target: input.target,
            priority: input.priority,
            title: input.title,
            body: input.body,
            requiresAck: input.priority === 'URGENT',
            expiresAt,
            publishedAt: now,
            ...(classSectionIds.length > 0
              ? {
                  classTargets: {
                    create: classSectionIds.map((classSectionId) => ({ classSectionId })),
                  },
                }
              : {}),
          },
          select: safeSelect,
        });
        if (audience.audienceSize > 0) {
          await tx.notification.create({
            data: {
              schoolId: identity.schoolId,
              actorUserId: identity.userId,
              category: 'SCHOOL_NOTICE',
              title: input.title,
              body: input.body,
              urgent: input.priority === 'URGENT',
              requiresAcknowledgement: created.requiresAck,
              sourceType: STUDENT_NOTIFICATION_EVENTS.ANNOUNCEMENT,
              sourceId: created.id,
              audienceSize: audience.audienceSize,
              ...buildNotificationAudience(
                input.priority === 'URGENT'
                  ? { studentIds: audience.studentIds, userIds: audience.userIds }
                  : input.target === 'SPECIFIC_CLASS'
                    ? { classSectionIds, userIds: audience.userIds }
                    : input.target === 'STUDENTS_ONLY'
                      ? { allStudents: true, userIds: audience.userIds }
                      : input.target === 'ALL'
                        ? { allStudents: true, userIds: audience.userIds }
                        : { userIds: audience.userIds },
              ),
            },
          });
        }
        await tx.auditLog.create({
          data: {
            schoolId: identity.schoolId,
            actorUserId: identity.userId,
            action: 'CREATE',
            entityType: 'Announcement',
            entityId: created.id,
            after: {
              id: created.id,
              target: created.target,
              priority: created.priority,
              title: created.title,
              requiresAck: created.requiresAck,
              expiresAt: created.expiresAt,
              recipientCount: audience.audienceSize,
            },
            metadata: { source: 'school-announcement' },
          },
        });
        return {
          announcement: toSafeAnnouncement(created, audience.audienceSize, now),
          idempotentReplay: false,
        };
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        const concurrentReplay = await idempotentResult(
          await findIdempotent(identity.userId, idempotencyKey),
          expectedHash,
        );
        if (concurrentReplay) return concurrentReplay;
        throw new CustomError('Announcement already exists', 409);
      }
      throw error;
    }
  }
}
