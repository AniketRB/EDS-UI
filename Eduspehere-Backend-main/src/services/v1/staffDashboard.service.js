import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const AT_RISK_THRESHOLD = 2.5;
const DIRECTION_EPSILON = 0.05;
const DIMENSIONS = Object.freeze([
  { code: 'ACAD', name: 'Academic', weight: 0.35 },
  { code: 'ENGG', name: 'Engagement', weight: 0.3 },
  { code: 'COND', name: 'Conduct & Observation', weight: 0.2 },
  { code: 'PART', name: 'Participation & Growth', weight: 0.15 },
]);

const ACTIVITY_LABELS = Object.freeze({
  QUIZ_ATTEMPTED: 'Quiz attempted',
  QUIZ_SCORE: 'Quiz completed',
  RESOURCE_ACKNOWLEDGED: 'Learning activity acknowledged',
  HOMEWORK_SUBMITTED: 'Learning activity response submitted',
  SPARK_ATTEMPTED: 'Spark response submitted',
  SPARK_STREAK_BADGE: 'Spark streak achieved',
  ECHO_SUBMITTED: 'Echo submitted',
  ECHO_ACKNOWLEDGED: 'Echo acknowledged privately',
  ECHO_DISCARDED: 'Echo submission points reversed',
  ECHO_CLASS_PROMOTED: 'Echo promoted to the Class Wall',
  ECHO_SCHOOL_PROMOTED: 'Echo promoted to the School Wall',
  ECHO_APPROVED: 'Echo approved',
  ECHO_REMARKED: 'Echo received a teacher remark',
  ACHIEVEMENT_VERIFIED: 'Achievement verified',
  OBSERVATION_LOGGED: 'Teacher observation recorded',
  BADGE_EARNED: 'Badge earned',
  MANUAL_ADJUSTMENT: 'Admin-confirmed conduct event',
  REVERSAL: 'Prior event reversed',
});

const identityFor = (actor, allowedKinds) => {
  const identity = {
    userId: actor?.id ?? actor?.userId,
    schoolId: actor?.schoolId,
    kind: actor?.kind ?? actor?.userType,
    permissions: actor?.permissions ?? [],
  };
  if (!identity.userId || !identity.schoolId || !allowedKinds.includes(identity.kind)) {
    throw new CustomError('The requested staff context is required', 403);
  }
  return identity;
};

const utcDay = (value = new Date()) =>
  new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));

const activeAt = (at = utcDay()) => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: at } }] },
    { OR: [{ endsOn: null }, { endsOn: { gte: at } }] },
  ],
});

const average = (values) =>
  values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;

const round = (value, precision = 2) =>
  value === null || value === undefined
    ? null
    : Math.round(Number(value) * 10 ** precision) / 10 ** precision;

export const scoreBand = (score) => {
  if (score === null || score === undefined) return 'UNAVAILABLE';
  if (Number(score) >= 3.5) return 'GREEN';
  if (Number(score) >= AT_RISK_THRESHOLD) return 'AMBER';
  return 'RED';
};

export const isAtRiskGrowth = (score, direction) =>
  (score !== null && score !== undefined && Number(score) < AT_RISK_THRESHOLD) ||
  direction === 'NEEDS_ATTENTION';

export const toSafeActivity = (event) => ({
  type: event.type,
  label: ACTIVITY_LABELS[event.type] ?? 'Growth activity recorded',
  createdAt: event.createdAt,
});

const directionFromAverages = (currentValues, previousValues) => {
  const current = average(currentValues);
  const previous = average(previousValues);
  if (current === null || previous === null) return 'STEADY';
  if (current - previous > DIRECTION_EPSILON) return 'UP';
  if (previous - current > DIRECTION_EPSILON) return 'NEEDS_ATTENTION';
  return 'STEADY';
};

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const addAuthority = (authority, classSectionId) => {
  if (!authority.has(classSectionId)) {
    authority.set(classSectionId, {
      roles: new Set(),
      mappedSubjectIds: new Set(),
      primary: false,
    });
  }
  return authority.get(classSectionId);
};

const teacherContext = async (actor) => {
  const identity = identityFor(actor, ['TEACHER']);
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
        ...activeAt(),
        classSection: { schoolId: identity.schoolId, isActive: true },
      },
      select: { classSectionId: true, role: true, isPrimary: true },
    }),
    prisma.subjectTeacherMapping.findMany({
      where: {
        teacherId: teacher.id,
        ...activeAt(),
        classSubject: { classSection: { schoolId: identity.schoolId, isActive: true } },
      },
      select: {
        classSubjectId: true,
        isPrimary: true,
        classSubject: { select: { classSectionId: true } },
      },
    }),
  ]);

  const authority = new Map();
  assignments.forEach((assignment) => {
    const row = addAuthority(authority, assignment.classSectionId);
    row.roles.add(assignment.role);
    row.primary ||= assignment.isPrimary;
  });
  mappings.forEach((mapping) => {
    const row = addAuthority(authority, mapping.classSubject.classSectionId);
    row.mappedSubjectIds.add(mapping.classSubjectId);
    row.primary ||= mapping.isPrimary;
  });

  const classes = authority.size
    ? await prisma.classSection.findMany({
        where: {
          schoolId: identity.schoolId,
          id: { in: [...authority.keys()] },
          isActive: true,
        },
        orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          displayName: true,
          roomNo: true,
          academicYear: { select: { id: true, name: true, isCurrent: true } },
          gradeLevel: { select: { id: true, name: true, gradeNumber: true } },
          section: { select: { id: true, name: true } },
          classSubjects: {
            where: { subject: { isActive: true } },
            orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
            select: {
              id: true,
              subject: { select: { id: true, name: true, code: true } },
            },
          },
        },
      })
    : [];

  return { identity, teacher, authority, classes };
};

const mappedClass = (classSection, classAuthority) => {
  const roles = [...classAuthority.roles].sort();
  const canViewAllSubjects = roles.some((role) => ['CLASS_TEACHER', 'CO_TEACHER'].includes(role));
  return {
    id: classSection.id,
    displayName: classSection.displayName,
    roomNo: classSection.roomNo,
    academicYear: classSection.academicYear,
    gradeLevel: classSection.gradeLevel,
    section: classSection.section,
    roles,
    primary: classAuthority.primary,
    subjects: canViewAllSubjects
      ? classSection.classSubjects
      : classSection.classSubjects.filter(({ id }) => classAuthority.mappedSubjectIds.has(id)),
  };
};

const classEnrollments = (schoolId, classSectionIds) =>
  classSectionIds.length
    ? prisma.studentEnrollment.findMany({
        where: {
          classSectionId: { in: classSectionIds },
          isCurrent: true,
          classSection: { schoolId, isActive: true },
          student: {
            schoolId,
            user: { schoolId, kind: 'STUDENT', status: 'ACTIVE' },
          },
        },
        orderBy: [{ classSectionId: 'asc' }, { rollNo: 'asc' }, { studentId: 'asc' }],
        select: {
          id: true,
          classSectionId: true,
          rollNo: true,
          student: {
            select: {
              id: true,
              admissionNo: true,
              rollNo: true,
              currentGrowthScore: true,
              currentGrowthState: true,
              user: { select: { id: true, fullName: true, avatarUrl: true } },
            },
          },
        },
      })
    : [];

const snapshotHistory = async (schoolId, studentIds) => {
  if (!studentIds.length) return new Map();
  const rows = await prisma.growthScoreSnapshot.findMany({
    where: {
      studentId: { in: studentIds },
      isCurrent: true,
      cycle: { schoolId },
    },
    orderBy: [{ cycle: { endsOn: 'desc' } }, { computedAt: 'desc' }, { id: 'desc' }],
    select: {
      id: true,
      studentId: true,
      overallScore: true,
      direction: true,
      computedAt: true,
      cycle: {
        select: { id: true, cycleNumber: true, startsOn: true, endsOn: true, status: true },
      },
    },
  });
  return rows.reduce((history, snapshot) => {
    const values = history.get(snapshot.studentId) ?? [];
    values.push(snapshot);
    history.set(snapshot.studentId, values);
    return history;
  }, new Map());
};

const growthForEnrollment = (enrollment, histories) => {
  const history = histories.get(enrollment.student.id) ?? [];
  const current = history[0] ?? null;
  const previous = history[1] ?? null;
  const score = current
    ? Number(current.overallScore)
    : enrollment.student.currentGrowthScore === null
      ? null
      : Number(enrollment.student.currentGrowthScore);
  const direction = current?.direction ?? (score === null ? null : 'STEADY');
  return { current, previous, score, direction };
};

const safeStudentRow = (enrollment, histories) => {
  const growth = growthForEnrollment(enrollment, histories);
  return {
    studentId: enrollment.student.id,
    studentUserId: enrollment.student.user.id,
    fullName: enrollment.student.user.fullName,
    avatarUrl: enrollment.student.user.avatarUrl,
    rollNo: enrollment.rollNo ?? enrollment.student.rollNo,
    admissionNo: enrollment.student.admissionNo,
    score: round(growth.score),
    state: enrollment.student.currentGrowthState,
    direction: growth.direction,
    scoreBand: scoreBand(growth.score),
    atRisk: isAtRiskGrowth(growth.score, growth.direction),
    positiveMomentum: growth.direction === 'UP',
  };
};

const teacherObservationStats = (observations) =>
  observations.reduce((stats, observation) => {
    const current = stats.get(observation.studentId) ?? {
      observationCount: 0,
      lastObservationAt: null,
    };
    current.observationCount += 1;
    if (!current.lastObservationAt || observation.createdAt > current.lastObservationAt) {
      current.lastObservationAt = observation.createdAt;
    }
    stats.set(observation.studentId, current);
    return stats;
  }, new Map());

const teacherPriorityReason = (student) => {
  if (student.score !== null && Number(student.score) < AT_RISK_THRESHOLD) return 'AT_RISK';
  if (student.direction === 'NEEDS_ATTENTION') return 'NEEDS_ATTENTION';
  if (!student.observationCount) return 'NEEDS_OBSERVATION';
  if (student.positiveMomentum) return 'POSITIVE_MOMENTUM';
  return 'ON_TRACK';
};

const priorityRank = Object.freeze({
  AT_RISK: 0,
  NEEDS_ATTENTION: 1,
  NEEDS_OBSERVATION: 2,
  POSITIVE_MOMENTUM: 3,
  ON_TRACK: 4,
});

const teacherGrowthInsights = (items, dimensionScores) => {
  const calculated = items.filter(({ score }) => score !== null);
  const observed = items.filter(({ observationCount }) => observationCount > 0);
  const dimensionsByCode = dimensionScores.reduce((groups, score) => {
    const values = groups.get(score.dimension.code) ?? [];
    values.push(Number(score.value));
    groups.set(score.dimension.code, values);
    return groups;
  }, new Map());
  const priorities = items
    .filter(({ priorityReason }) => priorityReason !== 'ON_TRACK')
    .sort(
      (left, right) =>
        priorityRank[left.priorityReason] - priorityRank[right.priorityReason] ||
        (left.score ?? 99) - (right.score ?? 99) ||
        left.fullName.localeCompare(right.fullName),
    )
    .slice(0, 5);

  return {
    totalStudents: items.length,
    calculatedCount: calculated.length,
    atRiskCount: items.filter(({ atRisk }) => atRisk).length,
    momentumCount: items.filter(({ positiveMomentum }) => positiveMomentum).length,
    needsAttentionCount: items.filter(({ direction }) => direction === 'NEEDS_ATTENTION').length,
    onTrackCount: items.filter(({ scoreBand }) => scoreBand === 'GREEN').length,
    observedStudentCount: observed.length,
    observationCoveragePercent: items.length ? round((observed.length / items.length) * 100, 1) : 0,
    recentObservationCount: items.reduce((total, item) => total + item.observationCount, 0),
    dimensions: DIMENSIONS.map((dimension) => {
      const averageScore = average(dimensionsByCode.get(dimension.code) ?? []);
      return {
        code: dimension.code,
        name: dimension.name,
        averageScore: round(averageScore),
        averagePercent: averageScore === null ? null : round((averageScore / 5) * 100, 1),
      };
    }),
    priorities,
  };
};

const buildClassSummaries = (classes, authority, enrollments, histories) =>
  classes.map((classSection) => {
    const rows = enrollments.filter(({ classSectionId }) => classSectionId === classSection.id);
    const students = rows.map((row) => safeStudentRow(row, histories));
    const currentValues = students.map(({ score }) => score).filter((score) => score !== null);
    const previousValues = rows
      .map((row) => growthForEnrollment(row, histories).previous?.overallScore)
      .filter((score) => score !== null && score !== undefined)
      .map(Number);
    return {
      ...mappedClass(classSection, authority.get(classSection.id)),
      studentCount: students.length,
      averageGrowthScore: round(average(currentValues)),
      direction: directionFromAverages(currentValues, previousValues),
      atRiskCount: students.filter(({ atRisk }) => atRisk).length,
    };
  });

const mappedDataset = async (context) => {
  const enrollments = await classEnrollments(
    context.identity.schoolId,
    context.classes.map(({ id }) => id),
  );
  const histories = await snapshotHistory(context.identity.schoolId, [
    ...new Set(enrollments.map(({ student }) => student.id)),
  ]);
  return {
    enrollments,
    histories,
    classSummaries: buildClassSummaries(context.classes, context.authority, enrollments, histories),
  };
};

const teacherQuickActions = (permissions) => {
  const permissionSet = new Set(permissions);
  return [
    { key: 'CREATE_QUIZ', label: 'Create Quiz', permission: 'quiz:manage' },
    { key: 'MODERATE_SPARK', label: 'Moderate Spark', permission: 'spark:moderate' },
    { key: 'ASK_A_RESPONSE', label: 'Ask a Response', permission: 'wall:submit' },
  ].filter(({ permission }) => permissionSet.has(permission));
};

const schoolDataset = async (identity) => {
  const classes = await prisma.classSection.findMany({
    where: {
      schoolId: identity.schoolId,
      isActive: true,
      academicYear: { isCurrent: true },
    },
    orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
    select: { id: true, displayName: true, roomNo: true },
  });
  const enrollments = await classEnrollments(
    identity.schoolId,
    classes.map(({ id }) => id),
  );
  const histories = await snapshotHistory(identity.schoolId, [
    ...new Set(enrollments.map(({ student }) => student.id)),
  ]);
  const rankings = classes.map((classSection) => {
    const rows = enrollments.filter(({ classSectionId }) => classSectionId === classSection.id);
    const students = rows.map((row) => safeStudentRow(row, histories));
    const scores = students.map(({ score }) => score).filter((score) => score !== null);
    const previousScores = rows
      .map((row) => growthForEnrollment(row, histories).previous?.overallScore)
      .filter((score) => score !== null && score !== undefined)
      .map(Number);
    return {
      classSectionId: classSection.id,
      displayName: classSection.displayName,
      studentCount: students.length,
      averageGrowthScore: round(average(scores)),
      direction: directionFromAverages(scores, previousScores),
      atRiskCount: students.filter(({ atRisk }) => atRisk).length,
    };
  });
  rankings.sort(
    (left, right) =>
      (right.averageGrowthScore ?? -1) - (left.averageGrowthScore ?? -1) ||
      left.displayName.localeCompare(right.displayName),
  );
  return { classes, enrollments, histories, rankings };
};

const currentCycleProgress = async (identity) => {
  const now = utcDay();
  const cycle = await prisma.growthCycle.findFirst({
    where: { schoolId: identity.schoolId, academicYear: { isCurrent: true } },
    orderBy: [{ startsOn: 'desc' }, { cycleNumber: 'desc' }],
    select: {
      id: true,
      cycleNumber: true,
      startsOn: true,
      endsOn: true,
      status: true,
      lastRecalculatedAt: true,
      lockedAt: true,
    },
  });
  if (!cycle) return null;
  const totalDays = Math.round((cycle.endsOn - cycle.startsOn) / DAY_MS) + 1;
  const daysElapsed = Math.max(
    0,
    Math.min(totalDays, Math.floor((now - cycle.startsOn) / DAY_MS) + 1),
  );
  return {
    ...cycle,
    daysElapsed,
    totalDays,
    canRecalculate: identity.permissions.includes('growth:manage') && cycle.status !== 'LOCKED',
  };
};

const adminAlerts = async (schoolId) => {
  const [criticalDrops, tierTwoConcerns, pendingWall, achievementAnomalies, otherAnomalies, echo] =
    await Promise.all([
      prisma.dropSubmission.count({
        where: {
          schoolId,
          status: { in: ['REVIEWING', 'ESCALATED'] },
          category: { slug: 'bullying-safety' },
        },
      }),
      prisma.concernEscalation.count({
        where: {
          cycle: { schoolId },
          tier: 'TIER_2',
          resolvedAt: null,
          status: { notIn: ['RESOLVED', 'ARCHIVED', 'CANCELLED'] },
        },
      }),
      prisma.wallPost.count({ where: { schoolId, status: 'PENDING_REVIEW' } }),
      prisma.anomalyFlag.count({
        where: {
          cycle: { schoolId },
          principalVisible: true,
          resolvedAt: null,
          type: {
            in: ['ACHIEVEMENT_CYCLE_SPIKE', 'ACHIEVEMENT_CONSECUTIVE_VERIFIER'],
          },
        },
      }),
      prisma.anomalyFlag.count({
        where: {
          cycle: { schoolId },
          principalVisible: true,
          resolvedAt: null,
          type: { notIn: ['ACHIEVEMENT_CYCLE_SPIKE', 'ACHIEVEMENT_CONSECUTIVE_VERIFIER'] },
        },
      }),
      prisma.echo.count({
        where: {
          classSection: { schoolId },
          status: 'APPROVED',
          schoolWideVisible: false,
          featuredOnWall: false,
        },
      }),
    ]);
  const feed = [
    {
      key: 'CRITICAL_DROP',
      severity: 'CRITICAL',
      label: 'Bullying & Safety',
      count: criticalDrops,
    },
    {
      key: 'TIER_2_CONCERN',
      severity: 'WARNING',
      label: 'Tier 2 concerns awaiting action',
      count: tierTwoConcerns,
    },
    {
      key: 'PENDING_WALL',
      severity: 'INFO',
      label: 'School Wall posts pending review',
      count: pendingWall,
    },
    {
      key: 'ACHIEVEMENT_ANOMALY',
      severity: 'WARNING',
      label: 'Achievement anomalies',
      count: achievementAnomalies,
    },
    {
      key: 'GROWTH_ANOMALY',
      severity: 'WARNING',
      label: 'Growth anomalies',
      count: otherAnomalies,
    },
    {
      key: 'SCHOOL_ECHO',
      severity: 'INFO',
      label: 'School Echo nominations pending',
      count: echo,
    },
  ];
  return {
    openCount: feed.reduce((total, item) => total + item.count, 0),
    feed,
    pendingActions: {
      criticalDrops,
      tierTwoConcerns,
      pendingWallPosts: pendingWall,
      achievementAnomalies,
      growthAnomalies: otherAnomalies,
      echoNominations: echo,
    },
  };
};

const countBy = (rows, key) =>
  rows.reduce((counts, row) => {
    const value = row[key];
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    return counts;
  }, new Map());

const staffActivityDataset = async (identity, query, now = new Date()) => {
  const where = {
    schoolId: identity.schoolId,
    user: {
      schoolId: identity.schoolId,
      kind: 'TEACHER',
      status: 'ACTIVE',
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
  };
  const skip = (query.page - 1) * query.limit;
  const [teachers, total] = await prisma.$transaction([
    prisma.teacherProfile.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ user: { fullName: 'asc' } }, { id: 'asc' }],
      select: {
        id: true,
        userId: true,
        employeeNo: true,
        title: true,
        user: { select: { fullName: true, avatarUrl: true } },
      },
    }),
    prisma.teacherProfile.count({ where }),
  ]);
  if (!teachers.length) {
    return {
      items: [],
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: 0,
      }),
      periodStart: new Date(now.getTime() - 30 * DAY_MS),
      periodEnd: now,
      privacy:
        'Staff activity uses school-system events only; private Work Update text and totals are excluded.',
    };
  }

  const periodStart = new Date(now.getTime() - 30 * DAY_MS);
  const teacherIds = teachers.map(({ id }) => id);
  const teacherUserIds = teachers.map(({ userId }) => userId);
  const [
    assignments,
    subjectMappings,
    resources,
    echoes,
    achievements,
    wallPosts,
    observations,
    quizzes,
  ] = await Promise.all([
    prisma.teacherAssignment.findMany({
      where: { teacherId: { in: teacherIds }, ...activeAt(utcDay(now)) },
      select: { teacherId: true, classSectionId: true },
    }),
    prisma.subjectTeacherMapping.findMany({
      where: { teacherId: { in: teacherIds }, ...activeAt(utcDay(now)) },
      select: {
        teacherId: true,
        classSubject: { select: { classSectionId: true } },
      },
    }),
    prisma.resource.findMany({
      where: {
        schoolId: identity.schoolId,
        teacherUserId: { in: teacherUserIds },
        createdAt: { gte: periodStart },
      },
      select: { teacherUserId: true },
    }),
    prisma.echo.findMany({
      where: {
        moderatedByUserId: { in: teacherUserIds },
        moderatedAt: { gte: periodStart, not: null },
        student: { schoolId: identity.schoolId },
      },
      select: { moderatedByUserId: true, createdAt: true, moderatedAt: true },
    }),
    prisma.achievement.findMany({
      where: {
        verifiedByTeacherId: { in: teacherIds },
        verifiedAt: { gte: periodStart },
        student: { schoolId: identity.schoolId },
      },
      select: { verifiedByTeacherId: true },
    }),
    prisma.wallPost.findMany({
      where: {
        schoolId: identity.schoolId,
        authorUserId: { in: teacherUserIds },
        createdAt: { gte: periodStart },
      },
      select: { authorUserId: true },
    }),
    prisma.observation.findMany({
      where: {
        teacherUserId: { in: teacherUserIds },
        type: 'CONCERN',
        createdAt: { gte: periodStart },
        student: { schoolId: identity.schoolId },
      },
      select: { teacherUserId: true },
    }),
    prisma.quiz.findMany({
      where: {
        schoolId: identity.schoolId,
        teacherUserId: { in: teacherUserIds },
        createdAt: { gte: periodStart },
      },
      select: { teacherUserId: true },
    }),
  ]);

  const classIdsByTeacher = new Map(teachers.map(({ id }) => [id, new Set()]));
  assignments.forEach(({ teacherId, classSectionId }) =>
    classIdsByTeacher.get(teacherId)?.add(classSectionId),
  );
  subjectMappings.forEach(({ teacherId, classSubject }) =>
    classIdsByTeacher.get(teacherId)?.add(classSubject.classSectionId),
  );
  const allClassIds = [...new Set([...classIdsByTeacher.values()].flatMap((ids) => [...ids]))];
  const students = allClassIds.length
    ? await prisma.studentProfile.findMany({
        where: {
          schoolId: identity.schoolId,
          currentGrowthScore: { not: null },
          user: { kind: 'STUDENT', status: 'ACTIVE' },
          enrollments: { some: { isCurrent: true, classSectionId: { in: allClassIds } } },
        },
        select: {
          currentGrowthScore: true,
          enrollments: {
            where: { isCurrent: true, classSectionId: { in: allClassIds } },
            select: { classSectionId: true },
          },
        },
      })
    : [];

  const resourcesByUser = countBy(resources, 'teacherUserId');
  const achievementsByTeacher = countBy(achievements, 'verifiedByTeacherId');
  const wallsByUser = countBy(wallPosts, 'authorUserId');
  const concernsByUser = countBy(observations, 'teacherUserId');
  const quizzesByUser = countBy(quizzes, 'teacherUserId');
  const echoMinutesByUser = echoes.reduce((values, echo) => {
    if (!echo.moderatedAt || !echo.moderatedByUserId) return values;
    const durations = values.get(echo.moderatedByUserId) ?? [];
    durations.push(Math.max(0, (echo.moderatedAt - echo.createdAt) / 60_000));
    values.set(echo.moderatedByUserId, durations);
    return values;
  }, new Map());

  return {
    items: teachers.map((teacher) => {
      const classIds = classIdsByTeacher.get(teacher.id) ?? new Set();
      const growthScores = students
        .filter((student) =>
          student.enrollments.some(({ classSectionId }) => classIds.has(classSectionId)),
        )
        .map(({ currentGrowthScore }) => Number(currentGrowthScore));
      const echoMinutes = echoMinutesByUser.get(teacher.userId) ?? [];
      return {
        teacher: {
          userId: teacher.userId,
          fullName: teacher.user.fullName,
          avatarUrl: teacher.user.avatarUrl,
          employeeNo: teacher.employeeNo,
          title: teacher.title,
        },
        mappedClassCount: classIds.size,
        metrics: {
          averageStudentGrowth: round(average(growthScores)),
          resourcesShared: resourcesByUser.get(teacher.userId) ?? 0,
          echoReviewSpeedMinutes: echoMinutes.length ? Math.round(average(echoMinutes)) : null,
          achievementVerifications: achievementsByTeacher.get(teacher.id) ?? 0,
          wallPosts: wallsByUser.get(teacher.userId) ?? 0,
          atRiskActions: concernsByUser.get(teacher.userId) ?? 0,
          quizzesCreated: quizzesByUser.get(teacher.userId) ?? 0,
        },
      };
    }),
    pagination: pagination({
      page: query.page,
      limit: query.limit,
      total,
      count: teachers.length,
    }),
    periodStart,
    periodEnd: now,
    privacy:
      'Staff activity uses school-system events only; private Work Update text and totals are excluded.',
  };
};

export class StaffDashboardService {
  static async teacherDashboard(actor) {
    const context = await teacherContext(actor);
    const datasetPromise = mappedDataset(context);
    const classTeacherIds = [...context.authority.entries()]
      .filter(([, value]) => value.roles.has('CLASS_TEACHER'))
      .map(([classSectionId]) => classSectionId);
    const [dataset, homework, workUpdates, pendingEchoCount, activeQuizCount] = await Promise.all([
      datasetPromise,
      prisma.resource.findMany({
        where: {
          schoolId: context.identity.schoolId,
          teacherUserId: context.identity.userId,
          type: {
            in: ['HOMEWORK', 'REFLECTION', 'OPINION', 'OBSERVATION', 'POLL', 'SURVEY'],
          },
          archived: false,
        },
        select: {
          id: true,
          _count: { select: { audiences: true } },
          submissions: { select: { studentId: true, status: true } },
        },
      }),
      prisma.workUpdate.findMany({
        where: { teacherUserId: context.identity.userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 3,
        select: {
          id: true,
          text: true,
          completed: true,
          private: true,
          sharedWithAdmin: true,
          createdAt: true,
        },
      }),
      classTeacherIds.length
        ? prisma.echo.count({
            where: { classSectionId: { in: classTeacherIds }, status: 'PENDING' },
          })
        : 0,
      prisma.quiz.count({
        where: {
          schoolId: context.identity.schoolId,
          teacherUserId: context.identity.userId,
          status: 'PUBLISHED',
          archivedAt: null,
          deadline: { gt: new Date() },
          OR: [{ availableFrom: null }, { availableFrom: { lte: new Date() } }],
        },
      }),
    ]);

    const submissionCounts = { ASSIGNED: 0, SUBMITTED: 0, LATE: 0, REVIEWED: 0 };
    homework
      .flatMap(({ submissions }) => submissions)
      .forEach(({ status }) => {
        submissionCounts[status] = (submissionCounts[status] ?? 0) + 1;
      });
    const assignedStudents = homework.reduce(
      (total, resource) => total + resource._count.audiences,
      0,
    );
    const submittedStudents = homework.reduce(
      (total, resource) =>
        total + new Set(resource.submissions.map(({ studentId }) => studentId)).size,
      0,
    );
    const atRiskStudents = dataset.enrollments
      .map((enrollment) => ({
        ...safeStudentRow(enrollment, dataset.histories),
        classSectionId: enrollment.classSectionId,
        className: context.classes.find(({ id }) => id === enrollment.classSectionId)?.displayName,
      }))
      .filter(({ atRisk }) => atRisk)
      .sort((left, right) => (left.score ?? 99) - (right.score ?? 99));

    return {
      scopedStudentCount: new Set(dataset.enrollments.map(({ student }) => student.id)).size,
      classSummaries: dataset.classSummaries,
      homeworkTracker: {
        homeworkCount: homework.length,
        assignedStudents,
        pendingStudents: Math.max(0, assignedStudents - submittedStudents),
        submissions: submissionCounts,
      },
      atRiskStudents: { total: atRiskStudents.length, items: atRiskStudents.slice(0, 10) },
      recentLogs: workUpdates,
      pendingEchoCount,
      activeQuizCount,
      quickActions: teacherQuickActions(context.identity.permissions),
    };
  }

  static async teacherGrowthClasses(actor) {
    const context = await teacherContext(actor);
    const dataset = await mappedDataset(context);
    return { items: dataset.classSummaries };
  }

  static async teacherGrowthStudents(classSectionId, query, actor) {
    const context = await teacherContext(actor);
    if (!context.authority.has(classSectionId)) {
      throw new CustomError('Teaching class not found', 404);
    }
    const classSection = context.classes.find(({ id }) => id === classSectionId);
    const enrollments = await classEnrollments(context.identity.schoolId, [classSectionId]);
    const studentIds = enrollments.map(({ student }) => student.id);
    const histories = await snapshotHistory(context.identity.schoolId, studentIds);
    const latestSnapshotIds = [...histories.values()]
      .map((history) => history[0]?.id)
      .filter(Boolean);
    const observationWindowStart = new Date(Date.now() - 30 * DAY_MS);
    const [observations, dimensionScores] = await Promise.all([
      studentIds.length
        ? prisma.observation.findMany({
            where: {
              studentId: { in: studentIds },
              teacherUserId: context.identity.userId,
              createdAt: { gte: observationWindowStart },
            },
            select: { studentId: true, createdAt: true },
          })
        : [],
      latestSnapshotIds.length
        ? prisma.dimensionScore.findMany({
            where: { snapshotId: { in: latestSnapshotIds } },
            select: {
              value: true,
              dimension: { select: { code: true } },
            },
          })
        : [],
    ]);
    const observationStats = teacherObservationStats(observations);
    const allItems = enrollments.map((enrollment) => {
      const student = safeStudentRow(enrollment, histories);
      const observation = observationStats.get(student.studentId) ?? {
        observationCount: 0,
        lastObservationAt: null,
      };
      const enriched = { ...student, ...observation };
      return { ...enriched, priorityReason: teacherPriorityReason(enriched) };
    });
    const insights = teacherGrowthInsights(allItems, dimensionScores);
    let items = [...allItems];
    if (query.search) {
      const search = query.search.toLocaleLowerCase();
      items = items.filter((item) =>
        [item.fullName, item.rollNo, item.admissionNo]
          .filter(Boolean)
          .some((value) => String(value).toLocaleLowerCase().includes(search)),
      );
    }
    if (query.filter === 'AT_RISK') items = items.filter(({ atRisk }) => atRisk);
    if (query.filter === 'MOMENTUM') {
      items = items.filter(({ positiveMomentum }) => positiveMomentum);
    }
    if (query.filter === 'NEEDS_ATTENTION') {
      items = items.filter(({ direction }) => direction === 'NEEDS_ATTENTION');
    }
    if (query.filter === 'NEEDS_OBSERVATION') {
      items = items.filter(({ observationCount }) => observationCount === 0);
    }
    items.sort(
      (left, right) =>
        left.fullName.localeCompare(right.fullName) ||
        left.studentId.localeCompare(right.studentId),
    );
    const total = items.length;
    const start = (query.page - 1) * query.limit;
    const pageItems = items.slice(start, start + query.limit);
    return {
      class: mappedClass(classSection, context.authority.get(classSectionId)),
      filter: query.filter,
      insights,
      items: pageItems,
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: pageItems.length,
      }),
    };
  }

  static async teacherGrowthStudentDetail(studentId, query, actor) {
    const context = await teacherContext(actor);
    const enrollment = await prisma.studentEnrollment.findFirst({
      where: {
        studentId,
        classSectionId: { in: [...context.authority.keys()] },
        isCurrent: true,
        student: {
          schoolId: context.identity.schoolId,
          user: { schoolId: context.identity.schoolId, kind: 'STUDENT', status: 'ACTIVE' },
        },
      },
      select: {
        classSectionId: true,
        rollNo: true,
        student: {
          select: {
            id: true,
            admissionNo: true,
            rollNo: true,
            currentGrowthScore: true,
            currentGrowthState: true,
            user: { select: { id: true, fullName: true, avatarUrl: true } },
          },
        },
      },
    });
    if (!enrollment) throw new CustomError('Assigned student not found', 404);

    const classSection = context.classes.find(({ id }) => id === enrollment.classSectionId);
    const classAuthority = context.authority.get(enrollment.classSectionId);
    const canViewAllSubjects = [...classAuthority.roles].some((role) =>
      ['CLASS_TEACHER', 'CO_TEACHER'].includes(role),
    );
    const histories = await snapshotHistory(context.identity.schoolId, [studentId]);
    const latestSnapshotId = histories.get(studentId)?.[0]?.id;
    const allowedSubjectIds = canViewAllSubjects
      ? classSection.classSubjects.map(({ id }) => id)
      : [...classAuthority.mappedSubjectIds];
    const [dimensionScores, activity, observations, attempts] = await Promise.all([
      latestSnapshotId
        ? prisma.dimensionScore.findMany({
            where: { snapshotId: latestSnapshotId },
            select: {
              value: true,
              insight: true,
              actionableTip: true,
              dimension: { select: { code: true, name: true } },
            },
          })
        : [],
      prisma.activityEvent.findMany({
        where: { schoolId: context.identity.schoolId, studentId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: query.activityLimit,
        select: { type: true, createdAt: true },
      }),
      prisma.observation.findMany({
        where: { studentId, teacherUserId: context.identity.userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: query.observationLimit,
        select: {
          id: true,
          type: true,
          note: true,
          rating: true,
          weighted: true,
          awardedPoints: true,
          createdAt: true,
          tag: { select: { slug: true, label: true, type: true } },
          tags: {
            select: { tag: { select: { slug: true, label: true, type: true } } },
          },
        },
      }),
      prisma.quizAttempt.findMany({
        where: {
          studentId,
          status: { in: ['SUBMITTED', 'AUTO_SCORED'] },
          quiz: {
            schoolId: context.identity.schoolId,
            classSectionId: enrollment.classSectionId,
            ...(canViewAllSubjects ? {} : { classSubjectId: { in: allowedSubjectIds } }),
          },
        },
        orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
        select: {
          score: true,
          maxScore: true,
          quiz: {
            select: {
              classSubject: {
                select: { id: true, subject: { select: { id: true, name: true, code: true } } },
              },
            },
          },
        },
      }),
    ]);

    const dimensionByCode = new Map(dimensionScores.map((score) => [score.dimension.code, score]));
    const subjectGroups = new Map();
    attempts.forEach((attempt) => {
      const classSubject = attempt.quiz.classSubject;
      const key = classSubject?.id ?? 'GENERAL';
      const group = subjectGroups.get(key) ?? {
        classSubjectId: classSubject?.id ?? null,
        subject: classSubject?.subject ?? { id: null, name: 'General', code: null },
        attempts: 0,
        score: 0,
        maxScore: 0,
      };
      group.attempts += 1;
      group.score += attempt.score;
      group.maxScore += attempt.maxScore;
      subjectGroups.set(key, group);
    });
    const student = safeStudentRow(enrollment, histories);
    const permissionSet = new Set(context.identity.permissions);
    return {
      student,
      class: mappedClass(classSection, classAuthority),
      dimensions: DIMENSIONS.map((dimension) => {
        const score = dimensionByCode.get(dimension.code);
        return {
          ...dimension,
          value: score ? round(score.value) : null,
          insight: score?.insight ?? null,
          actionableTip: score?.actionableTip ?? null,
        };
      }),
      recentActivity: activity.map(toSafeActivity),
      ownObservations: observations,
      subjectPerformance: [...subjectGroups.values()]
        .map((group) => ({
          classSubjectId: group.classSubjectId,
          subject: group.subject,
          attempts: group.attempts,
          averagePercent: group.maxScore ? round((group.score / group.maxScore) * 100, 1) : null,
        }))
        .sort((left, right) => left.subject.name.localeCompare(right.subject.name)),
      positiveMomentum: student.positiveMomentum,
      allowedActions: {
        addObservation: permissionSet.has('observation:create'),
        logAchievement:
          permissionSet.has('achievement:verify') && classAuthority.roles.has('CLASS_TEACHER'),
        viewQuizAnalytics: permissionSet.has('quiz:manage'),
      },
    };
  }

  static async adminDashboard(actor) {
    const identity = identityFor(actor, ['PRINCIPAL', 'SCHOOL_ADMIN']);
    const [dataset, alerts, cycle] = await Promise.all([
      schoolDataset(identity),
      adminAlerts(identity.schoolId),
      currentCycleProgress(identity),
    ]);
    const studentRows = dataset.enrollments.map((row) => safeStudentRow(row, dataset.histories));
    const currentScores = studentRows.map(({ score }) => score).filter((score) => score !== null);
    const previousScores = dataset.enrollments
      .map((row) => growthForEnrollment(row, dataset.histories).previous?.overallScore)
      .filter((score) => score !== null && score !== undefined)
      .map(Number);
    return {
      summary: {
        activeStudents: new Set(dataset.enrollments.map(({ student }) => student.id)).size,
        schoolAverageGrowthScore: round(average(currentScores)),
        averageDirection: directionFromAverages(currentScores, previousScores),
        atRiskClassCount: dataset.rankings.filter(({ atRiskCount }) => atRiskCount > 0).length,
        pendingWallPostCount: alerts.pendingActions.pendingWallPosts,
        openAlertCount: alerts.openCount,
      },
      alerts,
      classPerformanceRankings: dataset.rankings,
      growthCycle: cycle,
    };
  }

  static async adminGrowth(actor) {
    const identity = identityFor(actor, ['PRINCIPAL', 'SCHOOL_ADMIN']);
    const dataset = await schoolDataset(identity);
    const currentSnapshotIds = [...dataset.histories.values()]
      .map((history) => history[0]?.id)
      .filter(Boolean);
    const dimensionScores = currentSnapshotIds.length
      ? await prisma.dimensionScore.findMany({
          where: { snapshotId: { in: currentSnapshotIds } },
          select: { value: true, dimension: { select: { code: true } } },
        })
      : [];
    const scoresByDimension = dimensionScores.reduce((values, score) => {
      const items = values.get(score.dimension.code) ?? [];
      items.push(Number(score.value));
      values.set(score.dimension.code, items);
      return values;
    }, new Map());
    const students = dataset.enrollments.map((enrollment) => ({
      ...safeStudentRow(enrollment, dataset.histories),
      classSectionId: enrollment.classSectionId,
      className: dataset.classes.find(({ id }) => id === enrollment.classSectionId)?.displayName,
    }));
    const interventions = students
      .filter(({ atRisk }) => atRisk)
      .sort((left, right) => (left.score ?? 99) - (right.score ?? 99));
    const topPerformers = students
      .filter(({ score }) => score !== null)
      .sort(
        (left, right) => right.score - left.score || left.fullName.localeCompare(right.fullName),
      );
    return {
      dimensions: DIMENSIONS.map((dimension) => {
        const values = scoresByDimension.get(dimension.code) ?? [];
        const averageScore = average(values);
        return {
          ...dimension,
          weightPercent: dimension.weight * 100,
          averageScore: round(averageScore),
          averagePercent: averageScore === null ? null : round((averageScore / 5) * 100, 1),
        };
      }),
      interventions: {
        total: interventions.length,
        items: interventions.slice(0, 25),
        readOnly: false,
        availableActions: ['ALERT_CLASS_TEACHER'],
      },
      topPerformers: {
        total: topPerformers.length,
        items: topPerformers.slice(0, 10),
        readOnly: true,
        autoPublished: false,
        availableActions: [],
      },
    };
  }

  static async staffActivity(query, actor) {
    const identity = identityFor(actor, ['PRINCIPAL', 'SCHOOL_ADMIN']);
    return staffActivityDataset(identity, query);
  }

  static async alertClassTeacher(studentId, _reason, actor) {
    const identity = identityFor(actor, ['PRINCIPAL', 'SCHOOL_ADMIN']);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`growth-intervention-alert:${identity.schoolId}:${studentId}`}, 0))`;
      const student = await tx.studentProfile.findFirst({
        where: {
          id: studentId,
          schoolId: identity.schoolId,
          user: { schoolId: identity.schoolId, kind: 'STUDENT', status: 'ACTIVE' },
        },
        select: {
          id: true,
          enrollments: {
            where: {
              isCurrent: true,
              classSection: {
                schoolId: identity.schoolId,
                isActive: true,
                academicYear: { isCurrent: true },
              },
            },
            take: 1,
            select: { classSectionId: true },
          },
          growthSnapshots: {
            where: { isCurrent: true, cycle: { schoolId: identity.schoolId } },
            orderBy: [{ cycle: { endsOn: 'desc' } }, { computedAt: 'desc' }],
            take: 1,
            select: { id: true },
          },
        },
      });
      const enrollment = student?.enrollments[0];
      const snapshot = student?.growthSnapshots[0];
      if (!student || !enrollment || !snapshot) {
        throw new CustomError('A current enrolled student Growth snapshot is required', 409);
      }
      const existing = await tx.notification.findFirst({
        where: {
          schoolId: identity.schoolId,
          sourceType: 'GROWTH_INTERVENTION_ALERT',
          sourceId: snapshot.id,
        },
        select: { id: true, _count: { select: { recipients: true } } },
      });
      if (existing) {
        return {
          notificationId: existing.id,
          recipientCount: existing._count.recipients,
          idempotentReplay: true,
        };
      }

      const teachers = await tx.teacherAssignment.findMany({
        where: {
          classSectionId: enrollment.classSectionId,
          role: 'CLASS_TEACHER',
          ...activeAt(utcDay()),
          teacher: {
            schoolId: identity.schoolId,
            user: { schoolId: identity.schoolId, kind: 'TEACHER', status: 'ACTIVE' },
          },
        },
        select: { teacher: { select: { userId: true } } },
      });
      const teacherUserIds = [...new Set(teachers.map(({ teacher }) => teacher.userId))];
      if (!teacherUserIds.length) {
        throw new CustomError('No current Class Teacher is available for this student', 409);
      }
      const notification = await tx.notification.create({
        data: {
          schoolId: identity.schoolId,
          category: 'ACADEMIC',
          title: 'Growth review requested',
          body: 'An administrator requested a review of a currently mapped student’s latest Growth snapshot.',
          sourceType: 'GROWTH_INTERVENTION_ALERT',
          sourceId: snapshot.id,
          recipients: {
            create: teacherUserIds.map((userId) => ({ userId })),
          },
        },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'CREATE',
          entityType: 'GrowthInterventionAlert',
          entityId: notification.id,
          after: {
            recipientCount: teacherUserIds.length,
            reasonProvided: true,
          },
          metadata: { source: 'admin-growth-intervention' },
        },
      });
      return {
        notificationId: notification.id,
        recipientCount: teacherUserIds.length,
        idempotentReplay: false,
      };
    });
  }
}
