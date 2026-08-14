import { prisma } from '@/config/app.config.js';
import { randomUUID } from 'node:crypto';
import { getConfigDefinition } from '@/config/edusphere/config.registry.js';
import {
  mediaAssetSelect,
  resolveOwnedMediaAsset,
  vaultBackedUrl,
} from '@/domain/media/mediaVaultAsset.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { RESPONSE_ACTIVITY_TYPES } from '@/domain/resources/activityPolicy.js';
import {
  buildNotificationAudience,
  STUDENT_NOTIFICATION_EVENTS,
} from '@/domain/notifications/notificationAudience.js';

const identityFor = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
  permissions: actor?.permissions ?? [],
});

const assertTenantIdentity = (actor) => {
  const identity = identityFor(actor);
  if (!identity.userId || !identity.schoolId || identity.kind === 'SYSTEM_ADMIN') {
    throw new CustomError('A school tenant context is required', 403);
  }
  return identity;
};

const activeWindow = (at = new Date()) => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: at } }] },
    { OR: [{ endsOn: null }, { endsOn: { gt: at } }] },
  ],
});

const getTeacherProfile = (tx, identity) =>
  tx.teacherProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { kind: 'TEACHER', status: 'ACTIVE' },
    },
    select: { id: true },
  });

const getAuthorizedClasses = async (tx, teacherId, at = new Date()) => {
  const [assignments, mappings] = await Promise.all([
    tx.teacherAssignment.findMany({
      where: { teacherId, ...activeWindow(at), classSection: { isActive: true } },
      select: { classSectionId: true, role: true },
    }),
    tx.subjectTeacherMapping.findMany({
      where: {
        teacherId,
        ...activeWindow(at),
        classSubject: { classSection: { isActive: true } },
      },
      select: {
        classSubjectId: true,
        classSubject: { select: { classSectionId: true } },
      },
    }),
  ]);
  return {
    classTeacherIds: new Set(
      assignments
        .filter(({ role }) => ['CLASS_TEACHER', 'CO_TEACHER'].includes(role))
        .map(({ classSectionId }) => classSectionId),
    ),
    classIds: new Set([
      ...assignments.map(({ classSectionId }) => classSectionId),
      ...mappings.map(({ classSubject }) => classSubject.classSectionId),
    ]),
    classSubjectIds: new Set(mappings.map(({ classSubjectId }) => classSubjectId)),
  };
};

const assertClassSubjectAuthority = async (
  tx,
  schoolId,
  classSectionId,
  classSubjectId,
  authority,
) => {
  if (!authority.classIds.has(classSectionId)) {
    throw new CustomError('Teacher is not assigned to this class', 403);
  }
  if (!classSubjectId) return;
  const classSubject = await tx.classSubject.findFirst({
    where: { id: classSubjectId, classSectionId, classSection: { schoolId } },
    select: { id: true },
  });
  if (!classSubject) throw new CustomError('Class subject not found in this class', 400);
  if (
    !authority.classTeacherIds.has(classSectionId) &&
    !authority.classSubjectIds.has(classSubjectId)
  ) {
    throw new CustomError('Teacher is not mapped to this class subject', 403);
  }
};

const resolveAudience = async (tx, schoolId, classIds, individualUserIds = null) => {
  const enrollments = await tx.studentEnrollment.findMany({
    where: {
      classSectionId: { in: classIds },
      isCurrent: true,
      student: {
        schoolId,
        user: {
          schoolId,
          kind: 'STUDENT',
          status: 'ACTIVE',
          ...(individualUserIds ? { id: { in: individualUserIds } } : {}),
        },
      },
    },
    select: { studentId: true, student: { select: { userId: true } } },
  });
  if (
    individualUserIds &&
    new Set(enrollments.map(({ student }) => student.userId)).size !== individualUserIds.length
  ) {
    throw new CustomError('Every student target must be active and enrolled in this class', 400);
  }
  return [...new Set(enrollments.map(({ studentId }) => studentId))];
};

const attachmentAssetRelation = { select: mediaAssetSelect };
const toSubmission = ({ attachmentAsset, ...submission }) => ({
  ...submission,
  attachmentUrl: vaultBackedUrl(submission.attachmentUrl, attachmentAsset),
  attachment: attachmentAsset ?? null,
});
const createPollOptions = (labels = []) =>
  labels.map((label) => Object.freeze({ id: randomUUID(), label }));
const readPollOptions = (value) =>
  Array.isArray(value)
    ? value.filter(
        (option) =>
          option &&
          typeof option.id === 'string' &&
          typeof option.label === 'string' &&
          option.id.length <= 80,
      )
    : [];
const toResource = ({ attachmentAsset, ...resource }) => ({
  ...resource,
  attachmentUrl: vaultBackedUrl(resource.attachmentUrl, attachmentAsset),
  attachment: attachmentAsset ?? null,
});

const teacherResourceSelect = {
  id: true,
  schoolId: true,
  teacherUserId: true,
  classSectionId: true,
  classSubjectId: true,
  type: true,
  targetType: true,
  title: true,
  body: true,
  pollOptions: true,
  attachmentUrl: true,
  attachmentAsset: attachmentAssetRelation,
  deadline: true,
  archived: true,
  createdAt: true,
  updatedAt: true,
  classSection: { select: { id: true, displayName: true } },
  classSubject: {
    select: { id: true, subject: { select: { id: true, name: true, code: true } } },
  },
  _count: { select: { audiences: true, acknowledgements: true, submissions: true } },
};

const studentResourceSelect = (studentId) => ({
  id: true,
  type: true,
  targetType: true,
  title: true,
  body: true,
  pollOptions: true,
  attachmentUrl: true,
  attachmentAsset: attachmentAssetRelation,
  deadline: true,
  archived: true,
  createdAt: true,
  updatedAt: true,
  creator: { select: { id: true, fullName: true } },
  classSection: { select: { id: true, displayName: true } },
  classSubject: {
    select: { id: true, subject: { select: { id: true, name: true, code: true } } },
  },
  acknowledgements: {
    where: { studentId },
    take: 1,
    select: { acknowledgedAt: true },
  },
  submissions: {
    where: { studentId },
    take: 1,
    select: {
      id: true,
      status: true,
      response: true,
      attachmentUrl: true,
      attachmentAsset: attachmentAssetRelation,
      submittedAt: true,
      reviewedAt: true,
      feedback: true,
      pollOptionId: true,
    },
  },
});

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const configNumber = async (tx, schoolId, key) => {
  const [schoolRow, platformRow] = await Promise.all([
    tx.configValue.findFirst({ where: { schoolId, key }, select: { value: true } }),
    tx.configValue.findFirst({ where: { schoolId: null, key }, select: { value: true } }),
  ]);
  return Number(schoolRow?.value ?? platformRow?.value ?? getConfigDefinition(key).defaultValue);
};

const currentOpenCycleId = async (tx, schoolId, studentId, now) => {
  const enrollment = await tx.studentEnrollment.findFirst({
    where: { studentId, isCurrent: true },
    select: { academicYearId: true },
  });
  if (!enrollment) return null;
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const cycle = await tx.growthCycle.findFirst({
    where: {
      schoolId,
      academicYearId: enrollment.academicYearId,
      status: 'OPEN',
      startsOn: { lte: day },
      endsOn: { gte: day },
    },
    select: { id: true },
  });
  return cycle?.id ?? null;
};

const auditMutation = (tx, { schoolId, actorUserId, action, entityType, entityId, after }) =>
  tx.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action,
      entityType,
      entityId,
      after,
      metadata: { source: 'teacher-resource-workflow' },
    },
  });

export class ResourceService {
  static async list(query, actor) {
    const identity = assertTenantIdentity(actor);
    const whereState = query.state === 'ALL' ? {} : { archived: query.state === 'ARCHIVED' };
    if (identity.kind === 'TEACHER') {
      const where = {
        schoolId: identity.schoolId,
        teacherUserId: identity.userId,
        ...(query.type ? { type: query.type } : {}),
        ...whereState,
      };
      const skip = (query.page - 1) * query.limit;
      const [items, total] = await prisma.$transaction([
        prisma.resource.findMany({
          where,
          skip,
          take: query.limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: teacherResourceSelect,
        }),
        prisma.resource.count({ where }),
      ]);
      return {
        visibility: 'OWN_CREATED',
        items: items.map(toResource),
        pagination: pagination({
          page: query.page,
          limit: query.limit,
          total,
          count: items.length,
        }),
      };
    }
    if (identity.kind !== 'STUDENT') {
      throw new CustomError('Resources are available only to teachers and students', 403);
    }
    const student = await prisma.studentProfile.findFirst({
      where: { userId: identity.userId, schoolId: identity.schoolId },
      select: { id: true },
    });
    if (!student) throw new CustomError('Student profile is unavailable', 403);
    const where = {
      schoolId: identity.schoolId,
      audiences: { some: { studentId: student.id } },
      ...(query.type ? { type: query.type } : {}),
      ...whereState,
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.resource.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: studentResourceSelect(student.id),
      }),
      prisma.resource.count({ where }),
    ]);
    return {
      visibility: 'OWN_ASSIGNED',
      items: items.map(({ acknowledgements, submissions, ...item }) => ({
        ...toResource(item),
        acknowledgedAt: acknowledgements[0]?.acknowledgedAt ?? null,
        submission: submissions[0] ? toSubmission(submissions[0]) : null,
      })),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async listHomeworkSubmissions(resourceId, query, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'TEACHER' || !identity.permissions.includes('resources:manage')) {
      throw new CustomError('Teacher resource access is required', 403);
    }
    const resource = await prisma.resource.findFirst({
      where: {
        id: resourceId,
        schoolId: identity.schoolId,
        teacherUserId: identity.userId,
        type: { in: RESPONSE_ACTIVITY_TYPES },
      },
      select: {
        id: true,
        title: true,
        deadline: true,
        archived: true,
        classSection: { select: { id: true, displayName: true } },
        pollOptions: true,
      },
    });
    if (!resource) throw new CustomError('Response-based learning activity not found', 404);

    const submissionScope =
      query.status === 'PENDING'
        ? { homeworkSubmissions: { none: { resourceId: resource.id } } }
        : query.status === 'ALL'
          ? {}
          : {
              homeworkSubmissions: {
                some: { resourceId: resource.id, status: query.status },
              },
            };
    const where = {
      schoolId: identity.schoolId,
      resourceAudiences: { some: { resourceId: resource.id } },
      ...submissionScope,
    };
    const skip = (query.page - 1) * query.limit;
    const [students, total] = await prisma.$transaction([
      prisma.studentProfile.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ user: { fullName: 'asc' } }, { id: 'asc' }],
        select: {
          id: true,
          userId: true,
          admissionNo: true,
          rollNo: true,
          user: { select: { fullName: true, status: true } },
          homeworkSubmissions: {
            where: { resourceId: resource.id },
            take: 1,
            select: {
              id: true,
              status: true,
              response: true,
              attachmentUrl: true,
              attachmentAsset: attachmentAssetRelation,
              submittedAt: true,
              reviewedAt: true,
              feedback: true,
              pollOptionId: true,
            },
          },
        },
      }),
      prisma.studentProfile.count({ where }),
    ]);
    const pollOptions = readPollOptions(resource.pollOptions);
    const pollCounts =
      pollOptions.length > 0
        ? await prisma.homeworkSubmission.groupBy({
            by: ['pollOptionId'],
            where: { resourceId: resource.id, pollOptionId: { not: null } },
            _count: { _all: true },
          })
        : [];
    const pollTotal = pollCounts.reduce((sum, row) => sum + row._count._all, 0);
    return {
      resource,
      items: students.map(({ homeworkSubmissions, ...student }) => ({
        student,
        status: homeworkSubmissions[0]?.status ?? 'PENDING',
        submission: homeworkSubmissions[0] ? toSubmission(homeworkSubmissions[0]) : null,
      })),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: students.length,
      }),
      pollResults: pollOptions.map((option) => {
        const count = pollCounts.find((row) => row.pollOptionId === option.id)?._count._all ?? 0;
        return {
          ...option,
          count,
          percentage: pollTotal ? Number(((count / pollTotal) * 100).toFixed(2)) : 0,
        };
      }),
    };
  }

  static async create(input, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'TEACHER' || !identity.permissions.includes('resources:manage')) {
      throw new CustomError('Mapped teacher resource access is required', 403);
    }
    const now = new Date();
    if (input.deadline && new Date(input.deadline) <= now) {
      throw new CustomError('Learning activity deadline must be in the future', 400);
    }
    return prisma.$transaction(async (tx) => {
      const teacher = await getTeacherProfile(tx, identity);
      if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);
      const authority = await getAuthorizedClasses(tx, teacher.id, now);
      let classIds;
      if (input.targetType === 'ALL_MY_CLASSES') {
        if (input.classSubjectId) {
          throw new CustomError('All-my-classes resources cannot target one class subject', 400);
        }
        classIds = [...authority.classIds];
        if (classIds.length === 0)
          throw new CustomError('Teacher has no active class assignments', 409);
      } else {
        await assertClassSubjectAuthority(
          tx,
          identity.schoolId,
          input.classSectionId,
          input.classSubjectId,
          authority,
        );
        classIds = [input.classSectionId];
      }
      const audienceStudentIds = await resolveAudience(
        tx,
        identity.schoolId,
        classIds,
        input.targetType === 'INDIVIDUAL_STUDENTS' ? input.studentUserIds : null,
      );
      if (audienceStudentIds.length === 0) {
        throw new CustomError('The selected audience has no active students', 409);
      }
      await resolveOwnedMediaAsset(tx, {
        schoolId: identity.schoolId,
        userId: identity.userId,
        assetId: input.attachmentAssetId,
      });
      const created = await tx.resource.create({
        data: {
          schoolId: identity.schoolId,
          teacherUserId: identity.userId,
          classSectionId: input.targetType === 'ALL_MY_CLASSES' ? null : input.classSectionId,
          classSubjectId: input.classSubjectId ?? null,
          type: input.type,
          targetType: input.targetType,
          title: input.title,
          body: input.body ?? null,
          pollOptions: input.type === 'POLL' ? createPollOptions(input.pollOptions) : [],
          attachmentAssetId: input.attachmentAssetId ?? null,
          attachmentUrl: input.externalUrl ?? null,
          deadline: input.deadline ? new Date(input.deadline) : null,
          audiences: {
            create: audienceStudentIds.map((studentId) => ({ studentId })),
          },
        },
        select: teacherResourceSelect,
      });
      await auditMutation(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'CREATE',
        entityType: 'Resource',
        entityId: created.id,
        after: {
          id: created.id,
          type: created.type,
          targetType: created.targetType,
          classSectionId: created.classSectionId,
          classSubjectId: created.classSubjectId,
          audienceCount: audienceStudentIds.length,
          deadline: created.deadline,
        },
      });
      await tx.notification.create({
        data: {
          schoolId: identity.schoolId,
          category: 'ACADEMIC',
          title: `New learning activity: ${created.title}`.slice(0, 180),
          body: created.deadline
            ? `A new learning activity is available. Submit it before ${created.deadline.toISOString()}.`
            : 'A new learning activity is available in your Resources feed.',
          sourceType: STUDENT_NOTIFICATION_EVENTS.RESOURCE_ASSIGNED,
          sourceId: created.id,
          audienceSize: audienceStudentIds.length,
          ...buildNotificationAudience(
            input.targetType === 'INDIVIDUAL_STUDENTS'
              ? { studentIds: audienceStudentIds }
              : { classSectionIds: classIds },
          ),
        },
      });
      return toResource(created);
    });
  }

  static async archive(resourceId, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'TEACHER') throw new CustomError('Teacher access is required', 403);
    return prisma.$transaction(async (tx) => {
      const existing = await tx.resource.findFirst({
        where: { id: resourceId, schoolId: identity.schoolId, teacherUserId: identity.userId },
        select: { id: true, archived: true },
      });
      if (!existing) throw new CustomError('Resource not found', 404);
      if (!existing.archived) {
        await tx.resource.update({ where: { id: existing.id }, data: { archived: true } });
        await auditMutation(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'UPDATE',
          entityType: 'Resource',
          entityId: existing.id,
          after: { id: existing.id, archived: true },
        });
      }
      return { resourceId: existing.id, archived: true };
    });
  }

  static async acknowledge(resourceId, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'STUDENT') throw new CustomError('Student access is required', 403);
    return prisma.$transaction(async (tx) => {
      const student = await tx.studentProfile.findFirst({
        where: { userId: identity.userId, schoolId: identity.schoolId },
        select: { id: true },
      });
      if (!student) throw new CustomError('Student profile is unavailable', 403);
      const resource = await tx.resource.findFirst({
        where: {
          id: resourceId,
          schoolId: identity.schoolId,
          type: { notIn: RESPONSE_ACTIVITY_TYPES },
          audiences: { some: { studentId: student.id } },
        },
        select: { id: true },
      });
      if (!resource) throw new CustomError('Resource not found for this student', 404);
      const existing = await tx.resourceAcknowledgement.findUnique({
        where: { resourceId_studentId: { resourceId: resource.id, studentId: student.id } },
      });
      if (existing) return { acknowledgement: existing, idempotentReplay: true };
      const acknowledgement = await tx.resourceAcknowledgement.create({
        data: { resourceId: resource.id, studentId: student.id },
      });
      await tx.activityEvent.create({
        data: {
          schoolId: identity.schoolId,
          studentId: student.id,
          cycleId: await currentOpenCycleId(tx, identity.schoolId, student.id, new Date()),
          type: 'RESOURCE_ACKNOWLEDGED',
          sourceType: 'RESOURCE',
          sourceId: resource.id,
          participationUnits: 1,
        },
      });
      return { acknowledgement, idempotentReplay: false };
    });
  }

  static async submitHomework(resourceId, input, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'STUDENT') throw new CustomError('Student access is required', 403);
    return prisma.$transaction(async (tx) => {
      const student = await tx.studentProfile.findFirst({
        where: { userId: identity.userId, schoolId: identity.schoolId },
        select: { id: true },
      });
      if (!student) throw new CustomError('Student profile is unavailable', 403);
      const resource = await tx.resource.findFirst({
        where: {
          id: resourceId,
          schoolId: identity.schoolId,
          type: { in: RESPONSE_ACTIVITY_TYPES },
          archived: false,
          audiences: { some: { studentId: student.id } },
        },
        select: { id: true, type: true, deadline: true, pollOptions: true },
      });
      if (!resource) throw new CustomError('Learning activity not found for this student', 404);
      const existing = await tx.homeworkSubmission.findUnique({
        where: { resourceId_studentId: { resourceId: resource.id, studentId: student.id } },
        include: { attachmentAsset: attachmentAssetRelation },
      });
      if (existing) return { submission: toSubmission(existing), idempotentReplay: true };
      const pollOptions = readPollOptions(resource.pollOptions);
      if (resource.type === 'POLL') {
        if (
          !input.pollOptionId ||
          !pollOptions.some((option) => option.id === input.pollOptionId)
        ) {
          throw new CustomError('Select one valid poll option', 400);
        }
        if (input.response || input.attachmentAssetId) {
          throw new CustomError('Poll submissions accept one option only', 400);
        }
      } else if (input.pollOptionId) {
        throw new CustomError('Poll options are accepted only for Poll activities', 400);
      }
      await resolveOwnedMediaAsset(tx, {
        schoolId: identity.schoolId,
        userId: identity.userId,
        assetId: input.attachmentAssetId,
      });
      const now = new Date();
      const submission = await tx.homeworkSubmission.create({
        data: {
          resourceId: resource.id,
          studentId: student.id,
          response: input.response ?? null,
          pollOptionId: input.pollOptionId ?? null,
          attachmentAssetId: input.attachmentAssetId ?? null,
          status: resource.deadline && now > resource.deadline ? 'LATE' : 'SUBMITTED',
          submittedAt: now,
        },
        include: { attachmentAsset: attachmentAssetRelation },
      });
      await tx.activityEvent.create({
        data: {
          schoolId: identity.schoolId,
          studentId: student.id,
          cycleId: await currentOpenCycleId(tx, identity.schoolId, student.id, now),
          type: 'HOMEWORK_SUBMITTED',
          sourceType: 'RESOURCE',
          sourceId: resource.id,
          participationUnits: 1,
        },
      });
      return { submission: toSubmission(submission), idempotentReplay: false };
    });
  }

  static async reviewHomework(resourceId, submissionId, input, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'TEACHER') throw new CustomError('Teacher access is required', 403);
    return prisma.$transaction(async (tx) => {
      const submission = await tx.homeworkSubmission.findFirst({
        where: {
          id: submissionId,
          resourceId,
          resource: {
            schoolId: identity.schoolId,
            teacherUserId: identity.userId,
            type: { in: RESPONSE_ACTIVITY_TYPES },
          },
        },
        select: { id: true },
      });
      if (!submission) throw new CustomError('Learning activity response not found', 404);
      const reviewed = await tx.homeworkSubmission.update({
        where: { id: submission.id },
        data: { status: 'REVIEWED', reviewedAt: new Date(), feedback: input.feedback ?? null },
      });
      await auditMutation(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'UPDATE',
        entityType: 'HomeworkSubmission',
        entityId: reviewed.id,
        after: {
          id: reviewed.id,
          resourceId,
          status: reviewed.status,
          reviewedAt: reviewed.reviewedAt,
        },
      });
      return reviewed;
    });
  }

  static async sendReminder(resourceId, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'TEACHER') throw new CustomError('Teacher access is required', 403);
    const existing = await prisma.notification.findFirst({
      where: { schoolId: identity.schoolId, sourceType: 'RESOURCE_REMINDER', sourceId: resourceId },
      select: { id: true, _count: { select: { recipients: true } } },
    });
    if (existing) {
      return {
        notificationId: existing.id,
        recipientCount: existing._count.recipients,
        idempotentReplay: true,
      };
    }
    try {
      return await prisma.$transaction(async (tx) => {
        const resource = await tx.resource.findFirst({
          where: {
            id: resourceId,
            schoolId: identity.schoolId,
            teacherUserId: identity.userId,
            archived: false,
          },
          select: {
            id: true,
            type: true,
            title: true,
            createdAt: true,
            audiences: { where: { studentId: { not: null } }, select: { studentId: true } },
            acknowledgements: { select: { studentId: true } },
            submissions: { select: { studentId: true } },
          },
        });
        if (!resource) throw new CustomError('Resource not found', 404);
        const [windowHours, threshold] = await Promise.all([
          configNumber(tx, identity.schoolId, 'resources.acknowledgement.reminderWindowHours'),
          configNumber(tx, identity.schoolId, 'resources.acknowledgement.reminderThresholdPercent'),
        ]);
        if (Date.now() - resource.createdAt.getTime() < windowHours * 60 * 60 * 1000) {
          throw new CustomError('Reminder is not eligible until the configured window passes', 409);
        }
        const audienceIds = [...new Set(resource.audiences.map(({ studentId }) => studentId))];
        const completedIds = new Set(
          (RESPONSE_ACTIVITY_TYPES.includes(resource.type)
            ? resource.submissions
            : resource.acknowledgements
          ).map(({ studentId }) => studentId),
        );
        const completionPercent =
          audienceIds.length === 0 ? 100 : (completedIds.size / audienceIds.length) * 100;
        if (completionPercent >= threshold) {
          throw new CustomError('Completion is at or above the reminder threshold', 409);
        }
        const unreadIds = audienceIds.filter((studentId) => !completedIds.has(studentId));
        if (unreadIds.length === 0) throw new CustomError('No unread recipients remain', 409);
        const notification = await tx.notification.create({
          data: {
            schoolId: identity.schoolId,
            category: 'ACADEMIC',
            title: `Reminder: ${resource.title}`,
            body: RESPONSE_ACTIVITY_TYPES.includes(resource.type)
              ? 'A learning activity response is still pending.'
              : 'A learning activity acknowledgement is still pending.',
            sourceType: 'RESOURCE_REMINDER',
            sourceId: resource.id,
            recipients: { create: unreadIds.map((studentId) => ({ studentId })) },
          },
        });
        await auditMutation(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'CREATE',
          entityType: 'ResourceReminder',
          entityId: notification.id,
          after: {
            resourceId: resource.id,
            recipientCount: unreadIds.length,
            completionPercent: Number(completionPercent.toFixed(2)),
          },
        });
        return {
          notificationId: notification.id,
          recipientCount: unreadIds.length,
          idempotentReplay: false,
        };
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        const replay = await prisma.notification.findFirst({
          where: {
            schoolId: identity.schoolId,
            sourceType: 'RESOURCE_REMINDER',
            sourceId: resourceId,
          },
          select: { id: true, _count: { select: { recipients: true } } },
        });
        if (replay) {
          return {
            notificationId: replay.id,
            recipientCount: replay._count.recipients,
            idempotentReplay: true,
          };
        }
      }
      throw error;
    }
  }
}
