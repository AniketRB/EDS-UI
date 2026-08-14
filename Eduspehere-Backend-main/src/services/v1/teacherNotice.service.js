import crypto from 'node:crypto';
import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import {
  buildNotificationAudience,
  STUDENT_NOTIFICATION_EVENTS,
} from '@/domain/notifications/notificationAudience.js';

const COMPOSE_PERMISSION = 'notifications:compose';
const READ_OWN_SENT_PERMISSION = 'notifications:sent:read-own';
const READ_SCHOOL_SENT_PERMISSION = 'notifications:sent:read-school';
const SCHOOL_SENT_READER_KINDS = new Set(['PRINCIPAL', 'SCHOOL_ADMIN']);

const actorIdentity = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
  permissions: Array.isArray(actor?.permissions) ? actor.permissions : [],
});

const assertTeacherNoticeComposer = (actor) => {
  const identity = actorIdentity(actor);
  if (
    !identity.userId ||
    !identity.schoolId ||
    identity.kind !== 'TEACHER' ||
    !identity.permissions.includes(COMPOSE_PERMISSION)
  ) {
    throw new CustomError('Teacher notice composition is required', 403);
  }
  return identity;
};

const resolveSentNoticeScope = (actor) => {
  const identity = actorIdentity(actor);
  if (!identity.userId || !identity.schoolId) {
    throw new CustomError('Sent notice access is required', 403);
  }
  if (
    SCHOOL_SENT_READER_KINDS.has(identity.kind) &&
    identity.permissions.includes(READ_SCHOOL_SENT_PERMISSION)
  ) {
    return { identity, scope: 'SCHOOL' };
  }
  if (identity.kind === 'TEACHER' && identity.permissions.includes(READ_OWN_SENT_PERMISSION)) {
    return { identity, scope: 'OWN' };
  }
  throw new CustomError('Sent notice access is required', 403);
};

const activeAt = (at) => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: at } }] },
    { OR: [{ endsOn: null }, { endsOn: { gt: at } }] },
  ],
});

const normalizeIdempotencyKey = (value) => String(value ?? '').trim();

const hashRequest = (notice) =>
  crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        targetType: notice.targetType,
        classSectionId: notice.classSectionId ?? null,
        studentUserIds: [...notice.studentUserIds].sort(),
        subject: notice.subject,
        urgent: notice.urgent,
        body: notice.body,
      }),
    )
    .digest('hex');

const noticeSelect = {
  id: true,
  targetType: true,
  subject: true,
  body: true,
  urgent: true,
  recipientCount: true,
  createdAt: true,
  classTargets: {
    orderBy: { displayNameSnapshot: 'asc' },
    select: { displayNameSnapshot: true },
  },
};

const toSafeNotice = (notice) => ({
  id: notice.id,
  targetType: notice.targetType,
  subject: notice.subject,
  body: notice.body,
  urgent: notice.urgent,
  recipientCount: notice.recipientCount,
  createdAt: notice.createdAt,
  classes: notice.classTargets.map(({ displayNameSnapshot }) => ({
    displayName: displayNameSnapshot,
  })),
});

const findReplay = (identity, idempotencyKey) =>
  prisma.teacherNotice.findFirst({
    where: {
      teacherUserId: identity.userId,
      schoolId: identity.schoolId,
      idempotencyKey,
    },
    select: { ...noticeSelect, requestHash: true },
  });

const replayResult = (existing, expectedHash) => {
  if (!existing) return null;
  if (existing.requestHash !== expectedHash) {
    throw new CustomError('Idempotency-Key was already used for another teacher notice', 409);
  }
  return { notice: toSafeNotice(existing), idempotentReplay: true };
};

const resolveTeachingClasses = async (tx, identity, at) => {
  const teacher = await tx.teacherProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { schoolId: identity.schoolId, kind: 'TEACHER', status: 'ACTIVE' },
    },
    select: { id: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);

  const classScope = {
    schoolId: identity.schoolId,
    isActive: true,
    academicYear: { schoolId: identity.schoolId, isCurrent: true },
  };
  const [assignments, mappings] = await Promise.all([
    tx.teacherAssignment.findMany({
      where: {
        teacherId: teacher.id,
        ...activeAt(at),
        classSection: classScope,
      },
      select: { classSectionId: true },
    }),
    tx.subjectTeacherMapping.findMany({
      where: {
        teacherId: teacher.id,
        ...activeAt(at),
        classSubject: { classSection: classScope },
      },
      select: { classSubject: { select: { classSectionId: true } } },
    }),
  ]);
  const classIds = [
    ...new Set([
      ...assignments.map(({ classSectionId }) => classSectionId),
      ...mappings.map(({ classSubject }) => classSubject.classSectionId),
    ]),
  ];
  return tx.classSection.findMany({
    where: { ...classScope, id: { in: classIds } },
    orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
    select: { id: true, displayName: true },
  });
};

const resolveTargetClasses = (notice, teachingClasses) => {
  if (notice.targetType === 'ALL_MY_CLASSES') {
    if (teachingClasses.length === 0) {
      throw new CustomError('No active teaching classes are available', 409);
    }
    return teachingClasses;
  }
  const target = teachingClasses.find(({ id }) => id === notice.classSectionId);
  if (!target) throw new CustomError('Teaching class not found', 404);
  return [target];
};

const resolveRecipients = async (tx, identity, notice, targetClasses) => {
  const enrollments = await tx.studentEnrollment.findMany({
    where: {
      classSectionId: { in: targetClasses.map(({ id }) => id) },
      isCurrent: true,
      academicYear: { schoolId: identity.schoolId, isCurrent: true },
      classSection: {
        schoolId: identity.schoolId,
        isActive: true,
        academicYear: { schoolId: identity.schoolId, isCurrent: true },
      },
      student: {
        schoolId: identity.schoolId,
        user: { schoolId: identity.schoolId, kind: 'STUDENT', status: 'ACTIVE' },
      },
    },
    orderBy: [{ student: { user: { fullName: 'asc' } } }, { studentId: 'asc' }],
    select: {
      studentId: true,
      rollNo: true,
      student: {
        select: {
          userId: true,
          rollNo: true,
          user: { select: { fullName: true } },
        },
      },
    },
  });

  const requestedUserIds = new Set(notice.studentUserIds);
  const selected =
    notice.targetType === 'INDIVIDUAL_STUDENTS'
      ? enrollments.filter(({ student }) => requestedUserIds.has(student.userId))
      : enrollments;
  if (
    notice.targetType === 'INDIVIDUAL_STUDENTS' &&
    new Set(selected.map(({ student }) => student.userId)).size !== requestedUserIds.size
  ) {
    throw new CustomError(
      'Every selected student must be actively enrolled in the selected teaching class',
      400,
    );
  }

  const recipients = new Map();
  selected.forEach(({ studentId, rollNo, student }) => {
    if (!recipients.has(studentId)) {
      recipients.set(studentId, {
        studentId,
        fullNameSnapshot: student.user.fullName,
        rollNoSnapshot: rollNo ?? student.rollNo ?? null,
      });
    }
  });
  if (recipients.size === 0) {
    throw new CustomError('No actively enrolled students are available for this notice', 409);
  }
  return [...recipients.values()];
};

export class TeacherNoticeService {
  static async listSent(query, actor) {
    const { identity, scope } = resolveSentNoticeScope(actor);
    const skip = (query.page - 1) * query.limit;
    const where = {
      schoolId: identity.schoolId,
      ...(scope === 'OWN' ? { teacherUserId: identity.userId } : {}),
      ...(typeof query.urgent === 'boolean' ? { urgent: query.urgent } : {}),
      ...(query.search
        ? {
            OR: [
              { subject: { contains: query.search, mode: 'insensitive' } },
              { body: { contains: query.search, mode: 'insensitive' } },
              { teacher: { fullName: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [notices, total] = await prisma.$transaction([
      prisma.teacherNotice.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          targetType: true,
          subject: true,
          body: true,
          urgent: true,
          recipientCount: true,
          createdAt: true,
          teacher: { select: { id: true, fullName: true } },
          classTargets: {
            orderBy: { displayNameSnapshot: 'asc' },
            select: { displayNameSnapshot: true },
          },
          notification: {
            select: {
              recipients: {
                select: { readAt: true, acknowledgedAt: true },
              },
            },
          },
        },
      }),
      prisma.teacherNotice.count({ where }),
    ]);
    return {
      scope,
      items: notices.map((notice) => ({
        id: notice.id,
        targetType: notice.targetType,
        subject: notice.subject,
        body: notice.body,
        urgent: notice.urgent,
        recipientCount: notice.recipientCount,
        readCount: notice.notification.recipients.filter(({ readAt }) => readAt).length,
        acknowledgedCount: notice.notification.recipients.filter(
          ({ acknowledgedAt }) => acknowledgedAt,
        ).length,
        createdAt: notice.createdAt,
        author: { id: notice.teacher.id, fullName: notice.teacher.fullName },
        classes: notice.classTargets.map(({ displayNameSnapshot }) => ({
          displayName: displayNameSnapshot,
        })),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
        hasNext: skip + notices.length < total,
        hasPrevious: query.page > 1,
      },
    };
  }

  static async create(input, actor, rawIdempotencyKey) {
    const identity = assertTeacherNoticeComposer(actor);
    const idempotencyKey = normalizeIdempotencyKey(rawIdempotencyKey);
    if (!idempotencyKey || idempotencyKey.length > 160) {
      throw new CustomError('A valid Idempotency-Key header is required', 400);
    }
    const expectedHash = hashRequest(input);
    const replay = replayResult(await findReplay(identity, idempotencyKey), expectedHash);
    if (replay) return replay;

    try {
      return await prisma.$transaction(async (tx) => {
        const now = new Date();
        const teachingClasses = await resolveTeachingClasses(tx, identity, now);
        const targetClasses = resolveTargetClasses(input, teachingClasses);
        const recipients = await resolveRecipients(tx, identity, input, targetClasses);
        const noticeId = crypto.randomUUID();
        const notificationId = crypto.randomUUID();

        await tx.notification.create({
          data: {
            id: notificationId,
            schoolId: identity.schoolId,
            actorUserId: identity.userId,
            category: 'TEACHER_UPDATE',
            title: input.subject,
            body: input.body,
            urgent: input.urgent,
            requiresAcknowledgement: true,
            sourceType: STUDENT_NOTIFICATION_EVENTS.TEACHER_NOTICE,
            sourceId: noticeId,
            audienceSize: recipients.length,
            ...buildNotificationAudience(
              input.targetType === 'INDIVIDUAL_STUDENTS'
                ? { studentIds: recipients.map(({ studentId }) => studentId) }
                : { classSectionIds: targetClasses.map(({ id }) => id) },
            ),
          },
        });

        const created = await tx.teacherNotice.create({
          data: {
            id: noticeId,
            schoolId: identity.schoolId,
            teacherUserId: identity.userId,
            notificationId,
            idempotencyKey,
            requestHash: expectedHash,
            targetType: input.targetType,
            subject: input.subject,
            body: input.body,
            urgent: input.urgent,
            recipientCount: recipients.length,
            classTargets: {
              create: targetClasses.map(({ id, displayName }) => ({
                classSectionId: id,
                displayNameSnapshot: displayName,
              })),
            },
            ...(input.targetType === 'INDIVIDUAL_STUDENTS'
              ? {
                  students: {
                    create: recipients.map(({ studentId, fullNameSnapshot, rollNoSnapshot }) => ({
                      studentId,
                      fullNameSnapshot,
                      rollNoSnapshot,
                    })),
                  },
                }
              : {}),
          },
          select: noticeSelect,
        });

        await tx.auditLog.create({
          data: {
            schoolId: identity.schoolId,
            actorUserId: identity.userId,
            action: 'CREATE',
            entityType: 'TeacherNotice',
            entityId: created.id,
            after: {
              id: created.id,
              targetType: created.targetType,
              urgent: created.urgent,
              classCount: targetClasses.length,
              recipientCount: recipients.length,
            },
            metadata: { source: 'teacher-notice-compose' },
          },
        });

        return { notice: toSafeNotice(created), idempotentReplay: false };
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        const concurrentReplay = replayResult(
          await findReplay(identity, idempotencyKey),
          expectedHash,
        );
        if (concurrentReplay) return concurrentReplay;
        throw new CustomError('Teacher notice already exists', 409);
      }
      throw error;
    }
  }
}
