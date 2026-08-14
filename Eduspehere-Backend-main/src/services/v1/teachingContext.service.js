import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const activeAt = (at = new Date()) => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: at } }] },
    { OR: [{ endsOn: null }, { endsOn: { gt: at } }] },
  ],
});

const assertTeacher = (actor) => {
  const identity = {
    userId: actor?.id ?? actor?.userId,
    schoolId: actor?.schoolId,
    kind: actor?.kind ?? actor?.userType,
  };
  if (!identity.userId || !identity.schoolId || identity.kind !== 'TEACHER') {
    throw new CustomError('Teacher context is required', 403);
  }
  return identity;
};

const profileAndAuthority = async (identity, at = new Date()) => {
  const teacher = await prisma.teacherProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { kind: 'TEACHER', status: 'ACTIVE' },
    },
    select: { id: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);
  const [assignments, mappings] = await Promise.all([
    prisma.teacherAssignment.findMany({
      where: {
        teacherId: teacher.id,
        ...activeAt(at),
        classSection: { schoolId: identity.schoolId, isActive: true },
      },
      select: { classSectionId: true, role: true, isPrimary: true },
    }),
    prisma.subjectTeacherMapping.findMany({
      where: {
        teacherId: teacher.id,
        ...activeAt(at),
        classSubject: {
          classSection: { schoolId: identity.schoolId, isActive: true },
        },
      },
      select: {
        classSubjectId: true,
        isPrimary: true,
        classSubject: { select: { classSectionId: true } },
      },
    }),
  ]);
  return { teacher, assignments, mappings };
};

const authorityByClass = ({ assignments, mappings }) => {
  const authority = new Map();
  const ensure = (classSectionId) => {
    if (!authority.has(classSectionId)) {
      authority.set(classSectionId, {
        roles: new Set(),
        mappedSubjectIds: new Set(),
        primary: false,
      });
    }
    return authority.get(classSectionId);
  };
  assignments.forEach((assignment) => {
    const row = ensure(assignment.classSectionId);
    row.roles.add(assignment.role);
    row.primary ||= assignment.isPrimary;
  });
  mappings.forEach((mapping) => {
    const row = ensure(mapping.classSubject.classSectionId);
    row.mappedSubjectIds.add(mapping.classSubjectId);
    row.primary ||= mapping.isPrimary;
  });
  return authority;
};

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

export class TeachingContextService {
  static async get(actor) {
    const identity = assertTeacher(actor);
    const authority = authorityByClass(await profileAndAuthority(identity));
    const classes = await prisma.classSection.findMany({
      where: { schoolId: identity.schoolId, id: { in: [...authority.keys()] }, isActive: true },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        displayName: true,
        roomNo: true,
        capacity: true,
        academicYear: { select: { id: true, name: true, isCurrent: true, isLocked: true } },
        gradeLevel: { select: { id: true, name: true, gradeNumber: true } },
        section: { select: { id: true, name: true } },
        classSubjects: {
          where: { subject: { isActive: true } },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            isCore: true,
            subject: { select: { id: true, name: true, code: true } },
          },
        },
        _count: { select: { enrollments: { where: { isCurrent: true } } } },
      },
    });
    return {
      classes: classes.map(({ classSubjects, _count, ...classSection }) => {
        const classAuthority = authority.get(classSection.id);
        const roles = [...classAuthority.roles].sort();
        const canManageAllSubjects = roles.some((role) =>
          ['CLASS_TEACHER', 'CO_TEACHER'].includes(role),
        );
        return {
          ...classSection,
          roles,
          primary: classAuthority.primary,
          canManageAllSubjects,
          subjects: canManageAllSubjects
            ? classSubjects
            : classSubjects.filter(({ id }) => classAuthority.mappedSubjectIds.has(id)),
          studentCount: _count.enrollments,
        };
      }),
    };
  }

  static async listStudents(classSectionId, query, actor) {
    const identity = assertTeacher(actor);
    const authority = authorityByClass(await profileAndAuthority(identity));
    if (!authority.has(classSectionId)) throw new CustomError('Teaching class not found', 404);

    const search = query.search;
    const where = {
      schoolId: identity.schoolId,
      user: {
        schoolId: identity.schoolId,
        kind: 'STUDENT',
        status: 'ACTIVE',
        ...(search ? { fullName: { contains: search, mode: 'insensitive' } } : {}),
      },
      enrollments: { some: { classSectionId, isCurrent: true } },
      ...(search
        ? {
            OR: [
              { user: { fullName: { contains: search, mode: 'insensitive' } } },
              { admissionNo: { contains: search, mode: 'insensitive' } },
              { rollNo: { contains: search, mode: 'insensitive' } },
              {
                enrollments: {
                  some: {
                    classSectionId,
                    isCurrent: true,
                    rollNo: { contains: search, mode: 'insensitive' },
                  },
                },
              },
            ],
          }
        : {}),
    };
    // Keep the canonical user-state condition separate from the optional OR
    // search so a matching identifier can never bypass active-student scope.
    if (search) delete where.user.fullName;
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
          user: { select: { fullName: true, avatarUrl: true } },
          enrollments: {
            where: { classSectionId, isCurrent: true },
            take: 1,
            select: { id: true, rollNo: true },
          },
        },
      }),
      prisma.studentProfile.count({ where }),
    ]);
    return {
      items: students.map(({ enrollments, ...student }) => ({
        ...student,
        enrollment: enrollments[0],
      })),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: students.length,
      }),
    };
  }
}
