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
  permissions: actor?.permissions ?? [],
});

const assertPlannerTeacher = (actor) => {
  const identity = actorIdentity(actor);
  if (
    !identity.userId ||
    !identity.schoolId ||
    identity.kind !== 'TEACHER' ||
    !identity.permissions.includes('planner:manage')
  ) {
    throw new CustomError('Teacher planner access is required', 403);
  }
  return identity;
};

const normalizeKey = (value) => String(value ?? '').trim();

const hashRequest = (input) =>
  crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        eventType: input.eventType,
        title: input.title,
        description: input.description ?? null,
        startsAt: new Date(input.startsAt).toISOString(),
        endsAt: input.endsAt ? new Date(input.endsAt).toISOString() : null,
        classSectionId: input.classSectionId ?? null,
        notifiesStudents: input.notifiesStudents,
      }),
    )
    .digest('hex');

const eventSelect = {
  id: true,
  eventType: true,
  title: true,
  description: true,
  startsAt: true,
  endsAt: true,
  notifiesStudents: true,
  createdAt: true,
  updatedAt: true,
  classSection: {
    select: {
      id: true,
      displayName: true,
      academicYear: { select: { id: true, name: true } },
    },
  },
};

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const activeAt = (at) => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: at } }] },
    { OR: [{ endsOn: null }, { endsOn: { gt: at } }] },
  ],
});

const assertTeacherClassAccess = async (tx, identity, classSectionId, startsAt) => {
  if (!classSectionId) return null;
  const teacher = await tx.teacherProfile.findFirst({
    where: {
      schoolId: identity.schoolId,
      userId: identity.userId,
      user: { kind: 'TEACHER', status: 'ACTIVE' },
    },
    select: { id: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);

  const classSection = await tx.classSection.findFirst({
    where: {
      id: classSectionId,
      schoolId: identity.schoolId,
      isActive: true,
      OR: [
        {
          teacherAssignments: {
            some: { teacherId: teacher.id, ...activeAt(startsAt) },
          },
        },
        {
          classSubjects: {
            some: {
              teacherMappings: {
                some: { teacherId: teacher.id, ...activeAt(startsAt) },
              },
            },
          },
        },
      ],
    },
    select: { id: true, displayName: true },
  });
  if (!classSection) {
    throw new CustomError('Teacher is not actively assigned to this class at the event time', 403);
  }
  return classSection;
};

const studentRecipients = async (tx, schoolId, classSectionId) => {
  if (!classSectionId) return [];
  const enrollments = await tx.studentEnrollment.findMany({
    where: {
      classSectionId,
      isCurrent: true,
      student: {
        schoolId,
        user: { schoolId, kind: 'STUDENT', status: 'ACTIVE' },
      },
    },
    select: { studentId: true },
  });
  return [...new Set(enrollments.map(({ studentId }) => studentId))];
};

const replayResult = async (identity, idempotencyKey, expectedHash) => {
  const existing = await prisma.plannerEvent.findFirst({
    where: {
      schoolId: identity.schoolId,
      teacherUserId: identity.userId,
      idempotencyKey,
    },
    select: { ...eventSelect, requestHash: true },
  });
  if (!existing) return null;
  if (existing.requestHash !== expectedHash) {
    throw new CustomError('Idempotency-Key was already used for another planner event', 409);
  }
  const notification = await prisma.notification.findFirst({
    where: { schoolId: identity.schoolId, sourceType: 'PLANNER_EVENT', sourceId: existing.id },
    select: { audienceSize: true },
  });
  const { requestHash: _requestHash, ...event } = existing;
  return {
    event,
    notificationRecipientCount: notification?.audienceSize ?? 0,
    idempotentReplay: true,
  };
};

export class PlannerService {
  static async list(query, actor) {
    const identity = assertPlannerTeacher(actor);
    const where = {
      schoolId: identity.schoolId,
      teacherUserId: identity.userId,
      startsAt: { gte: new Date(query.from), lte: new Date(query.to) },
      ...(query.eventType ? { eventType: query.eventType } : {}),
      ...(query.classSectionId ? { classSectionId: query.classSectionId } : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.plannerEvent.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        select: eventSelect,
      }),
      prisma.plannerEvent.count({ where }),
    ]);
    return {
      items,
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async create(input, actor, rawIdempotencyKey) {
    const identity = assertPlannerTeacher(actor);
    const idempotencyKey = normalizeKey(rawIdempotencyKey);
    if (!idempotencyKey || idempotencyKey.length > 160) {
      throw new CustomError('A valid Idempotency-Key header is required', 400);
    }
    const expectedHash = hashRequest(input);
    const replay = await replayResult(identity, idempotencyKey, expectedHash);
    if (replay) return replay;

    const startsAt = new Date(input.startsAt);
    const endsAt = input.endsAt ? new Date(input.endsAt) : null;
    const now = new Date();
    if (startsAt <= now) throw new CustomError('Planner events must start in the future', 400);
    if (startsAt > new Date(now.getTime() + 2 * 366 * 24 * 60 * 60 * 1000)) {
      throw new CustomError('Planner events cannot be scheduled more than two years ahead', 400);
    }

    try {
      return await prisma.$transaction(async (tx) => {
        await assertTeacherClassAccess(tx, identity, input.classSectionId ?? null, startsAt);
        const recipientIds = input.notifiesStudents
          ? await studentRecipients(tx, identity.schoolId, input.classSectionId)
          : [];
        if (input.notifiesStudents && recipientIds.length === 0) {
          throw new CustomError('The selected class has no active students to notify', 409);
        }

        const event = await tx.plannerEvent.create({
          data: {
            schoolId: identity.schoolId,
            teacherUserId: identity.userId,
            idempotencyKey,
            requestHash: expectedHash,
            classSectionId: input.classSectionId ?? null,
            eventType: input.eventType,
            title: input.title,
            description: input.description ?? null,
            startsAt,
            endsAt,
            notifiesStudents: input.notifiesStudents,
          },
          select: eventSelect,
        });

        if (recipientIds.length > 0) {
          await tx.notification.create({
            data: {
              schoolId: identity.schoolId,
              category: 'TEACHER_UPDATE',
              title: `Scheduled: ${event.title}`,
              body: `A teacher scheduled an event for ${event.startsAt.toISOString()}.`,
              sourceType: STUDENT_NOTIFICATION_EVENTS.PLANNER_EVENT,
              sourceId: event.id,
              audienceSize: recipientIds.length,
              ...buildNotificationAudience({ classSectionIds: [input.classSectionId] }),
            },
          });
        }

        await tx.auditLog.create({
          data: {
            schoolId: identity.schoolId,
            actorUserId: identity.userId,
            action: 'CREATE',
            entityType: 'PlannerEvent',
            entityId: event.id,
            after: {
              id: event.id,
              eventType: event.eventType,
              classSectionId: input.classSectionId ?? null,
              startsAt: event.startsAt,
              endsAt: event.endsAt,
              notifiesStudents: event.notifiesStudents,
              recipientCount: recipientIds.length,
            },
            metadata: { source: 'teacher-planner-workflow' },
          },
        });

        return {
          event,
          notificationRecipientCount: recipientIds.length,
          idempotentReplay: false,
        };
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        const concurrentReplay = await replayResult(identity, idempotencyKey, expectedHash);
        if (concurrentReplay) return concurrentReplay;
      }
      throw error;
    }
  }
}
