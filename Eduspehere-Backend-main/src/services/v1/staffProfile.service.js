import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const ALLOWED_KINDS = new Set(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']);
const DAY_MS = 24 * 60 * 60 * 1000;

const identityFor = (actor) => {
  const identity = {
    userId: actor?.id ?? actor?.userId,
    schoolId: actor?.schoolId,
    kind: actor?.kind ?? actor?.userType,
  };
  if (!identity.userId || !identity.schoolId || !ALLOWED_KINDS.has(identity.kind)) {
    throw new CustomError('School staff access is required', 403);
  }
  return identity;
};

const todayUtc = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

const activeDate = (now = new Date()) => {
  const day = todayUtc(now);
  return {
    AND: [
      { OR: [{ startsOn: null }, { startsOn: { lte: day } }] },
      { OR: [{ endsOn: null }, { endsOn: { gte: day } }] },
    ],
  };
};

const activeRole = (now = new Date()) => ({
  startsAt: { lte: now },
  OR: [{ endsAt: null }, { endsAt: { gt: now } }],
});

const round = (value) =>
  value === null || value === undefined ? null : Math.round(Number(value) * 100) / 100;

const average = (values) =>
  values.length ? values.reduce((total, value) => total + Number(value), 0) / values.length : null;

const roleProjection = (roles) =>
  roles.map(({ role }) => ({
    id: role.id,
    slug: role.slug,
    name: role.name,
    isSystem: role.isSystem,
    permissions: role.permissions.map(({ permission }) => permission.slug).sort(),
  }));

const effectivePermissions = (roles, overrides, schoolId) => {
  const permissions = new Set(
    roles.flatMap(({ role }) => role.permissions.map(({ permission }) => permission.slug)),
  );
  overrides
    .filter(({ permission }) => permission.schoolId === schoolId)
    .forEach(({ allowed, permission }) => {
      if (allowed) permissions.add(permission.slug);
      else permissions.delete(permission.slug);
    });
  return [...permissions].sort();
};

const normalizedNullable = (value) => (value === '' ? null : value);

const teacherPerformance = async ({ identity, teacher, classIds, now }) => {
  const periodStart = new Date(now.getTime() - 30 * DAY_MS);
  const [
    students,
    resourcesShared,
    echoes,
    achievementVerifications,
    wallPosts,
    atRiskActions,
    quizzes,
  ] = await Promise.all([
    classIds.length
      ? prisma.studentProfile.findMany({
          where: {
            schoolId: identity.schoolId,
            currentGrowthScore: { not: null },
            user: { kind: 'STUDENT', status: 'ACTIVE' },
            enrollments: { some: { isCurrent: true, classSectionId: { in: classIds } } },
          },
          select: { currentGrowthScore: true },
        })
      : [],
    prisma.resource.count({
      where: {
        schoolId: identity.schoolId,
        teacherUserId: identity.userId,
        createdAt: { gte: periodStart },
      },
    }),
    prisma.echo.findMany({
      where: {
        moderatedByUserId: identity.userId,
        moderatedAt: { gte: periodStart, not: null },
        student: { schoolId: identity.schoolId },
      },
      select: { createdAt: true, moderatedAt: true },
    }),
    prisma.achievement.count({
      where: {
        verifiedByTeacherId: teacher.id,
        verifiedAt: { gte: periodStart },
        student: { schoolId: identity.schoolId },
      },
    }),
    prisma.wallPost.count({
      where: {
        schoolId: identity.schoolId,
        authorUserId: identity.userId,
        createdAt: { gte: periodStart },
      },
    }),
    prisma.observation.count({
      where: {
        teacherUserId: identity.userId,
        type: 'CONCERN',
        createdAt: { gte: periodStart },
        student: { schoolId: identity.schoolId },
      },
    }),
    prisma.quiz.findMany({
      where: {
        schoolId: identity.schoolId,
        teacherUserId: identity.userId,
        createdAt: { gte: periodStart },
      },
      select: {
        _count: {
          select: {
            attempts: { where: { status: 'AUTO_SCORED' } },
          },
        },
        classSection: {
          select: {
            _count: { select: { enrollments: { where: { isCurrent: true } } } },
          },
        },
      },
    }),
  ]);
  const echoMinutes = echoes.flatMap((echo) =>
    echo.moderatedAt
      ? [Math.max(0, (echo.moderatedAt.getTime() - echo.createdAt.getTime()) / 60_000)]
      : [],
  );
  const attempted = quizzes.reduce((total, quiz) => total + quiz._count.attempts, 0);
  const opportunities = quizzes.reduce(
    (total, quiz) => total + quiz.classSection._count.enrollments,
    0,
  );
  return {
    periodStart,
    periodEnd: now,
    avgStudentGrowth: round(
      average(students.map(({ currentGrowthScore }) => Number(currentGrowthScore))),
    ),
    resourcesShared,
    echoReviewSpeedMinutes: echoMinutes.length ? Math.round(average(echoMinutes)) : null,
    achievementVerifications,
    wallPosts,
    atRiskActions,
    quizzesCreated: quizzes.length,
    attemptRate: opportunities ? round((attempted / opportunities) * 100) : null,
  };
};

const adminHealth = async (schoolId) => {
  const [
    activeStudents,
    activeTeachers,
    activeClasses,
    unresolvedAnomalies,
    pendingWallPosts,
    growth,
  ] = await Promise.all([
    prisma.studentProfile.count({
      where: { schoolId, user: { kind: 'STUDENT', status: 'ACTIVE' } },
    }),
    prisma.teacherProfile.count({
      where: { schoolId, user: { kind: 'TEACHER', status: 'ACTIVE' } },
    }),
    prisma.classSection.count({ where: { schoolId, isActive: true } }),
    prisma.anomalyFlag.count({
      where: { cycle: { schoolId }, resolvedAt: null },
    }),
    prisma.wallPost.count({
      where: { schoolId, status: { in: ['PENDING_REVIEW', 'REQUESTED_CHANGES'] } },
    }),
    prisma.studentProfile.aggregate({
      where: { schoolId, currentGrowthScore: { not: null } },
      _avg: { currentGrowthScore: true },
    }),
  ]);
  return {
    activeStudents,
    activeTeachers,
    activeClasses,
    unresolvedAnomalies,
    pendingWallPosts,
    averageGrowthScore: round(growth._avg.currentGrowthScore),
  };
};

const userSelect = (now, schoolId) => ({
  id: true,
  kind: true,
  fullName: true,
  email: true,
  phone: true,
  avatarUrl: true,
  school: { select: { id: true, name: true, slug: true, logoUrl: true } },
  roles: {
    where: { ...activeRole(now), role: { schoolId } },
    orderBy: [{ role: { name: 'asc' } }, { id: 'asc' }],
    select: {
      role: {
        select: {
          id: true,
          slug: true,
          name: true,
          isSystem: true,
          permissions: {
            orderBy: { permission: { slug: 'asc' } },
            select: { permission: { select: { slug: true } } },
          },
        },
      },
    },
  },
  permissionOverrides: {
    where: { permission: { schoolId } },
    select: {
      allowed: true,
      permission: { select: { schoolId: true, slug: true } },
    },
  },
  teacherProfile: {
    select: {
      id: true,
      employeeNo: true,
      title: true,
      experience: true,
      education: true,
      bio: true,
      joinedOn: true,
      assignments: {
        where: activeDate(now),
        orderBy: [{ classSection: { displayName: 'asc' } }, { role: 'asc' }],
        select: {
          role: true,
          isPrimary: true,
          classSection: {
            select: { id: true, displayName: true, academicYear: { select: { name: true } } },
          },
        },
      },
      subjectMappings: {
        where: activeDate(now),
        orderBy: [{ classSubject: { classSection: { displayName: 'asc' } } }, { id: 'asc' }],
        select: {
          isPrimary: true,
          classSubject: {
            select: {
              id: true,
              classSection: { select: { id: true, displayName: true } },
              subject: { select: { id: true, name: true, code: true } },
            },
          },
        },
      },
    },
  },
  adminProfile: {
    select: { employeeNo: true, kind: true, years: true, bio: true },
  },
});

export class StaffProfileService {
  static async getTeacher(teacherUserId, actor, now = new Date()) {
    const administrator = identityFor(actor);
    if (!['PRINCIPAL', 'SCHOOL_ADMIN'].includes(administrator.kind)) {
      throw new CustomError('Faculty profiles are restricted to school administrators', 403);
    }
    const user = await prisma.user.findFirst({
      where: {
        id: teacherUserId,
        schoolId: administrator.schoolId,
        kind: 'TEACHER',
      },
      select: userSelect(now, administrator.schoolId),
    });
    if (!user?.teacherProfile) throw new CustomError('Faculty profile not found', 404);
    const targetIdentity = {
      userId: user.id,
      schoolId: administrator.schoolId,
      kind: 'TEACHER',
    };
    const classIds = [
      ...new Set([
        ...user.teacherProfile.assignments.map(({ classSection }) => classSection.id),
        ...user.teacherProfile.subjectMappings.map(
          ({ classSubject }) => classSubject.classSection.id,
        ),
      ]),
    ];
    return {
      user: {
        id: user.id,
        kind: user.kind,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
      },
      school: user.school,
      roles: roleProjection(user.roles),
      permissions: effectivePermissions(
        user.roles,
        user.permissionOverrides,
        administrator.schoolId,
      ),
      profile: {
        employeeNo: user.teacherProfile.employeeNo,
        title: user.teacherProfile.title,
        experience: user.teacherProfile.experience,
        education: user.teacherProfile.education,
        bio: user.teacherProfile.bio,
        joinedOn: user.teacherProfile.joinedOn,
      },
      assignments: {
        classes: user.teacherProfile.assignments,
        subjects: user.teacherProfile.subjectMappings,
      },
      performance: await teacherPerformance({
        identity: targetIdentity,
        teacher: user.teacherProfile,
        classIds,
        now,
      }),
      privacy:
        'Performance metrics use school activity only; private Work Update text and totals are excluded.',
    };
  }

  static async getOwn(actor, now = new Date()) {
    const identity = identityFor(actor);
    const user = await prisma.user.findFirst({
      where: {
        id: identity.userId,
        schoolId: identity.schoolId,
        kind: identity.kind,
        status: 'ACTIVE',
      },
      select: userSelect(now, identity.schoolId),
    });
    if (!user) throw new CustomError('Active staff profile is unavailable', 404);
    const roles = roleProjection(user.roles);
    const base = {
      user: {
        id: user.id,
        kind: user.kind,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
      },
      school: user.school,
      roles,
      permissions: effectivePermissions(user.roles, user.permissionOverrides, identity.schoolId),
    };
    if (identity.kind === 'TEACHER') {
      if (!user.teacherProfile) throw new CustomError('Teacher profile is unavailable', 404);
      const classIds = [
        ...new Set([
          ...user.teacherProfile.assignments.map(({ classSection }) => classSection.id),
          ...user.teacherProfile.subjectMappings.map(
            ({ classSubject }) => classSubject.classSection.id,
          ),
        ]),
      ];
      return {
        ...base,
        profile: {
          employeeNo: user.teacherProfile.employeeNo,
          title: user.teacherProfile.title,
          experience: user.teacherProfile.experience,
          education: user.teacherProfile.education,
          bio: user.teacherProfile.bio,
          joinedOn: user.teacherProfile.joinedOn,
        },
        assignments: {
          classes: user.teacherProfile.assignments,
          subjects: user.teacherProfile.subjectMappings,
        },
        performance: await teacherPerformance({
          identity,
          teacher: user.teacherProfile,
          classIds,
          now,
        }),
        privacy:
          'Performance metrics use school activity only; private Work Update text and totals are excluded.',
      };
    }
    return {
      ...base,
      profile: {
        employeeNo: user.adminProfile?.employeeNo ?? null,
        title: identity.kind === 'PRINCIPAL' ? 'Principal' : 'School Admin',
        years: user.adminProfile?.years ?? null,
        bio: user.adminProfile?.bio ?? null,
      },
      health: await adminHealth(identity.schoolId),
    };
  }

  static async updateOwn(input, actor) {
    const identity = identityFor(actor);
    if (identity.kind === 'TEACHER' && Object.hasOwn(input, 'years')) {
      throw new CustomError('Teacher profiles do not accept administrator fields', 400);
    }
    if (
      identity.kind !== 'TEACHER' &&
      ['title', 'experience', 'education'].some((key) => Object.hasOwn(input, key))
    ) {
      throw new CustomError('Administrator profiles do not accept teacher fields', 400);
    }
    return prisma.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({
        where: {
          id: identity.userId,
          schoolId: identity.schoolId,
          kind: identity.kind,
          status: 'ACTIVE',
        },
        select: { id: true, teacherProfile: { select: { id: true } }, adminProfile: true },
      });
      if (!existing) throw new CustomError('Active staff profile is unavailable', 404);
      const changedFields = [];
      if (Object.hasOwn(input, 'phone')) {
        await tx.user.update({
          where: { id: existing.id },
          data: { phone: normalizedNullable(input.phone) },
        });
        changedFields.push('phone');
      }
      if (identity.kind === 'TEACHER') {
        if (!existing.teacherProfile) throw new CustomError('Teacher profile is unavailable', 404);
        const profileData = Object.fromEntries(
          ['title', 'experience', 'education', 'bio'].flatMap((key) =>
            Object.hasOwn(input, key) ? [[key, normalizedNullable(input[key])]] : [],
          ),
        );
        if (Object.keys(profileData).length) {
          await tx.teacherProfile.update({
            where: { id: existing.teacherProfile.id },
            data: profileData,
          });
          changedFields.push(...Object.keys(profileData));
        }
      } else {
        const profileData = Object.fromEntries(
          ['years', 'bio'].flatMap((key) =>
            Object.hasOwn(input, key) ? [[key, normalizedNullable(input[key])]] : [],
          ),
        );
        if (Object.keys(profileData).length) {
          await tx.adminProfile.upsert({
            where: { userId: existing.id },
            create: {
              userId: existing.id,
              schoolId: identity.schoolId,
              kind: identity.kind,
              ...profileData,
            },
            update: profileData,
          });
          changedFields.push(...Object.keys(profileData));
        }
      }
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'UPDATE',
          entityType: 'StaffProfile',
          entityId: identity.userId,
          after: { changedFields: [...new Set(changedFields)].sort() },
          metadata: { source: 'staff-self-profile' },
        },
      });
      return { updated: true, changedFields: [...new Set(changedFields)].sort() };
    });
  }
}
