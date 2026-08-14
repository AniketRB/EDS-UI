import crypto from 'node:crypto';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { prisma } from '@/config/app.config.js';
import { getConfigDefinition } from '@/config/edusphere/config.registry.js';
import { DOMAIN_EVENT_AUDIENCES } from '@/domain/events/domainEvent.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { STUDENT_NOTIFICATION_EVENTS } from '@/domain/notifications/notificationAudience.js';
import { DomainEventService } from '@/services/core/DomainEvent.service.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MODERATION_WINDOW_HOURS = 48;
const NEUTRAL_ARCHIVE_DAYS = 7;
const MINIMUM_GRADE_KEY = 'echo.participation.minimumGrade';
const MAX_DAILY_SUBMISSIONS_KEY = 'echo.participation.maxSubmissionsPerDay';
const SUBMISSION_POINTS_KEY = 'echo.points.submission';
const CLASS_PROMOTION_POINTS_KEY = 'echo.points.classWallPromotion';
const SCHOOL_PROMOTION_POINTS_KEY = 'echo.points.schoolWallPromotion';
const ECHO_POLICY_KEYS = Object.freeze([
  MINIMUM_GRADE_KEY,
  MAX_DAILY_SUBMISSIONS_KEY,
  SUBMISSION_POINTS_KEY,
  CLASS_PROMOTION_POINTS_KEY,
  SCHOOL_PROMOTION_POINTS_KEY,
]);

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

const assertFeatureEnabled = async (client, schoolId) => {
  const feature = await client.featureFlag.findUnique({
    where: { schoolId_key: { schoolId, key: 'echo.enabled' } },
    select: { enabled: true },
  });
  if (!feature?.enabled) throw new CustomError('Echo is not enabled for this school', 409);
};

const assertWallFeatureEnabled = async (client, schoolId, key, label) => {
  const feature = await client.featureFlag.findUnique({
    where: { schoolId_key: { schoolId, key } },
    select: { enabled: true },
  });
  if (!feature?.enabled) throw new CustomError(`${label} is not enabled for this school`, 404);
};

const resolveEchoNumberConfigs = async (client, schoolId, keys) => {
  const rows = await client.configValue.findMany({
    where: {
      key: { in: keys },
      OR: [
        { schoolId, scope: 'SCHOOL' },
        { schoolId: null, scope: 'PLATFORM' },
      ],
    },
    select: { key: true, value: true, schoolId: true },
  });
  const schoolRows = new Map(
    rows.filter((row) => row.schoolId === schoolId).map((row) => [row.key, row.value]),
  );
  const platformRows = new Map(
    rows.filter((row) => row.schoolId === null).map((row) => [row.key, row.value]),
  );
  return Object.fromEntries(
    keys.map((key) => {
      const configDefinition = getConfigDefinition(key);
      const value = Number(
        schoolRows.get(key) ?? platformRows.get(key) ?? configDefinition?.defaultValue,
      );
      if (!configDefinition || !configDefinition.validate(value)) {
        throw new CustomError(`Invalid Echo config: ${key}`, 409);
      }
      return [key, value];
    }),
  );
};

export const resolveEchoMinimumParticipationGrade = async (client, schoolId) => {
  const values = await resolveEchoNumberConfigs(client, schoolId, [MINIMUM_GRADE_KEY]);
  return values[MINIMUM_GRADE_KEY];
};

export const resolveEchoPolicy = async (client, schoolId) => {
  const [values, school] = await Promise.all([
    resolveEchoNumberConfigs(client, schoolId, ECHO_POLICY_KEYS),
    client.school.findUnique({ where: { id: schoolId }, select: { timezone: true } }),
  ]);
  if (!school) throw new CustomError('School not found', 404);
  return {
    minimumGrade: values[MINIMUM_GRADE_KEY],
    maxSubmissionsPerDay: values[MAX_DAILY_SUBMISSIONS_KEY],
    submissionPoints: values[SUBMISSION_POINTS_KEY],
    classPromotionPoints: values[CLASS_PROMOTION_POINTS_KEY],
    schoolPromotionPoints: values[SCHOOL_PROMOTION_POINTS_KEY],
    timezone: school.timezone || 'UTC',
  };
};

const addIsoDays = (isoDate, days) => {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
};

const schoolDayWindow = (at, timezone) => {
  const localDate = formatInTimeZone(at, timezone, 'yyyy-MM-dd');
  return {
    localDate,
    startsAt: fromZonedTime(`${localDate}T00:00:00`, timezone),
    endsAt: fromZonedTime(`${addIsoDays(localDate, 1)}T00:00:00`, timezone),
  };
};

const normalizeKey = (value) => String(value ?? '').trim();
const requestHash = (input) =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify({ text: input.text }))
    .digest('hex');

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const activeAt = (at = new Date()) => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: at } }] },
    { OR: [{ endsOn: null }, { endsOn: { gte: at } }] },
  ],
});

const ownEchoSelect = {
  id: true,
  text: true,
  category: true,
  status: true,
  conductBonus: true,
  createdAt: true,
  moderatedAt: true,
  classSection: { select: { id: true, displayName: true } },
  remarks: {
    take: 1,
    select: {
      text: true,
      createdAt: true,
      teacher: { select: { id: true, fullName: true } },
    },
  },
};

const toOwnEcho = (echo, now = new Date()) => {
  const archivedIsOld =
    echo.status === 'ARCHIVED' &&
    now.getTime() - echo.createdAt.getTime() >= NEUTRAL_ARCHIVE_DAYS * DAY_MS;
  const displayStatus =
    echo.status === 'PENDING' || (echo.status === 'ARCHIVED' && !archivedIsOld)
      ? 'UNDER_REVIEW'
      : echo.status === 'ARCHIVED'
        ? 'NOT_FEATURED'
        : echo.status === 'ACKNOWLEDGED'
          ? 'ACKNOWLEDGED'
          : 'PUBLISHED';
  return {
    id: echo.id,
    text: echo.text,
    category: echo.category,
    displayStatus,
    conductBonus: echo.conductBonus,
    createdAt: echo.createdAt,
    moderatedAt: echo.moderatedAt,
    classSection: echo.classSection,
    remark: echo.remarks[0] ?? null,
  };
};

const feedSelect = {
  id: true,
  text: true,
  category: true,
  status: true,
  conductBonus: true,
  createdAt: true,
  moderatedAt: true,
  student: {
    select: {
      id: true,
      user: { select: { id: true, fullName: true, avatarUrl: true } },
    },
  },
  classSection: { select: { id: true, displayName: true } },
  remarks: {
    take: 1,
    select: {
      text: true,
      createdAt: true,
      teacher: { select: { id: true, fullName: true } },
    },
  },
};

const moderationSelect = {
  id: true,
  text: true,
  category: true,
  status: true,
  archiveReason: true,
  moderationRemark: true,
  conductBonus: true,
  schoolWideVisible: true,
  createdAt: true,
  moderatedAt: true,
  moderatedByUserId: true,
  student: {
    select: {
      id: true,
      userId: true,
      admissionNo: true,
      user: { select: { fullName: true, avatarUrl: true } },
    },
  },
  classSection: { select: { id: true, displayName: true } },
  remarks: {
    take: 1,
    select: {
      id: true,
      text: true,
      points: true,
      createdAt: true,
      teacher: { select: { id: true, fullName: true } },
    },
  },
};

const currentStudentEnrollment = async (client, identity, configuredMinimumGrade = null) => {
  const [student, minimumGrade] = await Promise.all([
    client.studentProfile.findFirst({
      where: {
        userId: identity.userId,
        schoolId: identity.schoolId,
        user: { kind: 'STUDENT', status: 'ACTIVE' },
      },
      select: {
        id: true,
        enrollments: {
          where: { isCurrent: true },
          take: 1,
          select: {
            academicYearId: true,
            classSectionId: true,
            classSection: {
              select: {
                schoolId: true,
                isActive: true,
                gradeLevel: { select: { gradeNumber: true } },
              },
            },
          },
        },
      },
    }),
    configuredMinimumGrade === null
      ? resolveEchoMinimumParticipationGrade(client, identity.schoolId)
      : configuredMinimumGrade,
  ]);
  const enrollment = student?.enrollments[0];
  if (
    !student ||
    !enrollment ||
    enrollment.classSection.schoolId !== identity.schoolId ||
    !enrollment.classSection.isActive
  ) {
    throw new CustomError('A current active class enrollment is required', 403);
  }
  if (enrollment.classSection.gradeLevel.gradeNumber < minimumGrade) {
    throw new CustomError(`Echo is available from Grade ${minimumGrade} onward`, 403);
  }
  return { studentId: student.id, ...enrollment };
};

const assignedClassTeacher = async (client, identity, classSectionId, at = new Date()) => {
  const teacher = await client.teacherProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { kind: 'TEACHER', status: 'ACTIVE' },
    },
    select: { id: true },
  });
  if (!teacher) throw new CustomError('Class Teacher access is required', 403);
  const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  const assignment = await client.teacherAssignment.findFirst({
    where: {
      teacherId: teacher.id,
      classSectionId,
      role: 'CLASS_TEACHER',
      classSection: { schoolId: identity.schoolId, isActive: true },
      ...activeAt(day),
    },
    select: { id: true },
  });
  if (!assignment) throw new CustomError('Only the current Class Teacher can moderate Echo', 403);
  return teacher;
};

const associatedTeacherClassIds = async (client, identity, at = new Date()) => {
  const teacher = await client.teacherProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { kind: 'TEACHER', status: 'ACTIVE' },
    },
    select: { id: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);
  const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  const assignments = await client.teacherAssignment.findMany({
    where: {
      teacherId: teacher.id,
      classSection: { schoolId: identity.schoolId, isActive: true },
      ...activeAt(day),
    },
    distinct: ['classSectionId'],
    select: { classSectionId: true },
  });
  return assignments.map(({ classSectionId }) => classSectionId);
};

const assertSchoolEchoPublisher = (identity) => {
  if (
    !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind) ||
    !identity.permissions.includes('echo:moderate')
  ) {
    throw new CustomError(
      'Principal or School Admin approval is required for the school wall',
      403,
    );
  }
};

const toModerationEcho = (echo) => {
  const { remarks, student, ...safeEcho } = echo;
  const { enrollments: _enrollments, ...safeStudent } = student;
  return {
    ...safeEcho,
    student: safeStudent,
    remark: remarks[0] ?? null,
  };
};

const currentOpenCycleId = async (client, schoolId, academicYearId, at = new Date()) => {
  const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  const cycle = await client.growthCycle.findFirst({
    where: {
      schoolId,
      academicYearId,
      status: 'OPEN',
      startsOn: { lte: day },
      endsOn: { gte: day },
    },
    select: { id: true },
  });
  return cycle?.id ?? null;
};

const assertModerationReplay = (echo, input) => {
  const matches =
    (input.action === 'PROMOTE_TO_WALL' && ['APPROVED', 'FEATURED'].includes(echo.status)) ||
    (input.action === 'ARCHIVE' &&
      echo.status === 'ARCHIVED' &&
      echo.archiveReason === input.reason &&
      echo.moderationRemark === input.remark);
  if (!matches) throw new CustomError('Echo was already moderated with another outcome', 409);
};

const auditEcho = (client, { schoolId, actorUserId, action, echo, after, source }) =>
  client.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action,
      entityType: 'Echo',
      entityId: echo.id,
      after,
      metadata: { source },
    },
  });

const appendEchoEvent = (
  client,
  { schoolId, audience, audienceUserId, eventType, action, echoId },
) =>
  DomainEventService.append(client, {
    schoolId,
    audience,
    audienceUserId,
    eventType,
    domain: 'echo',
    action,
    aggregateType: 'Echo',
    aggregateId: echoId,
  });

const currentClassTeacherUserIds = async (client, classSectionId, at = new Date()) => {
  const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  const assignments = await client.teacherAssignment.findMany({
    where: {
      classSectionId,
      role: 'CLASS_TEACHER',
      classSection: { isActive: true },
      teacher: { user: { status: 'ACTIVE', kind: 'TEACHER' } },
      ...activeAt(day),
    },
    select: { teacher: { select: { userId: true } } },
  });
  return [...new Set(assignments.map(({ teacher }) => teacher.userId))];
};

const activeSchoolLeaderUserIds = async (client, schoolId) => {
  const leaders = await client.user.findMany({
    where: {
      schoolId,
      status: 'ACTIVE',
      kind: { in: ['PRINCIPAL', 'SCHOOL_ADMIN'] },
    },
    select: { id: true },
  });
  return leaders.map(({ id }) => id);
};

const findSubmissionReplay = async (identity, idempotencyKey, expectedHash) => {
  const existing = await prisma.echo.findFirst({
    where: {
      student: { userId: identity.userId, schoolId: identity.schoolId },
      idempotencyKey,
    },
    select: { ...ownEchoSelect, requestHash: true },
  });
  if (!existing) return null;
  if (existing.requestHash !== expectedHash) {
    throw new CustomError('Idempotency-Key was already used for another Echo', 409);
  }
  const { requestHash: _requestHash, ...echo } = existing;
  return { echo: toOwnEcho(echo), idempotentReplay: true };
};

export class EchoService {
  static async listFeed(query, actor) {
    const identity = assertTenantIdentity(actor);
    await assertFeatureEnabled(prisma, identity.schoolId);
    const where = {
      classSection: { schoolId: identity.schoolId },
      status: { in: ['APPROVED', 'FEATURED'] },
      schoolWideVisible: true,
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.echo.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ moderatedAt: 'desc' }, { id: 'desc' }],
        select: feedSelect,
      }),
      prisma.echo.count({ where }),
    ]);
    return {
      items: items.map(({ remarks, ...echo }) => ({ ...echo, remark: remarks[0] ?? null })),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async listClassFeed(query, actor) {
    const identity = assertTenantIdentity(actor);
    await assertFeatureEnabled(prisma, identity.schoolId);
    let classIds;
    if (identity.kind === 'STUDENT' && identity.permissions.includes('echo:participate')) {
      const enrollment = await currentStudentEnrollment(prisma, identity);
      classIds = [enrollment.classSectionId];
    } else if (identity.kind === 'TEACHER' && identity.permissions.includes('echo:moderate')) {
      classIds = await associatedTeacherClassIds(prisma, identity);
    } else {
      throw new CustomError('Class Echo access is required', 403);
    }
    if (query.classSectionId && !classIds.includes(query.classSectionId)) {
      throw new CustomError('Associated class not found', 404);
    }
    const where = {
      classSectionId: {
        in: query.classSectionId ? [query.classSectionId] : classIds,
      },
      classSection: { schoolId: identity.schoolId },
      status: { in: ['APPROVED', 'FEATURED'] },
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.echo.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ moderatedAt: 'desc' }, { id: 'desc' }],
        select: feedSelect,
      }),
      prisma.echo.count({ where }),
    ]);
    return {
      items: items.map(({ remarks, ...echo }) => ({ ...echo, remark: remarks[0] ?? null })),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async listSchoolModeration(query, actor) {
    const identity = assertTenantIdentity(actor);
    assertSchoolEchoPublisher(identity);
    await assertFeatureEnabled(prisma, identity.schoolId);
    const where = {
      classSection: { schoolId: identity.schoolId },
      status: 'APPROVED',
      schoolWideVisible: false,
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.echo.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ moderatedAt: 'asc' }, { id: 'asc' }],
        select: moderationSelect,
      }),
      prisma.echo.count({ where }),
    ]);
    return {
      items: items.map((item) => ({ ...toModerationEcho(item), overdue: false })),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async publishSchool(echoId, actor) {
    const identity = assertTenantIdentity(actor);
    assertSchoolEchoPublisher(identity);
    await assertFeatureEnabled(prisma, identity.schoolId);
    await assertWallFeatureEnabled(prisma, identity.schoolId, 'schoolWall.enabled', 'School Wall');
    const policy = await resolveEchoPolicy(prisma, identity.schoolId);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`echo:${echoId}`}, 0))`;
      const existing = await tx.echo.findFirst({
        where: { id: echoId, classSection: { schoolId: identity.schoolId } },
        select: {
          ...moderationSelect,
          student: {
            select: {
              ...moderationSelect.student.select,
              enrollments: {
                where: { isCurrent: true },
                take: 1,
                select: { academicYearId: true },
              },
            },
          },
        },
      });
      if (!existing) throw new CustomError('Echo not found', 404);
      if (!['APPROVED', 'FEATURED'].includes(existing.status)) {
        throw new CustomError('Only a Class Teacher-approved Echo can reach the school wall', 409);
      }
      if (existing.schoolWideVisible) {
        return {
          echo: { ...toModerationEcho(existing), overdue: false },
          idempotentReplay: true,
        };
      }
      const publishedAt = new Date();
      const pointsAwarded = policy.schoolPromotionPoints;
      const published = await tx.echo.update({
        where: { id: existing.id },
        data: {
          schoolWideVisible: true,
          conductBonus: existing.conductBonus + pointsAwarded,
        },
        select: moderationSelect,
      });
      const academicYearId = existing.student.enrollments[0]?.academicYearId;
      const cycleId = academicYearId
        ? await currentOpenCycleId(tx, identity.schoolId, academicYearId, publishedAt)
        : null;
      await tx.activityEvent.create({
        data: {
          schoolId: identity.schoolId,
          studentId: existing.student.id,
          cycleId,
          type: 'ECHO_SCHOOL_PROMOTED',
          sourceType: 'ECHO_SCHOOL_WALL_PROMOTION',
          sourceId: published.id,
          points: pointsAwarded,
          metadata: { stage: 'SCHOOL_WALL' },
          createdAt: publishedAt,
        },
      });
      await tx.notification.create({
        data: {
          schoolId: identity.schoolId,
          category: 'SPARK_ECHO',
          title: 'Echo published school-wide',
          body: `Your class reflection is now visible on the School Echo wall and received +${pointsAwarded} points.`,
          sourceType: STUDENT_NOTIFICATION_EVENTS.ECHO_SCHOOL_WALL,
          sourceId: published.id,
          recipients: { create: { studentId: existing.student.id } },
        },
      });
      await auditEcho(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'APPROVE',
        echo: published,
        after: {
          id: published.id,
          classSectionId: published.classSection.id,
          status: published.status,
          conductBonus: published.conductBonus,
          pointsAwarded,
          schoolWideVisible: true,
        },
        source: 'school-leader-school-echo-approval',
      });
      await appendEchoEvent(tx, {
        schoolId: identity.schoolId,
        audience: DOMAIN_EVENT_AUDIENCES.SCHOOL,
        eventType: 'echo.school-feed.changed.v1',
        action: 'PUBLISH',
        echoId: published.id,
      });
      await appendEchoEvent(tx, {
        schoolId: identity.schoolId,
        audience: DOMAIN_EVENT_AUDIENCES.USER,
        audienceUserId: existing.student.userId,
        eventType: 'echo.student-status.changed.v1',
        action: 'PUBLISH',
        echoId: published.id,
      });
      return {
        echo: { ...toModerationEcho(published), overdue: false },
        idempotentReplay: false,
      };
    });
  }

  static async listOwn(query, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'STUDENT') throw new CustomError('Student Echo access is required', 403);
    await assertFeatureEnabled(prisma, identity.schoolId);
    const student = await prisma.studentProfile.findFirst({
      where: { userId: identity.userId, schoolId: identity.schoolId },
      select: { id: true },
    });
    if (!student) throw new CustomError('Student profile is unavailable', 403);
    const where = { studentId: student.id, classSection: { schoolId: identity.schoolId } };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.echo.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: ownEchoSelect,
      }),
      prisma.echo.count({ where }),
    ]);
    const now = new Date();
    return {
      items: items.map((item) => toOwnEcho(item, now)),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async submit(input, actor, rawIdempotencyKey) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'STUDENT' || !identity.permissions.includes('echo:participate')) {
      throw new CustomError('Student Echo participation is required', 403);
    }
    const idempotencyKey = normalizeKey(rawIdempotencyKey);
    if (!idempotencyKey || idempotencyKey.length > 160) {
      throw new CustomError('A valid Idempotency-Key header is required', 400);
    }
    const expectedHash = requestHash(input);
    await assertFeatureEnabled(prisma, identity.schoolId);
    const replay = await findSubmissionReplay(identity, idempotencyKey, expectedHash);
    if (replay) return replay;
    const policy = await resolveEchoPolicy(prisma, identity.schoolId);
    const submittedAt = new Date();
    const dayWindow = schoolDayWindow(submittedAt, policy.timezone);

    try {
      return await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`echo-daily:${identity.userId}:${dayWindow.localDate}`}, 0))`;
        const enrollment = await currentStudentEnrollment(tx, identity, policy.minimumGrade);
        const submittedToday = await tx.echo.count({
          where: {
            studentId: enrollment.studentId,
            createdAt: { gte: dayWindow.startsAt, lt: dayWindow.endsAt },
          },
        });
        if (submittedToday >= policy.maxSubmissionsPerDay) {
          throw new CustomError(
            `You have reached your daily Echo limit of ${policy.maxSubmissionsPerDay}. Try again tomorrow.`,
            429,
          );
        }
        const echo = await tx.echo.create({
          data: {
            studentId: enrollment.studentId,
            classSectionId: enrollment.classSectionId,
            idempotencyKey,
            requestHash: expectedHash,
            text: input.text,
            category: input.category,
            conductBonus: policy.submissionPoints,
            createdAt: submittedAt,
          },
          select: ownEchoSelect,
        });
        const cycleId = await currentOpenCycleId(
          tx,
          identity.schoolId,
          enrollment.academicYearId,
          submittedAt,
        );
        await tx.activityEvent.create({
          data: {
            schoolId: identity.schoolId,
            studentId: enrollment.studentId,
            cycleId,
            type: 'ECHO_SUBMITTED',
            sourceType: 'ECHO_SUBMISSION',
            sourceId: echo.id,
            points: policy.submissionPoints,
            metadata: { stage: 'SUBMISSION' },
            createdAt: submittedAt,
          },
        });
        await auditEcho(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'CREATE',
          echo,
          after: {
            id: echo.id,
            classSectionId: enrollment.classSectionId,
            status: echo.status,
            category: echo.category,
            characterCount: input.text.length,
            pointsAwarded: policy.submissionPoints,
            dailySubmissionNumber: submittedToday + 1,
            dailySubmissionLimit: policy.maxSubmissionsPerDay,
            schoolLocalDate: dayWindow.localDate,
          },
          source: 'student-echo-workflow',
        });
        const classTeacherUserIds = await currentClassTeacherUserIds(tx, enrollment.classSectionId);
        if (classTeacherUserIds.length > 0) {
          await tx.notification.create({
            data: {
              schoolId: identity.schoolId,
              category: 'SPARK_ECHO',
              title: 'New Echo awaiting review',
              body: 'A student in one of your current classes submitted an Echo for review.',
              sourceType: 'ECHO_SUBMISSION',
              sourceId: echo.id,
              recipients: {
                create: classTeacherUserIds.map((userId) => ({ userId })),
              },
            },
          });
          for (const teacherUserId of classTeacherUserIds) {
            await appendEchoEvent(tx, {
              schoolId: identity.schoolId,
              audience: DOMAIN_EVENT_AUDIENCES.USER,
              audienceUserId: teacherUserId,
              eventType: 'echo.moderation.requested.v1',
              action: 'CREATE',
              echoId: echo.id,
            });
          }
        }
        return { echo: toOwnEcho(echo), idempotentReplay: false };
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        const concurrentReplay = await findSubmissionReplay(identity, idempotencyKey, expectedHash);
        if (concurrentReplay) return concurrentReplay;
      }
      throw error;
    }
  }

  static async listModeration(query, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'TEACHER' || !identity.permissions.includes('echo:moderate')) {
      throw new CustomError('Class Teacher Echo moderation is required', 403);
    }
    await assertFeatureEnabled(prisma, identity.schoolId);
    const teacher = await prisma.teacherProfile.findFirst({
      where: { userId: identity.userId, schoolId: identity.schoolId },
      select: { id: true },
    });
    if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);
    const assignments = await prisma.teacherAssignment.findMany({
      where: {
        teacherId: teacher.id,
        role: 'CLASS_TEACHER',
        classSection: { schoolId: identity.schoolId, isActive: true },
        ...activeAt(),
      },
      select: { classSectionId: true },
    });
    const classIds = assignments.map(({ classSectionId }) => classSectionId);
    if (query.classSectionId && !classIds.includes(query.classSectionId)) {
      throw new CustomError('Echo moderation class not found', 404);
    }
    const cutoff = new Date(Date.now() - MODERATION_WINDOW_HOURS * HOUR_MS);
    const where = {
      classSectionId: { in: query.classSectionId ? [query.classSectionId] : classIds },
      classSection: { schoolId: identity.schoolId },
      ...(query.state === 'PENDING' ? { status: 'PENDING' } : {}),
      ...(query.overdueOnly ? { status: 'PENDING', createdAt: { lte: cutoff } } : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.echo.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: moderationSelect,
      }),
      prisma.echo.count({ where }),
    ]);
    return {
      items: items.map((item) => ({
        ...toModerationEcho(item),
        overdue: item.status === 'PENDING' && item.createdAt <= cutoff,
      })),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async moderate(echoId, input, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'TEACHER' || !identity.permissions.includes('echo:moderate')) {
      throw new CustomError('Class Teacher Echo moderation is required', 403);
    }
    await assertFeatureEnabled(prisma, identity.schoolId);
    if (input.action === 'PROMOTE_TO_WALL') {
      await assertWallFeatureEnabled(prisma, identity.schoolId, 'classWall.enabled', 'Class Wall');
    }
    const policy = await resolveEchoPolicy(prisma, identity.schoolId);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`echo:${echoId}`}, 0))`;
      const existing = await tx.echo.findFirst({
        where: { id: echoId, classSection: { schoolId: identity.schoolId } },
        select: {
          ...moderationSelect,
          student: {
            select: {
              ...moderationSelect.student.select,
              enrollments: {
                where: { isCurrent: true },
                take: 1,
                select: { academicYearId: true },
              },
            },
          },
        },
      });
      if (!existing) throw new CustomError('Echo not found', 404);
      await assignedClassTeacher(tx, identity, existing.classSection.id);
      if (existing.status !== 'PENDING') {
        assertModerationReplay(existing, input);
        return {
          echo: { ...toModerationEcho(existing), overdue: false },
          idempotentReplay: true,
        };
      }

      const promoted = input.action === 'PROMOTE_TO_WALL';
      const pointsAwarded = promoted ? policy.classPromotionPoints : 0;
      const pointsDeducted = promoted ? 0 : existing.conductBonus;
      const pointsDelta = promoted ? pointsAwarded : -pointsDeducted;
      const moderatedAt = new Date();
      const updated = await tx.echo.update({
        where: { id: existing.id },
        data: {
          status: promoted ? 'APPROVED' : 'ARCHIVED',
          moderatedByUserId: identity.userId,
          moderatedAt,
          archiveReason: promoted ? null : input.reason,
          moderationRemark: promoted ? null : input.remark,
          conductBonus: promoted ? existing.conductBonus + pointsAwarded : 0,
          schoolWideVisible: false,
        },
        select: moderationSelect,
      });

      const academicYearId = existing.student.enrollments[0]?.academicYearId;
      const cycleId = academicYearId
        ? await currentOpenCycleId(tx, identity.schoolId, academicYearId, moderatedAt)
        : null;
      await tx.activityEvent.create({
        data: {
          schoolId: identity.schoolId,
          studentId: existing.student.id,
          cycleId,
          type: promoted ? 'ECHO_CLASS_PROMOTED' : 'ECHO_DISCARDED',
          sourceType: promoted ? 'ECHO_CLASS_WALL_PROMOTION' : 'ECHO_DISCARD',
          sourceId: updated.id,
          points: pointsDelta,
          metadata: { stage: promoted ? 'CLASS_WALL' : 'DISCARDED' },
          createdAt: moderatedAt,
        },
      });

      await tx.notification.create({
        data: {
          schoolId: identity.schoolId,
          category: 'SPARK_ECHO',
          title: promoted ? 'Echo promoted to class wall' : 'Echo update',
          body: promoted
            ? `Your reflection is now visible on your Class Echo wall and received +${pointsAwarded} points.`
            : `Your reflection was reviewed and remains outside both walls. Its ${pointsDeducted} submission point${pointsDeducted === 1 ? '' : 's'} ${pointsDeducted === 1 ? 'was' : 'were'} removed.`,
          sourceType: STUDENT_NOTIFICATION_EVENTS.ECHO_CLASS_WALL,
          sourceId: updated.id,
          recipients: { create: { studentId: existing.student.id } },
        },
      });
      await auditEcho(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: promoted ? 'APPROVE' : 'DECLINE',
        echo: updated,
        after: {
          id: updated.id,
          classSectionId: updated.classSection.id,
          status: updated.status,
          conductBonus: updated.conductBonus,
          pointsAwarded,
          pointsDeducted,
          moderationOutcome: input.action,
          schoolWideVisible: false,
          archiveReasonTag: promoted ? null : input.reason,
          hasModerationRemark: !promoted,
          moderatedAt,
        },
        source: 'class-teacher-echo-moderation',
      });
      await appendEchoEvent(tx, {
        schoolId: identity.schoolId,
        audience: DOMAIN_EVENT_AUDIENCES.SCHOOL_STAFF,
        eventType: 'echo.moderation.changed.v1',
        action: 'UPDATE',
        echoId: updated.id,
      });
      await appendEchoEvent(tx, {
        schoolId: identity.schoolId,
        audience: DOMAIN_EVENT_AUDIENCES.USER,
        audienceUserId: existing.student.userId,
        eventType: 'echo.student-status.changed.v1',
        action: 'UPDATE',
        echoId: updated.id,
      });
      if (promoted) {
        const schoolLeaderUserIds = await activeSchoolLeaderUserIds(tx, identity.schoolId);
        if (schoolLeaderUserIds.length > 0) {
          await tx.notification.create({
            data: {
              schoolId: identity.schoolId,
              category: 'SPARK_ECHO',
              title: 'Class Echo ready for school approval',
              body: 'A Class Teacher promoted an Echo for Principal review before school-wide publication.',
              sourceType: 'ECHO_SCHOOL_APPROVAL',
              sourceId: updated.id,
              recipients: {
                create: schoolLeaderUserIds.map((userId) => ({ userId })),
              },
            },
          });
        }
        await appendEchoEvent(tx, {
          schoolId: identity.schoolId,
          audience: DOMAIN_EVENT_AUDIENCES.SCHOOL_LEADERS,
          eventType: 'echo.school-approval.requested.v1',
          action: 'CREATE',
          echoId: updated.id,
        });
      }
      return {
        echo: { ...toModerationEcho(updated), overdue: false },
        idempotentReplay: false,
      };
    });
  }

  static async processOverdue({ schoolId = null, now = new Date() } = {}) {
    const cutoff = new Date(now.getTime() - MODERATION_WINDOW_HOURS * HOUR_MS);
    const echoes = await prisma.echo.findMany({
      where: {
        status: 'PENDING',
        createdAt: { lte: cutoff },
        classSection: {
          ...(schoolId ? { schoolId } : {}),
          school: { featureFlags: { some: { key: 'echo.enabled', enabled: true } } },
        },
      },
      select: {
        id: true,
        createdAt: true,
        classSection: { select: { id: true, displayName: true, schoolId: true } },
      },
    });
    const adminsBySchool = new Map();
    let createdCount = 0;
    let replayCount = 0;
    for (const echo of echoes) {
      const echoSchoolId = echo.classSection.schoolId;
      let adminIds = adminsBySchool.get(echoSchoolId);
      if (!adminIds) {
        const admins = await prisma.user.findMany({
          where: {
            schoolId: echoSchoolId,
            status: 'ACTIVE',
            kind: { in: ['PRINCIPAL', 'SCHOOL_ADMIN'] },
          },
          select: { id: true },
        });
        adminIds = admins.map(({ id }) => id);
        adminsBySchool.set(echoSchoolId, adminIds);
      }
      if (adminIds.length === 0) continue;
      try {
        await prisma.$transaction(async (tx) => {
          const notification = await tx.notification.create({
            data: {
              schoolId: echoSchoolId,
              category: 'SPARK_ECHO',
              title: 'Echo moderation overdue',
              body: `An Echo moderation item for ${echo.classSection.displayName} has exceeded the 48-hour review window.`,
              urgent: true,
              sourceType: 'ECHO_OVERDUE',
              sourceId: echo.id,
              recipients: { create: adminIds.map((userId) => ({ userId })) },
            },
          });
          await tx.auditLog.create({
            data: {
              schoolId: echoSchoolId,
              actorUserId: null,
              action: 'ESCALATE',
              entityType: 'Echo',
              entityId: echo.id,
              after: {
                id: echo.id,
                classSectionId: echo.classSection.id,
                notificationId: notification.id,
                overdueAt: new Date(echo.createdAt.getTime() + MODERATION_WINDOW_HOURS * HOUR_MS),
                recipientCount: adminIds.length,
              },
              metadata: { source: 'echo-moderation-overdue-worker' },
            },
          });
          await appendEchoEvent(tx, {
            schoolId: echoSchoolId,
            audience: DOMAIN_EVENT_AUDIENCES.SCHOOL_LEADERS,
            eventType: 'echo.moderation.overdue.v1',
            action: 'ESCALATE',
            echoId: echo.id,
          });
        });
        createdCount += 1;
      } catch (error) {
        if (error?.code === 'P2002') replayCount += 1;
        else throw error;
      }
    }
    return { examinedCount: echoes.length, createdCount, replayCount };
  }

  static async scanOverdue(actor) {
    const identity = assertTenantIdentity(actor);
    if (
      !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind) ||
      !identity.permissions.includes('echo:moderate')
    ) {
      throw new CustomError('School Echo oversight is required', 403);
    }
    await assertFeatureEnabled(prisma, identity.schoolId);
    return EchoService.processOverdue({ schoolId: identity.schoolId });
  }
}
