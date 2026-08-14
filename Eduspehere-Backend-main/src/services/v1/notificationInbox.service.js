import { prisma } from '@/config/app.config.js';
import {
  ANNOUNCEMENT_ACK_REMINDER_STAGES,
  ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES,
  ANNOUNCEMENT_SOURCE_TYPE,
  announcementAckReminderLockKey,
} from '@/domain/notifications/announcementAckReminder.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const getRecipientScope = async (actor) => {
  const userId = actor?.id ?? actor?.userId;
  if (!userId || !actor.schoolId || actor.kind === 'SYSTEM_ADMIN') {
    throw new CustomError('A school tenant context is required', 403);
  }
  if (actor.kind !== 'STUDENT') return { userId, schoolId: actor.schoolId };

  const student = await prisma.studentProfile.findFirst({
    where: { userId, schoolId: actor.schoolId },
    select: {
      id: true,
      enrollments: {
        where: { isCurrent: true, classSection: { schoolId: actor.schoolId, isActive: true } },
        select: { classSectionId: true },
      },
    },
  });
  if (!student) throw new CustomError('Student profile is unavailable', 403);
  return {
    studentId: student.id,
    schoolId: actor.schoolId,
    classSectionIds: student.enrollments.map(({ classSectionId }) => classSectionId),
  };
};

const recipientWhere = (scope) => ({
  notification: { schoolId: scope.schoolId },
  ...(scope.studentId ? { studentId: scope.studentId } : { userId: scope.userId }),
});

const safeRecipientSelect = {
  id: true,
  readAt: true,
  acknowledgedAt: true,
  notification: {
    select: {
      id: true,
      category: true,
      title: true,
      body: true,
      urgent: true,
      requiresAcknowledgement: true,
      sourceType: true,
      sourceId: true,
      createdAt: true,
      archivedAt: true,
      actor: {
        select: {
          id: true,
          fullName: true,
          kind: true,
          avatarUrl: true,
        },
      },
    },
  },
};

const safeNotificationSelect = safeRecipientSelect.notification.select;

const systemActor = Object.freeze({
  fullName: 'EduSphere System',
  kind: 'SYSTEM',
  avatarUrl: null,
});

const presentNotification = ({ actor, ...notification }) => ({
  ...notification,
  actor: actor
    ? {
        fullName: actor.fullName,
        kind: actor.kind,
        avatarUrl: actor.avatarUrl,
      }
    : systemActor,
});

const toNotification = ({ notification, ...recipient }) => ({
  recipientId: recipient.id,
  readAt: recipient.readAt,
  acknowledgedAt: recipient.acknowledgedAt,
  ...presentNotification(notification),
});

const studentVisibilityWhere = (scope) => ({
  schoolId: scope.schoolId,
  OR: [
    { allStudents: true },
    { recipients: { some: { studentId: scope.studentId } } },
    ...(scope.classSectionIds.length > 0
      ? [{ classAudiences: { some: { classSectionId: { in: scope.classSectionIds } } } }]
      : []),
  ],
});

const studentListWhere = (scope, { category, readState, urgent }) => ({
  ...studentVisibilityWhere(scope),
  ...(category ? { category } : {}),
  ...(urgent !== undefined ? { urgent } : {}),
  ...(readState === 'READ'
    ? { recipients: { some: { studentId: scope.studentId, readAt: { not: null } } } }
    : {}),
  ...(readState === 'UNREAD'
    ? { NOT: { recipients: { some: { studentId: scope.studentId, readAt: { not: null } } } } }
    : {}),
});

const materializeStudentInboxState = async (client, studentId, notificationIds) => {
  if (notificationIds.length === 0) return;
  await client.notificationRecipient.createMany({
    data: notificationIds.map((notificationId) => ({ notificationId, studentId })),
    skipDuplicates: true,
  });
};

export class NotificationInboxService {
  static async list({ page, limit, category, readState, urgent }, actor) {
    const scope = await getRecipientScope(actor);
    if (scope.studentId) {
      const where = studentListWhere(scope, { category, readState, urgent });
      const skip = (page - 1) * limit;
      const { notifications, total, states } = await prisma.$transaction(async (tx) => {
        const [visible, visibleCount] = await Promise.all([
          tx.notification.findMany({
            where,
            skip,
            take: limit,
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            select: safeNotificationSelect,
          }),
          tx.notification.count({ where }),
        ]);
        await materializeStudentInboxState(
          tx,
          scope.studentId,
          visible.map(({ id }) => id),
        );
        const inboxStates = await tx.notificationRecipient.findMany({
          where: {
            studentId: scope.studentId,
            notificationId: { in: visible.map(({ id }) => id) },
          },
          select: { id: true, notificationId: true, readAt: true, acknowledgedAt: true },
        });
        return { notifications: visible, total: visibleCount, states: inboxStates };
      });
      const stateByNotificationId = new Map(states.map((state) => [state.notificationId, state]));
      return {
        items: notifications.map((notification) => {
          const state = stateByNotificationId.get(notification.id);
          if (!state) throw new CustomError('Notification inbox state is unavailable', 500);
          return {
            recipientId: state.id,
            readAt: state.readAt,
            acknowledgedAt: state.acknowledgedAt,
            ...presentNotification(notification),
          };
        }),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
          hasNext: skip + notifications.length < total,
          hasPrevious: page > 1,
        },
      };
    }
    const where = {
      ...recipientWhere(scope),
      ...(readState === 'READ' ? { readAt: { not: null } } : {}),
      ...(readState === 'UNREAD' ? { readAt: null } : {}),
      ...((category || urgent !== undefined) && {
        notification: {
          schoolId: scope.schoolId,
          ...(category ? { category } : {}),
          ...(urgent !== undefined ? { urgent } : {}),
        },
      }),
    };
    const skip = (page - 1) * limit;
    const [records, total] = await prisma.$transaction([
      prisma.notificationRecipient.findMany({
        where,
        skip,
        take: limit,
        orderBy: { notification: { createdAt: 'desc' } },
        select: safeRecipientSelect,
      }),
      prisma.notificationRecipient.count({ where }),
    ]);
    return {
      items: records.map(toNotification),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasNext: skip + records.length < total,
        hasPrevious: page > 1,
      },
    };
  }

  static async markRead(recipientId, actor) {
    const scope = await getRecipientScope(actor);
    const existing = await prisma.notificationRecipient.findFirst({
      where: { id: recipientId, ...recipientWhere(scope) },
      select: { id: true, readAt: true },
    });
    if (!existing) throw new CustomError('Notification not found', 404);
    if (!existing.readAt) {
      await prisma.notificationRecipient.update({
        where: { id: existing.id },
        data: { readAt: new Date() },
      });
    }
    return { recipientId: existing.id, read: true };
  }

  static async markAllRead(actor) {
    const scope = await getRecipientScope(actor);
    if (scope.studentId) {
      return prisma.$transaction(async (tx) => {
        const notifications = await tx.notification.findMany({
          where: studentVisibilityWhere(scope),
          select: { id: true },
        });
        await materializeStudentInboxState(
          tx,
          scope.studentId,
          notifications.map(({ id }) => id),
        );
        const result = await tx.notificationRecipient.updateMany({
          where: { ...recipientWhere(scope), readAt: null },
          data: { readAt: new Date() },
        });
        return { updatedCount: result.count };
      });
    }
    const result = await prisma.notificationRecipient.updateMany({
      where: { ...recipientWhere(scope), readAt: null },
      data: { readAt: new Date() },
    });
    return { updatedCount: result.count };
  }

  static async acknowledge(recipientId, actor) {
    const scope = await getRecipientScope(actor);
    return prisma.$transaction(async (tx) => {
      const existing = await tx.notificationRecipient.findFirst({
        where: { id: recipientId, ...recipientWhere(scope) },
        select: {
          id: true,
          notification: {
            select: {
              requiresAcknowledgement: true,
              sourceType: true,
              sourceId: true,
            },
          },
        },
      });
      if (!existing) throw new CustomError('Notification not found', 404);
      if (!existing.notification.requiresAcknowledgement) {
        throw new CustomError('This notification does not require acknowledgement', 409);
      }
      const relatedSourceTypes = [
        ANNOUNCEMENT_SOURCE_TYPE,
        ...ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES,
      ];
      const isAnnouncementDelivery =
        existing.notification.sourceId &&
        relatedSourceTypes.includes(existing.notification.sourceType);
      if (isAnnouncementDelivery) {
        for (const { stage } of Object.values(ANNOUNCEMENT_ACK_REMINDER_STAGES)) {
          const lockKey = announcementAckReminderLockKey(existing.notification.sourceId, stage);
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
        }
      }
      const related = isAnnouncementDelivery
        ? await tx.notificationRecipient.findMany({
            where: {
              ...(scope.studentId ? { studentId: scope.studentId } : { userId: scope.userId }),
              notification: {
                schoolId: scope.schoolId,
                sourceId: existing.notification.sourceId,
                sourceType: { in: relatedSourceTypes },
              },
            },
            select: { id: true },
          })
        : [{ id: existing.id }];
      const now = new Date();
      await tx.notificationRecipient.updateMany({
        where: { id: { in: related.map(({ id }) => id) }, acknowledgedAt: null },
        data: { acknowledgedAt: now },
      });
      await tx.notificationRecipient.updateMany({
        where: { id: { in: related.map(({ id }) => id) }, readAt: null },
        data: { readAt: now },
      });
      return { recipientId: existing.id, acknowledged: true };
    });
  }
}
