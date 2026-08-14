import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const WEEKDAYS = Object.freeze([
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
]);
const WEEKDAY_TO_NUMBER = Object.freeze(
  Object.fromEntries(WEEKDAYS.map((weekday, index) => [weekday, index + 1])),
);

const actorIdentity = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
  permissions: Array.isArray(actor?.permissions) ? actor.permissions : [],
});

const assertTimetableAdministrator = (actor) => {
  const identity = actorIdentity(actor);
  if (
    !identity.userId ||
    !identity.schoolId ||
    !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind) ||
    !identity.permissions.includes('academics:manage')
  ) {
    throw new CustomError('Academic timetable administration is required', 403);
  }
  return identity;
};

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

const activeAt = (at) => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: at } }] },
    { OR: [{ endsOn: null }, { endsOn: { gt: at } }] },
  ],
});

const toMinutes = (value) => {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
};

const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const periodSelect = {
  id: true,
  weekday: true,
  startMinute: true,
  endMinute: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  teacher: { select: { id: true, fullName: true } },
  classSection: {
    select: {
      id: true,
      displayName: true,
      roomNo: true,
      academicYear: { select: { id: true, name: true, isCurrent: true } },
    },
  },
  classSubject: {
    select: {
      id: true,
      subject: { select: { id: true, name: true, code: true } },
    },
  },
};

const toAdminPeriod = (period) => ({
  id: period.id,
  weekday: WEEKDAYS[period.weekday - 1],
  startTime: toTime(period.startMinute),
  endTime: toTime(period.endMinute),
  state: period.archivedAt ? 'ARCHIVED' : 'ACTIVE',
  archivedAt: period.archivedAt,
  createdAt: period.createdAt,
  updatedAt: period.updatedAt,
  teacher: { userId: period.teacher.id, fullName: period.teacher.fullName },
  classSection: period.classSection,
  classSubject: period.classSubject,
});

const toTeacherPeriod = (period) => ({
  id: period.id,
  startTime: toTime(period.startMinute),
  endTime: toTime(period.endMinute),
  classSection: period.classSection,
  classSubject: period.classSubject,
});

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const assertWritableSchool = async (tx, schoolId) => {
  const school = await tx.school.findUnique({
    where: { id: schoolId },
    select: { id: true, status: true },
  });
  if (!school) throw new CustomError('School not found', 404);
  if (school.status === 'ARCHIVED') {
    throw new CustomError('Archived schools cannot change the timetable', 409);
  }
};

const resolveCurrentMapping = async (tx, identity, input, at) => {
  const mapping = await tx.subjectTeacherMapping.findFirst({
    where: {
      teacher: {
        schoolId: identity.schoolId,
        userId: input.teacherUserId,
        user: {
          schoolId: identity.schoolId,
          kind: 'TEACHER',
          status: 'ACTIVE',
        },
      },
      classSubject: {
        id: input.classSubjectId,
        classSectionId: input.classSectionId,
        classSection: {
          schoolId: identity.schoolId,
          isActive: true,
          academicYear: { schoolId: identity.schoolId, isCurrent: true },
        },
      },
      ...activeAt(at),
    },
    select: { id: true },
  });
  if (!mapping) {
    throw new CustomError(
      'The class subject and teacher must have a current same-school mapping',
      400,
    );
  }
};

const assertNoOverlap = async (
  tx,
  { schoolId, teacherUserId, classSectionId, weekday, startMinute, endMinute },
) => {
  const overlap = await tx.teacherTimetablePeriod.findFirst({
    where: {
      schoolId,
      weekday,
      archivedAt: null,
      startMinute: { lt: endMinute },
      endMinute: { gt: startMinute },
      OR: [{ teacherUserId }, { classSectionId }],
    },
    select: { id: true },
  });
  if (overlap) {
    throw new CustomError('This period overlaps an active teacher or class timetable period', 409);
  }
};

const translateWriteError = (error) => {
  const serialized = `${error?.message ?? ''} ${JSON.stringify(error?.meta ?? {})}`;
  if (
    error?.code === 'P2004' ||
    serialized.includes('teacher_timetable_periods_teacher_no_overlap') ||
    serialized.includes('teacher_timetable_periods_class_no_overlap') ||
    serialized.includes('23P01')
  ) {
    throw new CustomError('This period overlaps an active teacher or class timetable period', 409);
  }
  if (error?.code === 'P2003') {
    throw new CustomError('The timetable relationship is unavailable', 400);
  }
  throw error;
};

export class TeacherTimetableService {
  static async listAdministration(query, actor) {
    const identity = assertTimetableAdministrator(actor);
    const where = {
      schoolId: identity.schoolId,
      ...(query.state === 'ACTIVE' ? { archivedAt: null } : {}),
      ...(query.state === 'ARCHIVED' ? { archivedAt: { not: null } } : {}),
      ...(query.weekday ? { weekday: WEEKDAY_TO_NUMBER[query.weekday] } : {}),
      ...(query.classSectionId ? { classSectionId: query.classSectionId } : {}),
      ...(query.teacherUserId ? { teacherUserId: query.teacherUserId } : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.teacherTimetablePeriod.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }, { id: 'asc' }],
        select: periodSelect,
      }),
      prisma.teacherTimetablePeriod.count({ where }),
    ]);
    return {
      items: items.map(toAdminPeriod),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async create(input, actor) {
    const identity = assertTimetableAdministrator(actor);
    const weekday = WEEKDAY_TO_NUMBER[input.weekday];
    const startMinute = toMinutes(input.startTime);
    const endMinute = toMinutes(input.endTime);
    try {
      return await prisma.$transaction(async (tx) => {
        const now = new Date();
        await assertWritableSchool(tx, identity.schoolId);
        await resolveCurrentMapping(tx, identity, input, now);
        await assertNoOverlap(tx, {
          schoolId: identity.schoolId,
          teacherUserId: input.teacherUserId,
          classSectionId: input.classSectionId,
          weekday,
          startMinute,
          endMinute,
        });
        const created = await tx.teacherTimetablePeriod.create({
          data: {
            schoolId: identity.schoolId,
            teacherUserId: input.teacherUserId,
            classSectionId: input.classSectionId,
            classSubjectId: input.classSubjectId,
            weekday,
            startMinute,
            endMinute,
          },
          select: periodSelect,
        });
        await tx.auditLog.create({
          data: {
            schoolId: identity.schoolId,
            actorUserId: identity.userId,
            action: 'CREATE',
            entityType: 'TeacherTimetablePeriod',
            entityId: created.id,
            after: {
              id: created.id,
              classSectionId: input.classSectionId,
              classSubjectId: input.classSubjectId,
              teacherUserId: input.teacherUserId,
              weekday: input.weekday,
              startTime: input.startTime,
              endTime: input.endTime,
            },
            metadata: { source: 'teacher-timetable-administration' },
          },
        });
        return toAdminPeriod(created);
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }

  static async archive(periodId, actor) {
    const identity = assertTimetableAdministrator(actor);
    return prisma.$transaction(async (tx) => {
      await assertWritableSchool(tx, identity.schoolId);
      const existing = await tx.teacherTimetablePeriod.findFirst({
        where: { id: periodId, schoolId: identity.schoolId },
        select: periodSelect,
      });
      if (!existing) throw new CustomError('Timetable period not found', 404);
      if (existing.archivedAt) {
        return { period: toAdminPeriod(existing), idempotentReplay: true };
      }
      const archived = await tx.teacherTimetablePeriod.update({
        where: { id: existing.id },
        data: { archivedAt: new Date() },
        select: periodSelect,
      });
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'UPDATE',
          entityType: 'TeacherTimetablePeriod',
          entityId: archived.id,
          before: { id: existing.id, state: 'ACTIVE' },
          after: { id: archived.id, state: 'ARCHIVED' },
          metadata: {
            source: 'teacher-timetable-administration',
            lifecycleAction: 'ARCHIVE',
          },
        },
      });
      return { period: toAdminPeriod(archived), idempotentReplay: false };
    });
  }

  static async listOwn(actor) {
    const identity = assertPlannerTeacher(actor);
    const now = new Date();
    const [school, periods] = await Promise.all([
      prisma.school.findUnique({
        where: { id: identity.schoolId },
        select: { timezone: true },
      }),
      prisma.teacherTimetablePeriod.findMany({
        where: {
          schoolId: identity.schoolId,
          teacherUserId: identity.userId,
          archivedAt: null,
          classSection: {
            schoolId: identity.schoolId,
            isActive: true,
            academicYear: { schoolId: identity.schoolId, isCurrent: true },
          },
          classSubject: {
            teacherMappings: {
              some: {
                teacher: {
                  schoolId: identity.schoolId,
                  userId: identity.userId,
                  user: { status: 'ACTIVE', kind: 'TEACHER' },
                },
                ...activeAt(now),
              },
            },
          },
        },
        orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          weekday: true,
          startMinute: true,
          endMinute: true,
          classSection: {
            select: {
              id: true,
              displayName: true,
              roomNo: true,
              academicYear: { select: { id: true, name: true } },
            },
          },
          classSubject: {
            select: {
              id: true,
              subject: { select: { id: true, name: true, code: true } },
            },
          },
        },
      }),
    ]);
    if (!school) throw new CustomError('School tenant context is unavailable', 403);

    return {
      timezone: school.timezone,
      days: WEEKDAYS.map((weekday, index) => ({
        weekday,
        periods: periods.filter((period) => period.weekday === index + 1).map(toTeacherPeriod),
      })),
    };
  }
}
