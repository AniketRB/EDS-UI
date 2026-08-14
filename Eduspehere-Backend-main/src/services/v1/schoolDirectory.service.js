import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const ADMIN_KINDS = new Set(['PRINCIPAL', 'SCHOOL_ADMIN']);
const STAFF_KINDS = new Set([...ADMIN_KINDS, 'TEACHER']);

const identityFor = (actor) => {
  const identity = {
    userId: actor?.id ?? actor?.userId,
    schoolId: actor?.schoolId,
    kind: actor?.kind ?? actor?.userType,
  };
  if (!identity.userId || !identity.schoolId || !STAFF_KINDS.has(identity.kind)) {
    throw new CustomError('School staff access is required', 403);
  }
  return identity;
};

const startOfUtcDay = (value = new Date()) =>
  new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));

const activeDate = (now = new Date()) => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: startOfUtcDay(now) } }] },
    { OR: [{ endsOn: null }, { endsOn: { gte: startOfUtcDay(now) } }] },
  ],
});

const pagination = ({ page, limit }, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: page * limit < total,
  hasPrevious: page > 1,
});

const teacherClassScope = async (identity, now = new Date()) => {
  if (ADMIN_KINDS.has(identity.kind)) return null;
  const teacher = await prisma.teacherProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { schoolId: identity.schoolId, kind: 'TEACHER', status: 'ACTIVE' },
    },
    select: {
      assignments: {
        where: {
          ...activeDate(now),
          classSection: {
            schoolId: identity.schoolId,
            isActive: true,
            academicYear: { isCurrent: true },
          },
        },
        select: { classSectionId: true },
      },
      subjectMappings: {
        where: {
          ...activeDate(now),
          classSubject: {
            classSection: {
              schoolId: identity.schoolId,
              isActive: true,
              academicYear: { isCurrent: true },
            },
          },
        },
        select: {
          classSubject: { select: { classSectionId: true } },
        },
      },
    },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);
  return [
    ...new Set([
      ...teacher.assignments.map(({ classSectionId }) => classSectionId),
      ...teacher.subjectMappings.map(({ classSubject }) => classSubject.classSectionId),
    ]),
  ];
};

const classOptions = async (schoolId, allowedClassIds = null) =>
  prisma.classSection.findMany({
    where: {
      schoolId,
      isActive: true,
      academicYear: { isCurrent: true },
      ...(allowedClassIds ? { id: { in: allowedClassIds } } : {}),
    },
    orderBy: [{ gradeLevel: { gradeNumber: 'asc' } }, { displayName: 'asc' }],
    select: {
      id: true,
      displayName: true,
      gradeLevel: { select: { id: true, name: true, gradeNumber: true } },
      section: { select: { id: true, name: true } },
      academicYear: { select: { id: true, name: true, isCurrent: true } },
    },
  });

const studentOrderBy = ({ sortBy, sortDirection }) => {
  const direction = sortDirection;
  if (sortBy === 'ADMISSION_NO') return [{ admissionNo: direction }, { user: { fullName: 'asc' } }];
  if (sortBy === 'ROLL_NO') return [{ rollNo: direction }, { user: { fullName: 'asc' } }];
  if (sortBy === 'GROWTH') {
    return [
      { currentGrowthScore: { sort: direction, nulls: 'last' } },
      { user: { fullName: 'asc' } },
    ];
  }
  if (sortBy === 'LAST_LOGIN') {
    return [
      { user: { lastLoginAt: { sort: direction, nulls: 'last' } } },
      { user: { fullName: 'asc' } },
    ];
  }
  return [{ user: { fullName: direction } }, { userId: 'asc' }];
};

const facultyOrderBy = ({ sortBy, sortDirection }) => {
  const direction = sortDirection;
  if (sortBy === 'EMPLOYEE_NO') return [{ employeeNo: direction }, { user: { fullName: 'asc' } }];
  if (sortBy === 'JOINED_ON') {
    return [{ joinedOn: { sort: direction, nulls: 'last' } }, { user: { fullName: 'asc' } }];
  }
  if (sortBy === 'LAST_LOGIN') {
    return [
      { user: { lastLoginAt: { sort: direction, nulls: 'last' } } },
      { user: { fullName: 'asc' } },
    ];
  }
  return [{ user: { fullName: direction } }, { userId: 'asc' }];
};

const currentEnrollmentSelect = {
  where: { isCurrent: true },
  orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
  take: 1,
  select: {
    rollNo: true,
    joinedOn: true,
    classSection: {
      select: {
        id: true,
        displayName: true,
        gradeLevel: { select: { id: true, name: true, gradeNumber: true } },
        section: { select: { id: true, name: true } },
        academicYear: { select: { id: true, name: true, isCurrent: true } },
      },
    },
  },
};

export class SchoolDirectoryService {
  static async listStudents(query, actor, now = new Date()) {
    const identity = identityFor(actor);
    const allowedClassIds = await teacherClassScope(identity, now);
    const requestedClassIds = query.classSectionId ? [query.classSectionId] : allowedClassIds;
    const effectiveClassIds =
      allowedClassIds && requestedClassIds
        ? requestedClassIds.filter((id) => allowedClassIds.includes(id))
        : requestedClassIds;
    const search = query.search?.trim();
    const where = {
      schoolId: identity.schoolId,
      ...(query.gender ? { gender: query.gender } : {}),
      user: {
        schoolId: identity.schoolId,
        kind: 'STUDENT',
        ...(query.status ? { status: query.status } : {}),
      },
      enrollments: {
        some: {
          isCurrent: true,
          ...(effectiveClassIds ? { classSectionId: { in: effectiveClassIds } } : {}),
        },
      },
      ...(search
        ? {
            OR: [
              { user: { fullName: { contains: search, mode: 'insensitive' } } },
              { admissionNo: { contains: search, mode: 'insensitive' } },
              { studentCode: { contains: search, mode: 'insensitive' } },
              {
                enrollments: {
                  some: {
                    isCurrent: true,
                    rollNo: { contains: search, mode: 'insensitive' },
                  },
                },
              },
            ],
          }
        : {}),
    };
    const [total, rows, classes] = await Promise.all([
      prisma.studentProfile.count({ where }),
      prisma.studentProfile.findMany({
        where,
        orderBy: studentOrderBy(query),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          userId: true,
          studentCode: true,
          admissionNo: true,
          gender: true,
          currentGrowthScore: true,
          currentGrowthState: true,
          user: {
            select: {
              fullName: true,
              avatarUrl: true,
              status: true,
              email: true,
              phone: true,
              lastLoginAt: true,
              createdAt: true,
            },
          },
          enrollments: currentEnrollmentSelect,
        },
      }),
      classOptions(identity.schoolId, allowedClassIds),
    ]);
    const administrator = ADMIN_KINDS.has(identity.kind);
    return {
      scope: administrator ? 'ALL_STUDENTS' : 'ASSOCIATED_STUDENTS',
      items: rows.map(({ user, enrollments, currentGrowthScore, ...student }) => ({
        id: student.userId,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        status: user.status,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        ...(administrator ? { email: user.email, phone: user.phone } : {}),
        studentCode: student.studentCode,
        admissionNo: student.admissionNo,
        gender: student.gender,
        currentGrowthScore:
          currentGrowthScore === null || currentGrowthScore === undefined
            ? null
            : Number(currentGrowthScore),
        currentGrowthState: student.currentGrowthState,
        enrollment: enrollments[0] ?? null,
      })),
      filters: { classes },
      pagination: pagination(query, total),
    };
  }

  static async listFaculty(query, actor, now = new Date()) {
    const identity = identityFor(actor);
    if (!ADMIN_KINDS.has(identity.kind)) {
      throw new CustomError('Faculty directory access is restricted to school administrators', 403);
    }
    const search = query.search?.trim();
    const classFilter = query.classSectionId
      ? {
          OR: [
            { assignments: { some: { classSectionId: query.classSectionId, ...activeDate(now) } } },
            {
              subjectMappings: {
                some: {
                  classSubject: { classSectionId: query.classSectionId },
                  ...activeDate(now),
                },
              },
            },
          ],
        }
      : {};
    const where = {
      schoolId: identity.schoolId,
      user: {
        schoolId: identity.schoolId,
        kind: 'TEACHER',
        ...(query.status ? { status: query.status } : {}),
      },
      ...classFilter,
      ...(search
        ? {
            AND: [
              {
                OR: [
                  { user: { fullName: { contains: search, mode: 'insensitive' } } },
                  { user: { email: { contains: search, mode: 'insensitive' } } },
                  { employeeNo: { contains: search, mode: 'insensitive' } },
                  { title: { contains: search, mode: 'insensitive' } },
                ],
              },
            ],
          }
        : {}),
    };
    const [total, rows, classes] = await Promise.all([
      prisma.teacherProfile.count({ where }),
      prisma.teacherProfile.findMany({
        where,
        orderBy: facultyOrderBy(query),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          userId: true,
          employeeNo: true,
          title: true,
          experience: true,
          joinedOn: true,
          user: {
            select: {
              fullName: true,
              email: true,
              phone: true,
              avatarUrl: true,
              status: true,
              lastLoginAt: true,
              createdAt: true,
            },
          },
          assignments: {
            where: {
              ...activeDate(now),
              classSection: { isActive: true, academicYear: { isCurrent: true } },
            },
            orderBy: [{ classSection: { displayName: 'asc' } }, { role: 'asc' }],
            select: {
              role: true,
              isPrimary: true,
              classSection: { select: { id: true, displayName: true } },
            },
          },
          subjectMappings: {
            where: {
              ...activeDate(now),
              classSubject: {
                classSection: { isActive: true, academicYear: { isCurrent: true } },
              },
            },
            orderBy: [{ classSubject: { classSection: { displayName: 'asc' } } }],
            select: {
              isPrimary: true,
              classSubject: {
                select: {
                  classSection: { select: { id: true, displayName: true } },
                  subject: { select: { id: true, name: true, code: true } },
                },
              },
            },
          },
        },
      }),
      classOptions(identity.schoolId),
    ]);
    return {
      scope: 'ALL_FACULTY',
      items: rows.map(({ user, ...teacher }) => ({
        id: teacher.userId,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        status: user.status,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        employeeNo: teacher.employeeNo,
        title: teacher.title,
        experience: teacher.experience,
        joinedOn: teacher.joinedOn,
        assignments: teacher.assignments,
        subjects: teacher.subjectMappings,
      })),
      filters: { classes },
      pagination: pagination(query, total),
    };
  }
}
