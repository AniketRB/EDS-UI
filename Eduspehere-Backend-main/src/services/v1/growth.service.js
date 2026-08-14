import { prisma } from '@/config/app.config.js';
import {
  GROWTH_WEIGHTS,
  calculateGrowthScore,
  growthDirection,
  scoreAcademic,
  scoreConduct,
  scoreEngagement,
  scoreParticipation,
} from '@/domain/growth/scoring.js';
import {
  growthTeamPlayerTagSlugs,
  hasThreeCycleStateConsistency,
  hasThreeCycleTeamPlayerPattern,
  isGrowthStateUpgrade,
} from '@/domain/growth/milestones.js';
import { STUDENT_NOTIFICATION_EVENTS } from '@/domain/notifications/notificationAudience.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const CYCLE_DAYS = 15;
const SCORE_JUMP_THRESHOLD = 1.2;
const OBSERVATION_COVERAGE_THRESHOLD = 0.65;
const ACHIEVEMENT_SPIKE_MULTIPLIER = 2;
const GOLD_BOOST = 20;
const GROWTH_MILESTONE_TYPES = Object.freeze([
  'GROWTH_STATE_UPGRADE',
  'GROWTH_STATE_CONSISTENCY',
  'CONSISTENT_TEAM_PLAYER',
]);

export const isAchievementCycleSpike = ({ previousVerifiedCount, currentVerifiedCount }) =>
  previousVerifiedCount >= 1 &&
  currentVerifiedCount >= previousVerifiedCount * ACHIEVEMENT_SPIKE_MULTIPLIER;

const actorScope = (actor, expectedKind) => {
  const userId = actor?.id ?? actor?.userId;
  if (!userId || !actor?.schoolId || actor.kind === 'SYSTEM_ADMIN') {
    throw new CustomError('A school tenant context is required', 403);
  }
  if (expectedKind && actor.kind !== expectedKind) {
    throw new CustomError(`${expectedKind} access is required`, 403);
  }
  return { userId, schoolId: actor.schoolId };
};

const utcDate = (value) => {
  const date = value instanceof Date ? new Date(value) : new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw new CustomError('A valid calendar date is required', 400);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

const todayUtc = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS);
const toIsoDate = (date) => new Date(date).toISOString().slice(0, 10);
const inCycleWindow = (date, cycle) => date >= cycle.startsOn && date <= cycle.endsOn;

const publicCycle = (cycle, now = todayUtc()) => {
  let effectiveStatus = cycle.status;
  if (cycle.status !== 'LOCKED' && cycle.status !== 'COMPUTED') {
    if (now < cycle.startsOn) effectiveStatus = 'PLANNED';
    else if (now > cycle.endsOn) effectiveStatus = 'FROZEN';
    else effectiveStatus = 'OPEN';
  }
  return {
    id: cycle.id,
    academicYearId: cycle.academicYearId,
    academicTermId: cycle.academicTermId,
    cycleNumber: cycle.cycleNumber,
    startsOn: cycle.startsOn,
    endsOn: cycle.endsOn,
    status: cycle.status,
    effectiveStatus,
    lastRecalculatedAt: cycle.lastRecalculatedAt,
    lockedAt: cycle.lockedAt,
  };
};

const audit = (tx, { schoolId, actorUserId, action, entityType, entityId, before, after }) =>
  tx.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action,
      entityType,
      entityId,
      before,
      after,
      metadata: { source: 'growth-cycle-integrity' },
    },
  });

const cycleSelect = {
  id: true,
  schoolId: true,
  academicYearId: true,
  academicTermId: true,
  cycleNumber: true,
  startsOn: true,
  endsOn: true,
  status: true,
  lastRecalculatedAt: true,
  lockedAt: true,
};

const getCycle = async (tx, cycleId, schoolId) => {
  const cycle = await tx.growthCycle.findFirst({
    where: { id: cycleId, schoolId },
    select: cycleSelect,
  });
  if (!cycle) throw new CustomError('Growth cycle not found', 404);
  return cycle;
};

const assertCycleMutable = (cycle) => {
  if (cycle.status === 'LOCKED') throw new CustomError('Locked Growth cycles are immutable', 409);
};

const growthSettings = Object.freeze({
  maximumObservations: 2,
  maximumAchievements: 3,
  minimumQuizAttempts: 2,
  penaltyPerIncident: -5,
  maximumIncidentPenalty: -15,
});

const activeDateWindow = (date) => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: date } }] },
    { OR: [{ endsOn: null }, { endsOn: { gte: date } }] },
  ],
});

const requireMappedTeacher = async (tx, { userId, schoolId, classSectionId }, date) => {
  const teacher = await tx.teacherProfile.findFirst({
    where: { userId, schoolId, user: { status: 'ACTIVE', kind: 'TEACHER' } },
    select: { id: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);

  const [assignment, subjectMapping] = await Promise.all([
    tx.teacherAssignment.findFirst({
      where: {
        teacherId: teacher.id,
        classSectionId,
        ...activeDateWindow(date),
      },
      select: { id: true },
    }),
    tx.subjectTeacherMapping.findFirst({
      where: {
        teacherId: teacher.id,
        classSubject: { classSectionId },
        ...activeDateWindow(date),
      },
      select: { id: true },
    }),
  ]);
  if (!assignment && !subjectMapping) {
    throw new CustomError('A current class or subject relationship is required', 403);
  }
  return teacher;
};

const createConcernEscalations = async (tx, { cycle, studentId, teacherUserId, concernCount }) => {
  const tierOne = await tx.concernEscalation.findFirst({
    where: { studentId, cycleId: cycle.id, tier: 'TIER_1' },
    select: { id: true },
  });
  if (tierOne) {
    await tx.concernEscalation.update({
      where: { id: tierOne.id },
      data: { metadata: { concernCount } },
    });
  } else {
    await tx.concernEscalation.create({
      data: {
        studentId,
        cycleId: cycle.id,
        tier: 'TIER_1',
        triggeredByUserId: teacherUserId,
        metadata: { concernCount: 1 },
      },
    });
  }
  if (concernCount < 2) return null;

  const admins = await tx.user.findMany({
    where: {
      schoolId: cycle.schoolId,
      status: 'ACTIVE',
      kind: { in: ['PRINCIPAL', 'SCHOOL_ADMIN'] },
    },
    select: { id: true },
  });
  const existingEscalation = await tx.concernEscalation.findFirst({
    where: { studentId, cycleId: cycle.id, tier: 'TIER_2' },
  });
  const escalation = existingEscalation
    ? await tx.concernEscalation.update({
        where: { id: existingEscalation.id },
        data: {
          metadata: { concernCount, acknowledgementRequired: true },
          notifiedParties: admins.map((admin) => admin.id),
        },
      })
    : await tx.concernEscalation.create({
        data: {
          studentId,
          cycleId: cycle.id,
          tier: 'TIER_2',
          status: 'ESCALATED',
          triggeredByUserId: teacherUserId,
          notifiedParties: admins.map((admin) => admin.id),
          metadata: { concernCount, acknowledgementRequired: true },
        },
      });

  const existingNotification = await tx.notification.findFirst({
    where: {
      schoolId: cycle.schoolId,
      sourceType: 'GROWTH_TIER2',
      sourceId: escalation.id,
    },
    select: { id: true },
  });
  if (!existingNotification) {
    await tx.notification.create({
      data: {
        schoolId: cycle.schoolId,
        category: 'SYSTEM',
        title: 'Urgent concern acknowledgement required',
        body: 'A second concern requires an independent admin acknowledgement before any formal incident.',
        urgent: true,
        sourceType: 'GROWTH_TIER2',
        sourceId: escalation.id,
        recipients: { create: admins.map((admin) => ({ userId: admin.id })) },
      },
    });
  }
  if (concernCount >= 3) {
    const existingThirdFlagNotification = await tx.notification.findFirst({
      where: {
        schoolId: cycle.schoolId,
        sourceType: 'GROWTH_TIER2_THIRD_FLAG',
        sourceId: escalation.id,
      },
      select: { id: true },
    });
    if (!existingThirdFlagNotification) {
      await tx.notification.create({
        data: {
          schoolId: cycle.schoolId,
          category: 'SYSTEM',
          title: 'Additional concern review required',
          body: 'A third concern flag requires an additional administrator review.',
          urgent: true,
          sourceType: 'GROWTH_TIER2_THIRD_FLAG',
          sourceId: escalation.id,
          recipients: { create: admins.map((admin) => ({ userId: admin.id })) },
        },
      });
    }
  }
  return escalation;
};

const recordCoverageAnomaly = async (tx, { cycle, classSectionId, teacherUserId, actorUserId }) => {
  const [observedRows, enrolledCount] = await Promise.all([
    tx.observation.findMany({
      where: {
        cycleId: cycle.id,
        teacherUserId,
        student: {
          enrollments: {
            some: { academicYearId: cycle.academicYearId, classSectionId },
          },
        },
      },
      distinct: ['studentId'],
      select: { studentId: true },
    }),
    tx.studentEnrollment.count({
      where: {
        academicYearId: cycle.academicYearId,
        classSectionId,
        OR: [{ joinedOn: null }, { joinedOn: { lte: cycle.endsOn } }],
        AND: [{ OR: [{ leftOn: null }, { leftOn: { gte: cycle.startsOn } }] }],
      },
    }),
  ]);
  const coverage = enrolledCount ? observedRows.length / enrolledCount : 0;
  if (coverage <= OBSERVATION_COVERAGE_THRESHOLD) return null;

  const anomalyDetails = {
    classSectionId,
    observedStudents: observedRows.length,
    enrolledStudents: enrolledCount,
    coveragePercent: Math.round(coverage * 10000) / 100,
    thresholdPercent: 65,
  };
  const existingAnomaly = await tx.anomalyFlag.findFirst({
    where: {
      cycleId: cycle.id,
      type: 'OBSERVATION_CLASS_COVERAGE',
      subjectType: 'TEACHER',
      subjectId: teacherUserId,
    },
  });
  const anomaly = existingAnomaly
    ? await tx.anomalyFlag.update({
        where: { id: existingAnomaly.id },
        data: {
          details: anomalyDetails,
          resolvedAt: null,
          resolvedByUserId: null,
          resolutionReason: null,
        },
      })
    : await tx.anomalyFlag.create({
        data: {
          cycleId: cycle.id,
          type: 'OBSERVATION_CLASS_COVERAGE',
          subjectType: 'TEACHER',
          subjectId: teacherUserId,
          details: anomalyDetails,
        },
      });
  await audit(tx, {
    schoolId: cycle.schoolId,
    actorUserId,
    action: 'ESCALATE',
    entityType: 'AnomalyFlag',
    entityId: anomaly.id,
    after: { type: anomaly.type, classSectionId, coveragePercent: coverage * 100 },
  });
  return anomaly;
};

const recordAchievementSpikeAnomalies = async (
  tx,
  { cycle, enrollments, currentAchievements, actorUserId },
) => {
  const previousCycle = await tx.growthCycle.findFirst({
    where: {
      schoolId: cycle.schoolId,
      academicYearId: cycle.academicYearId,
      endsOn: { lt: cycle.startsOn },
    },
    orderBy: [{ endsOn: 'desc' }, { cycleNumber: 'desc' }],
    select: { id: true, startsOn: true, endsOn: true },
  });
  if (!previousCycle) return 0;

  const studentIds = enrollments.map(({ studentId }) => studentId);
  const previousAchievements = await tx.achievement.findMany({
    where: {
      studentId: { in: studentIds },
      status: 'VERIFIED',
      verifiedAt: {
        gte: previousCycle.startsOn,
        lt: addDays(previousCycle.endsOn, 1),
      },
    },
    select: { studentId: true },
  });
  const counts = (rows) =>
    rows.reduce((values, { studentId }) => {
      values.set(studentId, (values.get(studentId) ?? 0) + 1);
      return values;
    }, new Map());
  const previousCounts = counts(previousAchievements);
  const currentCounts = counts(currentAchievements);
  let flagged = 0;

  for (const [studentId, currentVerifiedCount] of currentCounts) {
    const previousVerifiedCount = previousCounts.get(studentId) ?? 0;
    if (!isAchievementCycleSpike({ previousVerifiedCount, currentVerifiedCount })) continue;
    const details = {
      previousVerifiedCount,
      currentVerifiedCount,
      multiplier: currentVerifiedCount / previousVerifiedCount,
      thresholdMultiplier: ACHIEVEMENT_SPIKE_MULTIPLIER,
    };
    const existing = await tx.anomalyFlag.findFirst({
      where: {
        cycleId: cycle.id,
        type: 'ACHIEVEMENT_CYCLE_SPIKE',
        subjectType: 'STUDENT',
        subjectId: studentId,
      },
      select: { id: true, resolvedAt: true },
    });
    const anomaly = existing
      ? await tx.anomalyFlag.update({
          where: { id: existing.id },
          data: {
            details,
            resolvedAt: null,
            resolvedByUserId: null,
            resolutionReason: null,
          },
        })
      : await tx.anomalyFlag.create({
          data: {
            cycleId: cycle.id,
            type: 'ACHIEVEMENT_CYCLE_SPIKE',
            subjectType: 'STUDENT',
            subjectId: studentId,
            principalVisible: true,
            details,
          },
        });
    flagged += 1;
    if (!existing || existing.resolvedAt) {
      await audit(tx, {
        schoolId: cycle.schoolId,
        actorUserId,
        action: 'ESCALATE',
        entityType: 'AnomalyFlag',
        entityId: anomaly.id,
        after: {
          type: 'ACHIEVEMENT_CYCLE_SPIKE',
          studentId,
          previousVerifiedCount,
          currentVerifiedCount,
        },
      });
    }
  }
  return flagged;
};

const targetResourceForStudent = (resource, enrollment, teacherClasses) => {
  if (resource.audiences.length) {
    return resource.audiences.some(
      (audience) =>
        audience.studentId === enrollment.studentId ||
        audience.classSectionId === enrollment.classSectionId,
    );
  }
  if (resource.classSectionId) return resource.classSectionId === enrollment.classSectionId;
  return (
    resource.targetType === 'ALL_MY_CLASSES' &&
    teacherClasses.get(resource.teacherUserId)?.has(enrollment.classSectionId)
  );
};

const collectCycleEvidence = async (tx, cycle, enrollments) => {
  const studentIds = enrollments.map((row) => row.studentId);
  const classSectionIds = [...new Set(enrollments.map((row) => row.classSectionId))];
  const startsAt = cycle.startsOn;
  const endsBefore = addDays(cycle.endsOn, 1);

  const [
    quizzes,
    resources,
    sparkPrompts,
    observations,
    echoes,
    incidents,
    achievements,
    streaks,
    badges,
    milestoneBadges,
    teamPlayerObservations,
    assignments,
    subjectMappings,
    dimensions,
    states,
    currentSnapshots,
    previousSnapshots,
    laterSnapshotStudents,
  ] = await Promise.all([
    tx.quiz.findMany({
      where: {
        schoolId: cycle.schoolId,
        classSectionId: { in: classSectionIds },
        status: { in: ['PUBLISHED', 'CLOSED'] },
        archivedAt: null,
        deadline: { gte: startsAt, lt: endsBefore },
      },
      select: {
        id: true,
        classSectionId: true,
        attempts: {
          where: {
            studentId: { in: studentIds },
            status: { in: ['SUBMITTED', 'AUTO_SCORED'] },
            submittedAt: { gte: startsAt, lt: endsBefore },
          },
          select: { studentId: true, score: true, maxScore: true },
        },
      },
    }),
    tx.resource.findMany({
      where: {
        schoolId: cycle.schoolId,
        archived: false,
        OR: [
          { createdAt: { gte: startsAt, lt: endsBefore } },
          { deadline: { gte: startsAt, lt: endsBefore } },
        ],
      },
      select: {
        id: true,
        teacherUserId: true,
        classSectionId: true,
        targetType: true,
        audiences: { select: { studentId: true, classSectionId: true } },
        acknowledgements: {
          where: {
            studentId: { in: studentIds },
            acknowledgedAt: { gte: startsAt, lt: endsBefore },
          },
          select: { studentId: true },
        },
      },
    }),
    tx.sparkPrompt.findMany({
      where: {
        schoolId: cycle.schoolId,
        OR: [{ classSectionId: null }, { classSectionId: { in: classSectionIds } }],
        status: { in: ['LIVE', 'CLOSED', 'ARCHIVED'] },
        promptDate: { gte: startsAt, lte: cycle.endsOn },
      },
      select: {
        id: true,
        classSectionId: true,
        responses: {
          where: { studentId: { in: studentIds }, submittedAt: { gte: startsAt, lt: endsBefore } },
          select: { studentId: true },
        },
      },
    }),
    tx.observation.findMany({
      where: { cycleId: cycle.id, studentId: { in: studentIds }, type: 'PRAISE', weighted: true },
      select: { studentId: true, teacherUserId: true },
    }),
    tx.echo.findMany({
      where: {
        studentId: { in: studentIds },
        status: { in: ['APPROVED', 'FEATURED'] },
        moderatedAt: { gte: startsAt, lt: endsBefore },
      },
      select: {
        studentId: true,
        remarks: { select: { id: true }, take: 1 },
      },
    }),
    tx.disciplinaryIncident.findMany({
      where: { cycleId: cycle.id, studentId: { in: studentIds } },
      select: { studentId: true },
    }),
    tx.activityEvent.findMany({
      where: {
        studentId: { in: studentIds },
        schoolId: cycle.schoolId,
        type: 'ACHIEVEMENT_VERIFIED',
        createdAt: { gte: startsAt, lt: endsBefore },
      },
      select: { studentId: true, sourceId: true, points: true, metadata: true },
    }),
    tx.sparkStreak.findMany({
      where: { studentId: { in: studentIds }, goldBadgeEarned: true },
      select: { studentId: true },
    }),
    tx.badgeAward.findMany({
      where: {
        studentId: { in: studentIds },
        earnedAt: { lt: endsBefore },
        OR: [
          { type: { equals: 'GOLD', mode: 'insensitive' } },
          { label: { contains: 'gold', mode: 'insensitive' } },
        ],
      },
      select: { studentId: true },
    }),
    tx.badgeAward.findMany({
      where: {
        studentId: { in: studentIds },
        type: { in: GROWTH_MILESTONE_TYPES },
      },
      select: { id: true, studentId: true, type: true, metadata: true },
    }),
    tx.observation.findMany({
      where: {
        studentId: { in: studentIds },
        type: 'PRAISE',
        OR: [
          { tag: { slug: { in: growthTeamPlayerTagSlugs } } },
          { tags: { some: { tag: { slug: { in: growthTeamPlayerTagSlugs } } } } },
        ],
        cycle: {
          schoolId: cycle.schoolId,
          academicYearId: cycle.academicYearId,
          cycleNumber: {
            gte: Math.max(1, cycle.cycleNumber - 2),
            lte: cycle.cycleNumber,
          },
        },
      },
      select: {
        studentId: true,
        tag: { select: { slug: true } },
        tags: {
          where: { tag: { slug: { in: growthTeamPlayerTagSlugs } } },
          select: { tag: { select: { slug: true } } },
        },
        cycle: { select: { academicYearId: true, cycleNumber: true } },
      },
    }),
    tx.teacherAssignment.findMany({
      where: {
        classSectionId: { in: classSectionIds },
        teacher: {
          schoolId: cycle.schoolId,
          user: { kind: 'TEACHER', status: 'ACTIVE' },
        },
        AND: [
          { OR: [{ startsOn: null }, { startsOn: { lte: cycle.endsOn } }] },
          { OR: [{ endsOn: null }, { endsOn: { gte: cycle.startsOn } }] },
        ],
      },
      select: {
        classSectionId: true,
        role: true,
        teacher: { select: { userId: true } },
      },
    }),
    tx.subjectTeacherMapping.findMany({
      where: {
        classSubject: { classSectionId: { in: classSectionIds } },
        teacher: {
          schoolId: cycle.schoolId,
          user: { kind: 'TEACHER', status: 'ACTIVE' },
        },
        AND: [
          { OR: [{ startsOn: null }, { startsOn: { lte: cycle.endsOn } }] },
          { OR: [{ endsOn: null }, { endsOn: { gte: cycle.startsOn } }] },
        ],
      },
      select: {
        classSubject: { select: { classSectionId: true } },
        teacher: { select: { userId: true } },
      },
    }),
    tx.growthDimension.findMany({
      where: { code: { in: Object.keys(GROWTH_WEIGHTS) }, isActive: true },
      select: { id: true, code: true, name: true },
    }),
    tx.growthState.findMany({ orderBy: { minScore: 'desc' } }),
    tx.growthScoreSnapshot.findMany({
      where: { cycleId: cycle.id, studentId: { in: studentIds } },
      select: { id: true, studentId: true, version: true, isCurrent: true },
    }),
    tx.growthScoreSnapshot.findMany({
      where: {
        studentId: { in: studentIds },
        isCurrent: true,
        cycle: { schoolId: cycle.schoolId, endsOn: { lt: cycle.startsOn } },
      },
      orderBy: { cycle: { endsOn: 'desc' } },
      select: {
        studentId: true,
        overallScore: true,
        growthState: {
          select: { id: true, code: true, label: true, sortOrder: true },
        },
        cycle: {
          select: {
            academicYearId: true,
            cycleNumber: true,
            endsOn: true,
          },
        },
      },
    }),
    tx.growthScoreSnapshot.findMany({
      where: {
        studentId: { in: studentIds },
        isCurrent: true,
        cycle: { schoolId: cycle.schoolId, endsOn: { gt: cycle.endsOn } },
      },
      distinct: ['studentId'],
      select: { studentId: true },
    }),
  ]);

  return {
    startsAt,
    endsBefore,
    quizzes,
    resources,
    sparkPrompts,
    observations,
    echoes,
    incidents,
    achievements,
    milestoneBadges,
    teamPlayerObservations: teamPlayerObservations.flatMap((observation) => {
      const tags = observation.tags.length
        ? observation.tags.map(({ tag }) => tag)
        : observation.tag
          ? [observation.tag]
          : [];
      return tags.map((tag) => ({
        studentId: observation.studentId,
        cycle: observation.cycle,
        tag,
      }));
    }),
    goldStudents: new Set([...streaks, ...badges].map((row) => row.studentId)),
    teacherClasses: new Map(
      [...assignments, ...subjectMappings].reduce((entries, row) => {
        const userId = row.teacher.userId;
        const classSectionId = row.classSectionId ?? row.classSubject.classSectionId;
        const existing = entries.get(userId) ?? new Set();
        existing.add(classSectionId);
        entries.set(userId, existing);
        return entries;
      }, new Map()),
    ),
    classTeachersByClass: new Map(
      assignments
        .filter((assignment) => assignment.role === 'CLASS_TEACHER')
        .reduce((entries, assignment) => {
          const existing = entries.get(assignment.classSectionId) ?? new Set();
          existing.add(assignment.teacher.userId);
          entries.set(assignment.classSectionId, existing);
          return entries;
        }, new Map()),
    ),
    dimensions,
    states,
    currentSnapshots,
    previousByStudent: new Map(
      previousSnapshots.reduce((entries, snapshot) => {
        if (!entries.has(snapshot.studentId)) entries.set(snapshot.studentId, snapshot);
        return entries;
      }, new Map()),
    ),
    previousSnapshotsByStudent: previousSnapshots.reduce((entries, snapshot) => {
      const existing = entries.get(snapshot.studentId) ?? [];
      existing.push(snapshot);
      entries.set(snapshot.studentId, existing);
      return entries;
    }, new Map()),
    laterSnapshotStudents: new Set(laterSnapshotStudents.map((row) => row.studentId)),
  };
};

const buildStudentDimensions = (enrollment, evidence, settings) => {
  const studentQuizzes = evidence.quizzes.filter(
    (quiz) => quiz.classSectionId === enrollment.classSectionId,
  );
  const attempts = studentQuizzes.flatMap((quiz) =>
    quiz.attempts.filter((attempt) => attempt.studentId === enrollment.studentId),
  );
  const studentResources = evidence.resources.filter((resource) =>
    targetResourceForStudent(resource, enrollment, evidence.teacherClasses),
  );
  const acknowledgedResources = studentResources.filter((resource) =>
    resource.acknowledgements.some(
      (acknowledgement) => acknowledgement.studentId === enrollment.studentId,
    ),
  );
  const studentPrompts = evidence.sparkPrompts.filter(
    (prompt) =>
      prompt.classSectionId === null || prompt.classSectionId === enrollment.classSectionId,
  );
  const sparkResponses = studentPrompts.filter((prompt) =>
    prompt.responses.some((response) => response.studentId === enrollment.studentId),
  );
  const praiseByTeacher = new Map();
  evidence.observations
    .filter((observation) => observation.studentId === enrollment.studentId)
    .forEach((observation) =>
      praiseByTeacher.set(
        observation.teacherUserId,
        (praiseByTeacher.get(observation.teacherUserId) ?? 0) + 1,
      ),
    );
  const echoBonus =
    evidence.echoes.filter(
      (echo) => echo.studentId === enrollment.studentId && echo.remarks.length > 0,
    ).length * 10;
  const incidentCount = evidence.incidents.filter(
    (incident) => incident.studentId === enrollment.studentId,
  ).length;
  const achievementEntries = evidence.achievements
    .filter((achievement) => achievement.studentId === enrollment.studentId)
    .map((achievement) => ({
      sourceId: achievement.sourceId,
      categoryId: achievement.metadata?.categoryId,
      categoryName: achievement.metadata?.categoryName,
      awardedPoints: achievement.points,
      maximumPoints: achievement.metadata?.maximumPoints,
      growthWeight: achievement.metadata?.growthWeight,
      contribution: achievement.metadata?.growthContribution,
    }));

  return {
    ACAD: scoreAcademic({
      opportunities: studentQuizzes.length,
      attempts,
      minimumAttempts: settings.minimumQuizAttempts,
    }),
    ENGG: scoreEngagement({
      channels: [
        { code: 'QUIZ', opportunities: studentQuizzes.length, participations: attempts.length },
        {
          code: 'RESOURCE',
          opportunities: studentResources.length,
          participations: acknowledgedResources.length,
        },
        {
          code: 'SPARK',
          opportunities: studentPrompts.length,
          participations: sparkResponses.length,
        },
      ],
    }),
    COND: scoreConduct({
      praiseCountsByTeacher: [...praiseByTeacher.values()],
      maxPraisePerTeacher: settings.maximumObservations,
      echoBonus,
      incidentCount,
      penaltyPerIncident: settings.penaltyPerIncident,
      maximumPenalty: settings.maximumIncidentPenalty,
    }),
    PART: scoreParticipation({
      achievementEntries,
      hasGoldBoost: evidence.goldStudents.has(enrollment.studentId),
      goldBoost: GOLD_BOOST,
    }),
  };
};

const stateForScore = (states, score) =>
  states.find((state) => Number(state.minScore) <= score) ?? states.at(-1) ?? null;

const hasGrowthMilestone = (badges, { studentId, type, cycleId = null }) =>
  badges.some(
    (badge) =>
      badge.studentId === studentId &&
      badge.type === type &&
      (!cycleId || badge.metadata?.cycleId === cycleId),
  );

const createGrowthMilestone = async (
  tx,
  { cycle, studentId, teacherUserIds, actorUserId, type, label, title, body, metadata },
) => {
  const badge = await tx.badgeAward.create({
    data: {
      studentId,
      type,
      label,
      visibility: 'SCHOOL',
      permanent: true,
      metadata,
    },
    select: { id: true, studentId: true, type: true, metadata: true },
  });
  await tx.activityEvent.create({
    data: {
      schoolId: cycle.schoolId,
      studentId,
      cycleId: cycle.id,
      type: 'BADGE_EARNED',
      sourceType: type,
      sourceId: badge.id,
      reason: label,
      metadata: { milestoneType: type },
    },
  });
  await tx.notification.create({
    data: {
      schoolId: cycle.schoolId,
      category: 'ACADEMIC',
      title,
      body,
      sourceType: type,
      sourceId: badge.id,
      recipients: {
        create: [{ studentId }, ...[...new Set(teacherUserIds)].map((userId) => ({ userId }))],
      },
    },
  });
  await tx.auditLog.create({
    data: {
      schoolId: cycle.schoolId,
      actorUserId,
      action: 'CREATE',
      entityType: 'BadgeAward',
      entityId: badge.id,
      after: { type, cycleId: cycle.id },
      metadata: { source: 'growth-milestone' },
    },
  });
  return badge;
};

const awardGrowthMilestones = async (
  tx,
  { cycle, enrollment, state, previous, evidence, actorUserId },
) => {
  const studentId = enrollment.studentId;
  const teacherUserIds = [...(evidence.classTeachersByClass.get(enrollment.classSectionId) ?? [])];
  const created = [];
  const create = async (milestone) => {
    const badge = await createGrowthMilestone(tx, {
      cycle,
      studentId,
      teacherUserIds,
      actorUserId,
      ...milestone,
    });
    evidence.milestoneBadges.push(badge);
    created.push(badge.type);
  };

  if (
    isGrowthStateUpgrade({ previousState: previous?.growthState, currentState: state }) &&
    !hasGrowthMilestone(evidence.milestoneBadges, {
      studentId,
      type: 'GROWTH_STATE_UPGRADE',
      cycleId: cycle.id,
    })
  ) {
    await create({
      type: 'GROWTH_STATE_UPGRADE',
      label: 'Growth noticed',
      title: 'Growth noticed',
      body: 'A Growth State upgrade was recorded in the latest completed cycle.',
      metadata: {
        cycleId: cycle.id,
        fromStateCode: previous.growthState.code,
        toStateCode: state.code,
      },
    });
  }

  if (
    hasThreeCycleStateConsistency({
      cycle,
      currentState: state,
      previousSnapshots: evidence.previousSnapshotsByStudent.get(studentId) ?? [],
    }) &&
    !hasGrowthMilestone(evidence.milestoneBadges, {
      studentId,
      type: 'GROWTH_STATE_CONSISTENCY',
    })
  ) {
    await create({
      type: 'GROWTH_STATE_CONSISTENCY',
      label: 'Growth consistency',
      title: 'Growth consistency milestone',
      body: 'Three consecutive Growth cycles recorded the same Growth State.',
      metadata: { cycleId: cycle.id, stateCode: state.code, cycleCount: 3 },
    });
  }

  if (
    hasThreeCycleTeamPlayerPattern({
      studentId,
      cycle,
      observations: evidence.teamPlayerObservations,
    }) &&
    !hasGrowthMilestone(evidence.milestoneBadges, {
      studentId,
      type: 'CONSISTENT_TEAM_PLAYER',
    })
  ) {
    await create({
      type: 'CONSISTENT_TEAM_PLAYER',
      label: 'Consistent Team Player',
      title: 'Consistent Team Player milestone',
      body: 'Helpful and peer-support recognition was recorded across three consecutive Growth cycles.',
      metadata: { cycleId: cycle.id, cycleCount: 3 },
    });
  }
  return created;
};

export class GrowthService {
  static async listCycles(query, actor) {
    const scope = actorScope(actor);
    const cycles = await prisma.growthCycle.findMany({
      where: {
        schoolId: scope.schoolId,
        ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      },
      orderBy: [{ startsOn: 'desc' }, { cycleNumber: 'desc' }],
      select: cycleSelect,
    });
    return { items: cycles.map((cycle) => publicCycle(cycle)) };
  }

  static async createCycle(input, actor) {
    const scope = actorScope(actor);
    const startsOn = utcDate(input.startsOn);
    const endsOn = addDays(startsOn, CYCLE_DAYS - 1);
    const now = todayUtc();

    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`growth-cycle:${scope.schoolId}:${input.academicYearId}`}, 0))`;
      const academicYear = await tx.academicYear.findFirst({
        where: { id: input.academicYearId, schoolId: scope.schoolId, isLocked: false },
        select: { id: true, startsOn: true, endsOn: true },
      });
      if (!academicYear) throw new CustomError('Active academic year not found', 404);
      if (startsOn < academicYear.startsOn || endsOn > academicYear.endsOn) {
        throw new CustomError('The full 15-day cycle must fit inside the academic year', 400);
      }
      if (input.academicTermId) {
        const term = await tx.academicTerm.findFirst({
          where: { id: input.academicTermId, academicYearId: academicYear.id },
          select: { startsOn: true, endsOn: true },
        });
        if (!term) throw new CustomError('Academic term not found in this academic year', 404);
        if (startsOn < term.startsOn || endsOn > term.endsOn) {
          throw new CustomError('The full 15-day cycle must fit inside the academic term', 400);
        }
      }
      const overlap = await tx.growthCycle.findFirst({
        where: {
          schoolId: scope.schoolId,
          academicYearId: academicYear.id,
          startsOn: { lte: endsOn },
          endsOn: { gte: startsOn },
        },
        select: { id: true },
      });
      if (overlap) throw new CustomError('Growth cycles cannot overlap', 409);
      const last = await tx.growthCycle.findFirst({
        where: { schoolId: scope.schoolId, academicYearId: academicYear.id },
        orderBy: { cycleNumber: 'desc' },
        select: { cycleNumber: true },
      });
      const status = now < startsOn ? 'PLANNED' : now > endsOn ? 'FROZEN' : 'OPEN';
      const cycle = await tx.growthCycle.create({
        data: {
          schoolId: scope.schoolId,
          academicYearId: academicYear.id,
          academicTermId: input.academicTermId,
          cycleNumber: (last?.cycleNumber ?? 0) + 1,
          startsOn,
          endsOn,
          status,
        },
        select: cycleSelect,
      });
      await audit(tx, {
        ...scope,
        actorUserId: scope.userId,
        action: 'CREATE',
        entityType: 'GrowthCycle',
        entityId: cycle.id,
        after: { startsOn: toIsoDate(startsOn), endsOn: toIsoDate(endsOn), status },
      });
      return publicCycle(cycle, now);
    });
  }

  static async openCycle(cycleId, reason, actor) {
    const scope = actorScope(actor);
    const now = todayUtc();
    return prisma.$transaction(async (tx) => {
      const cycle = await getCycle(tx, cycleId, scope.schoolId);
      assertCycleMutable(cycle);
      if (cycle.status !== 'PLANNED')
        throw new CustomError('Only a planned cycle can be opened', 409);
      if (!inCycleWindow(now, cycle)) {
        throw new CustomError('A Growth cycle can open only during its 15-day window', 409);
      }
      const updated = await tx.growthCycle.update({
        where: { id: cycle.id },
        data: { status: 'OPEN' },
        select: cycleSelect,
      });
      await audit(tx, {
        schoolId: scope.schoolId,
        actorUserId: scope.userId,
        action: 'UPDATE',
        entityType: 'GrowthCycle',
        entityId: cycle.id,
        before: { status: cycle.status },
        after: { status: 'OPEN', reason },
      });
      return publicCycle(updated, now);
    });
  }

  static async freezeCycle(cycleId, reason, actor) {
    const scope = actorScope(actor);
    const now = todayUtc();
    return prisma.$transaction(async (tx) => {
      const cycle = await getCycle(tx, cycleId, scope.schoolId);
      assertCycleMutable(cycle);
      if (cycle.status !== 'OPEN') throw new CustomError('Only an open cycle can be frozen', 409);
      if (now <= cycle.endsOn)
        throw new CustomError('The complete 15-day window must elapse first', 409);
      const updated = await tx.growthCycle.update({
        where: { id: cycle.id },
        data: { status: 'FROZEN' },
        select: cycleSelect,
      });
      await audit(tx, {
        schoolId: scope.schoolId,
        actorUserId: scope.userId,
        action: 'UPDATE',
        entityType: 'GrowthCycle',
        entityId: cycle.id,
        before: { status: cycle.status },
        after: { status: 'FROZEN', reason },
      });
      return publicCycle(updated, now);
    });
  }

  static async listObservationTags(actor) {
    const scope = actorScope(actor, 'TEACHER');
    const tags = await prisma.observationTag.findMany({
      where: { schoolId: scope.schoolId, isActive: true },
      orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }],
      select: { id: true, type: true, label: true, slug: true },
    });
    return { items: tags };
  }

  static async createObservation(input, actor) {
    const scope = actorScope(actor, 'TEACHER');
    const now = new Date();
    const date = todayUtc(now);
    return prisma.$transaction(async (tx) => {
      const cycle = await tx.growthCycle.findFirst({
        where: {
          schoolId: scope.schoolId,
          startsOn: { lte: date },
          endsOn: { gte: date },
          status: { in: ['OPEN', 'COMPUTED'] },
        },
        select: cycleSelect,
      });
      if (!cycle) throw new CustomError('No open Growth cycle is available', 409);
      assertCycleMutable(cycle);
      const student = await tx.studentProfile.findFirst({
        where: {
          id: input.studentId,
          schoolId: scope.schoolId,
          user: { status: 'ACTIVE', kind: 'STUDENT' },
        },
        select: {
          id: true,
          enrollments: {
            where: {
              academicYearId: cycle.academicYearId,
              OR: [{ joinedOn: null }, { joinedOn: { lte: date } }],
              AND: [{ OR: [{ leftOn: null }, { leftOn: { gte: date } }] }],
            },
            select: { classSectionId: true },
          },
        },
      });
      if (!student || student.enrollments.length !== 1) {
        throw new CustomError('One active student enrollment is required', 403);
      }
      const classSectionId = student.enrollments[0].classSectionId;
      await requireMappedTeacher(tx, { ...scope, classSectionId }, date);
      const availableTags = await tx.observationTag.findMany({
        where: {
          id: { in: input.tagIds },
          schoolId: scope.schoolId,
          isActive: true,
        },
        select: {
          id: true,
          type: true,
          label: true,
        },
      });
      if (availableTags.length !== input.tagIds.length) {
        throw new CustomError('One or more observation tags were not found', 404);
      }
      const tagsById = new Map(availableTags.map((tag) => [tag.id, tag]));
      const tags = input.tagIds.map((tagId) => tagsById.get(tagId));
      if (new Set(tags.map((tag) => tag.type)).size !== 1) {
        throw new CustomError('Select categories from either Strengths or Concerns, not both', 400);
      }
      const primaryTag = tags[0];
      const observationType = primaryTag.type;

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`growth-observation:${scope.userId}:${student.id}:${cycle.id}`}, 0))`;
      const settings = growthSettings;
      const priorCount = await tx.observation.count({
        where: { teacherUserId: scope.userId, studentId: student.id, cycleId: cycle.id },
      });
      const weighted = priorCount < settings.maximumObservations;
      const categorySnapshots = tags.map((tag) => ({
        tagId: tag.id,
        label: tag.label,
        minPoints: 0,
        maxPoints: 0,
        awardedPoints: 0,
      }));
      const observation = await tx.observation.create({
        data: {
          studentId: student.id,
          teacherUserId: scope.userId,
          cycleId: cycle.id,
          tagId: primaryTag.id,
          type: observationType,
          note: input.feedback,
          rating: input.rating,
          awardedPoints: 0,
          weighted,
          weight: weighted ? 1 : 0,
          tags: {
            create: categorySnapshots.map((category) => ({
              tagId: category.tagId,
              labelSnapshot: category.label,
              minPointsSnapshot: category.minPoints,
              maxPointsSnapshot: category.maxPoints,
              awardedPoints: category.awardedPoints,
            })),
          },
        },
        select: {
          id: true,
          studentId: true,
          cycleId: true,
          tagId: true,
          type: true,
          note: true,
          rating: true,
          awardedPoints: true,
          weighted: true,
          weight: true,
          createdAt: true,
        },
      });
      await tx.activityEvent.create({
        data: {
          schoolId: scope.schoolId,
          studentId: student.id,
          cycleId: cycle.id,
          type: 'OBSERVATION_LOGGED',
          sourceType: 'Observation',
          sourceId: observation.id,
          points: 0,
          participationUnits: weighted ? 1 : 0,
          reason:
            observationType === 'PRAISE'
              ? `Growth observation · ${tags.map((tag) => tag.label).join(', ')}`
              : 'Growth concern observation recorded',
          metadata: {
            observationType,
            observationTagIds: input.tagIds,
            categoryLabels: tags.map((tag) => tag.label),
            rating: input.rating,
            weighted,
          },
        },
      });
      await tx.notification.create({
        data: {
          schoolId: scope.schoolId,
          actorUserId: scope.userId,
          category: 'TEACHER_UPDATE',
          title: 'New Growth observation',
          body: 'A new classroom observation was recorded as part of your Growth journey.',
          sourceType: STUDENT_NOTIFICATION_EVENTS.GROWTH_OBSERVATION,
          sourceId: observation.id,
          audienceSize: 1,
          recipients: { create: { studentId: student.id } },
        },
      });

      let escalation = null;
      if (observationType === 'CONCERN') {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`growth-concern:${student.id}:${cycle.id}`}, 0))`;
        const concernCount = await tx.observation.count({
          where: { studentId: student.id, cycleId: cycle.id, type: 'CONCERN' },
        });
        escalation = await createConcernEscalations(tx, {
          cycle,
          studentId: student.id,
          teacherUserId: scope.userId,
          concernCount,
        });
      }
      const anomaly = await recordCoverageAnomaly(tx, {
        cycle,
        classSectionId,
        teacherUserId: scope.userId,
        actorUserId: scope.userId,
      });
      await audit(tx, {
        schoolId: scope.schoolId,
        actorUserId: scope.userId,
        action: 'CREATE',
        entityType: 'Observation',
        entityId: observation.id,
        after: {
          studentId: student.id,
          cycleId: cycle.id,
          tagIds: input.tagIds,
          rating: input.rating,
          awardedPoints: 0,
          weighted,
        },
      });
      return {
        ...observation,
        weight: Number(observation.weight),
        tag: primaryTag,
        tags,
        tier2EscalationCreated: Boolean(escalation),
        coverageAnomalyFlagged: Boolean(anomaly),
      };
    });
  }

  static async acknowledgeEscalation(escalationId, reason, actor) {
    const scope = actorScope(actor);
    return prisma.$transaction(async (tx) => {
      const escalation = await tx.concernEscalation.findFirst({
        where: {
          id: escalationId,
          tier: 'TIER_2',
          cycle: { schoolId: scope.schoolId },
        },
        select: {
          id: true,
          status: true,
          acknowledgedByUserId: true,
          cycle: { select: cycleSelect },
        },
      });
      if (!escalation) throw new CustomError('Tier-2 concern escalation not found', 404);
      assertCycleMutable(escalation.cycle);
      if (escalation.acknowledgedByUserId) {
        if (escalation.acknowledgedByUserId !== scope.userId) {
          throw new CustomError('This escalation was already acknowledged', 409);
        }
        return { id: escalation.id, acknowledged: true, status: escalation.status };
      }
      const now = new Date();
      const notification = await tx.notification.findFirst({
        where: {
          schoolId: scope.schoolId,
          sourceType: 'GROWTH_TIER2',
          sourceId: escalation.id,
          recipients: { some: { userId: scope.userId } },
        },
        select: { id: true },
      });
      if (!notification)
        throw new CustomError('An assigned admin must acknowledge this concern', 403);
      await Promise.all([
        tx.concernEscalation.update({
          where: { id: escalation.id },
          data: { acknowledgedByUserId: scope.userId, status: 'APPROVED' },
        }),
        tx.notificationRecipient.updateMany({
          where: { notificationId: notification.id, userId: scope.userId },
          data: { acknowledgedAt: now, readAt: now },
        }),
      ]);
      await audit(tx, {
        schoolId: scope.schoolId,
        actorUserId: scope.userId,
        action: 'APPROVE',
        entityType: 'ConcernEscalation',
        entityId: escalation.id,
        before: { status: escalation.status },
        after: { status: 'APPROVED', reason },
      });
      return { id: escalation.id, acknowledged: true, status: 'APPROVED' };
    });
  }

  static async createIncident(input, actor) {
    const scope = actorScope(actor);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`growth-incident:${input.escalationId}`}, 0))`;
      const escalation = await tx.concernEscalation.findFirst({
        where: {
          id: input.escalationId,
          tier: 'TIER_2',
          cycle: { schoolId: scope.schoolId },
        },
        select: {
          id: true,
          studentId: true,
          cycleId: true,
          status: true,
          acknowledgedByUserId: true,
          incident: { select: { id: true } },
          cycle: { select: cycleSelect },
        },
      });
      if (!escalation) throw new CustomError('Tier-2 concern escalation not found', 404);
      assertCycleMutable(escalation.cycle);
      if (escalation.status !== 'APPROVED' || !escalation.acknowledgedByUserId) {
        throw new CustomError('An independent admin acknowledgement is required first', 409);
      }
      if (escalation.incident) throw new CustomError('A formal incident already exists', 409);
      const incident = await tx.disciplinaryIncident.create({
        data: {
          studentId: escalation.studentId,
          adminUserId: scope.userId,
          cycleId: escalation.cycleId,
          escalationId: escalation.id,
          title: input.title,
          description: input.description,
          conductImpact: -5,
        },
        select: { id: true, studentId: true, cycleId: true, conductImpact: true, createdAt: true },
      });
      const existingTierThree = await tx.concernEscalation.findFirst({
        where: {
          studentId: escalation.studentId,
          cycleId: escalation.cycleId,
          tier: 'TIER_3',
        },
        select: { id: true },
      });
      if (existingTierThree) {
        await tx.concernEscalation.update({
          where: { id: existingTierThree.id },
          data: { status: 'APPROVED', metadata: { incidentId: incident.id } },
        });
      } else {
        await tx.concernEscalation.create({
          data: {
            studentId: escalation.studentId,
            cycleId: escalation.cycleId,
            tier: 'TIER_3',
            status: 'APPROVED',
            triggeredByUserId: scope.userId,
            acknowledgedByUserId: escalation.acknowledgedByUserId,
            metadata: { sourceEscalationId: escalation.id, incidentId: incident.id },
          },
        });
      }
      await tx.activityEvent.create({
        data: {
          schoolId: scope.schoolId,
          studentId: escalation.studentId,
          cycleId: escalation.cycleId,
          type: 'MANUAL_ADJUSTMENT',
          sourceType: 'TIER3_INCIDENT',
          sourceId: incident.id,
          points: -5,
          reason: 'Confirmed Tier-3 incident',
        },
      });
      await audit(tx, {
        schoolId: scope.schoolId,
        actorUserId: scope.userId,
        action: 'CREATE',
        entityType: 'DisciplinaryIncident',
        entityId: incident.id,
        after: {
          studentId: escalation.studentId,
          cycleId: escalation.cycleId,
          conductImpact: -5,
          escalationId: escalation.id,
        },
      });
      return incident;
    });
  }

  static async recalculate(cycleId, reason, actor, systemContext = null) {
    const isSystemRun = systemContext?.system === true;
    const scope = isSystemRun
      ? { userId: null, schoolId: systemContext.schoolId }
      : actorScope(actor);
    if (isSystemRun && !scope.schoolId) {
      throw new CustomError('A school tenant context is required', 403);
    }
    return prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`growth-recalculation:${scope.schoolId}`}, 0))`;
        if (isSystemRun) {
          const eligibleSchool = await tx.school.findFirst({
            where: {
              id: scope.schoolId,
              status: { in: ['ACTIVE', 'TRIAL'] },
              featureFlags: { some: { key: 'growth.enabled', enabled: true } },
            },
            select: { id: true },
          });
          if (!eligibleSchool) {
            return {
              outcome: 'NOT_ELIGIBLE',
              cycle: null,
              studentsCalculated: 0,
              anomaliesFlagged: 0,
            };
          }
        }
        const locked = await tx.$queryRaw`
          SELECT "id"
          FROM "growth_cycles"
          WHERE "id" = ${cycleId}::uuid
            AND "schoolId" = ${scope.schoolId}::uuid
          FOR UPDATE
        `;
        if (!locked.length) throw new CustomError('Growth cycle not found', 404);
        let cycle = await getCycle(tx, cycleId, scope.schoolId);
        const systemDay = isSystemRun ? todayUtc(systemContext.now ?? new Date()) : null;
        if (isSystemRun && ['COMPUTED', 'LOCKED'].includes(cycle.status)) {
          return {
            outcome: 'ALREADY_COMPUTED',
            cycle: publicCycle(cycle, systemDay),
            studentsCalculated: 0,
            anomaliesFlagged: 0,
          };
        }
        assertCycleMutable(cycle);
        if (isSystemRun && cycle.endsOn >= systemDay) {
          return {
            outcome: 'NOT_OVERDUE',
            cycle: publicCycle(cycle, systemDay),
            studentsCalculated: 0,
            anomaliesFlagged: 0,
          };
        }
        if (cycle.status === 'PLANNED')
          throw new CustomError('A planned cycle cannot be calculated', 409);
        if (!['OPEN', 'FROZEN', 'COMPUTED'].includes(cycle.status)) {
          throw new CustomError('This Growth cycle cannot be recalculated', 409);
        }
        const settings = growthSettings;
        const enrollments = await tx.studentEnrollment.findMany({
          where: {
            academicYearId: cycle.academicYearId,
            student: { schoolId: scope.schoolId, user: { status: 'ACTIVE', kind: 'STUDENT' } },
            OR: [{ joinedOn: null }, { joinedOn: { lte: cycle.endsOn } }],
            AND: [{ OR: [{ leftOn: null }, { leftOn: { gte: cycle.startsOn } }] }],
          },
          select: { studentId: true, classSectionId: true },
        });
        const evidence = await collectCycleEvidence(tx, cycle, enrollments);
        if (evidence.dimensions.length !== Object.keys(GROWTH_WEIGHTS).length) {
          throw new CustomError('The four canonical Growth dimensions must be configured', 409);
        }
        const dimensionByCode = new Map(
          evidence.dimensions.map((dimension) => [dimension.code, dimension]),
        );
        const now = new Date();
        let anomaliesCreated = 0;
        anomaliesCreated += await recordAchievementSpikeAnomalies(tx, {
          cycle,
          enrollments,
          currentAchievements: evidence.achievements,
          actorUserId: scope.userId,
        });

        for (const enrollment of enrollments) {
          const dimensionSignals = buildStudentDimensions(enrollment, evidence, settings);
          const { overallScore, weightedTotal } = calculateGrowthScore({
            dimensions: dimensionSignals,
          });
          const previous = evidence.previousByStudent.get(enrollment.studentId);
          const direction = growthDirection(overallScore, previous?.overallScore);
          const state = stateForScore(evidence.states, overallScore);
          const versions = evidence.currentSnapshots.filter(
            (snapshot) => snapshot.studentId === enrollment.studentId,
          );
          const version = Math.max(0, ...versions.map((snapshot) => snapshot.version)) + 1;
          await tx.growthScoreSnapshot.updateMany({
            where: { studentId: enrollment.studentId, cycleId: cycle.id, isCurrent: true },
            data: { isCurrent: false, supersededAt: now },
          });
          const snapshot = await tx.growthScoreSnapshot.create({
            data: {
              studentId: enrollment.studentId,
              cycleId: cycle.id,
              version,
              isCurrent: true,
              growthStateId: state?.id,
              overallScore,
              direction,
              summary: `Growth score ${overallScore.toFixed(2)} from the completed cycle snapshot.`,
              metadata: {
                weightedTotal,
                formulaVersion: 'growth-v1',
                recalculationReason: reason,
              },
              dimensions: {
                create: Object.entries(dimensionSignals).map(([code, signal]) => ({
                  dimensionId: dimensionByCode.get(code).id,
                  value: signal.value,
                  weight: GROWTH_WEIGHTS[code],
                  insight: signal.insight,
                  actionableTip: signal.actionableTip,
                  inputs: signal.inputs,
                })),
              },
            },
            select: { id: true },
          });
          await awardGrowthMilestones(tx, {
            cycle,
            enrollment,
            state,
            previous,
            evidence,
            actorUserId: scope.userId,
          });
          if (
            previous &&
            Math.abs(overallScore - Number(previous.overallScore)) > SCORE_JUMP_THRESHOLD
          ) {
            const anomalyDetails = {
              previousScore: Number(previous.overallScore),
              currentScore: overallScore,
              absoluteJump: Math.abs(overallScore - Number(previous.overallScore)),
              threshold: SCORE_JUMP_THRESHOLD,
            };
            const existingAnomaly = await tx.anomalyFlag.findFirst({
              where: {
                cycleId: cycle.id,
                type: 'GROWTH_SCORE_JUMP',
                subjectType: 'STUDENT',
                subjectId: enrollment.studentId,
              },
            });
            const anomaly = existingAnomaly
              ? await tx.anomalyFlag.update({
                  where: { id: existingAnomaly.id },
                  data: {
                    resolvedAt: null,
                    resolvedByUserId: null,
                    resolutionReason: null,
                    details: anomalyDetails,
                  },
                })
              : await tx.anomalyFlag.create({
                  data: {
                    cycleId: cycle.id,
                    type: 'GROWTH_SCORE_JUMP',
                    subjectType: 'STUDENT',
                    subjectId: enrollment.studentId,
                    principalVisible: true,
                    details: anomalyDetails,
                  },
                });
            anomaliesCreated += 1;
            await audit(tx, {
              schoolId: scope.schoolId,
              actorUserId: scope.userId,
              action: 'ESCALATE',
              entityType: 'AnomalyFlag',
              entityId: anomaly.id,
              after: { type: 'GROWTH_SCORE_JUMP', studentId: enrollment.studentId },
            });
          }
          if (!evidence.laterSnapshotStudents.has(enrollment.studentId)) {
            const student = await tx.studentProfile.findUnique({
              where: { id: enrollment.studentId },
              select: { personalBestScore: true },
            });
            await tx.studentProfile.update({
              where: { id: enrollment.studentId },
              data: {
                currentGrowthScore: overallScore,
                currentGrowthState: state?.label ?? null,
                personalBestScore: Math.max(Number(student?.personalBestScore ?? 0), overallScore),
              },
            });
          }
          await audit(tx, {
            schoolId: scope.schoolId,
            actorUserId: scope.userId,
            action: 'CREATE',
            entityType: 'GrowthScoreSnapshot',
            entityId: snapshot.id,
            after: { cycleId: cycle.id, studentId: enrollment.studentId, version, overallScore },
          });
        }
        cycle = await tx.growthCycle.update({
          where: { id: cycle.id },
          data: { status: 'COMPUTED', lastRecalculatedAt: now },
          select: cycleSelect,
        });
        await audit(tx, {
          schoolId: scope.schoolId,
          actorUserId: scope.userId,
          action: 'UPDATE',
          entityType: 'GrowthCycle',
          entityId: cycle.id,
          after: { status: 'COMPUTED', reason, studentCount: enrollments.length },
        });
        const result = {
          cycle: publicCycle(cycle, systemDay ?? todayUtc()),
          studentsCalculated: enrollments.length,
          anomaliesFlagged: anomaliesCreated,
        };
        return isSystemRun ? { outcome: 'COMPUTED', ...result } : result;
      },
      { isolationLevel: 'ReadCommitted', timeout: 60_000 },
    );
  }

  static async recalculateForSystem(cycleId, { schoolId, now = new Date() }) {
    return GrowthService.recalculate(cycleId, 'Scheduled overdue-cycle computation', null, {
      system: true,
      schoolId,
      now,
    });
  }

  static async lockCycle(cycleId, reason, actor) {
    const scope = actorScope(actor);
    const now = todayUtc();
    return prisma.$transaction(async (tx) => {
      const cycle = await getCycle(tx, cycleId, scope.schoolId);
      assertCycleMutable(cycle);
      if (cycle.status !== 'COMPUTED') {
        throw new CustomError('Only a computed Growth cycle can be locked', 409);
      }
      if (now <= cycle.endsOn) {
        throw new CustomError('The complete 15-day window must elapse before locking', 409);
      }
      const lockedAt = new Date();
      const updated = await tx.growthCycle.update({
        where: { id: cycle.id },
        data: { status: 'LOCKED', lockedAt },
        select: cycleSelect,
      });
      await audit(tx, {
        schoolId: scope.schoolId,
        actorUserId: scope.userId,
        action: 'UPDATE',
        entityType: 'GrowthCycle',
        entityId: cycle.id,
        before: { status: cycle.status },
        after: { status: 'LOCKED', lockedAt, reason },
      });
      return publicCycle(updated, now);
    });
  }

  static async getOwnGrowth({ limit }, actor) {
    const scope = actorScope(actor, 'STUDENT');
    const student = await prisma.studentProfile.findFirst({
      where: { userId: scope.userId, schoolId: scope.schoolId },
      select: {
        id: true,
        currentGrowthScore: true,
        currentGrowthState: true,
        personalBestScore: true,
      },
    });
    if (!student) throw new CustomError('Student profile is unavailable', 403);
    const [snapshots, incidents, pointLedger] = await Promise.all([
      prisma.growthScoreSnapshot.findMany({
        where: {
          studentId: student.id,
          isCurrent: true,
          cycle: { schoolId: scope.schoolId },
        },
        take: limit,
        orderBy: [{ cycle: { endsOn: 'desc' } }, { computedAt: 'desc' }],
        select: {
          id: true,
          version: true,
          overallScore: true,
          direction: true,
          computedAt: true,
          summary: true,
          growthState: { select: { code: true, label: true, color: true } },
          cycle: {
            select: { id: true, cycleNumber: true, startsOn: true, endsOn: true, status: true },
          },
          dimensions: {
            orderBy: { dimension: { sortOrder: 'asc' } },
            select: {
              value: true,
              weight: true,
              insight: true,
              actionableTip: true,
              dimension: { select: { code: true, name: true } },
            },
          },
        },
      }),
      prisma.disciplinaryIncident.findMany({
        where: { studentId: student.id, cycle: { schoolId: scope.schoolId } },
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: { id: true, cycleId: true, createdAt: true },
      }),
      prisma.activityEvent.aggregate({
        where: { studentId: student.id, schoolId: scope.schoolId },
        _sum: { points: true },
      }),
    ]);
    const history = snapshots.map((snapshot) => ({
      id: snapshot.id,
      version: snapshot.version,
      score: Number(snapshot.overallScore),
      direction: snapshot.direction,
      computedAt: snapshot.computedAt,
      summary: snapshot.summary,
      state: snapshot.growthState,
      cycle: snapshot.cycle,
      dimensions: snapshot.dimensions.map((dimension) => ({
        code: dimension.dimension.code,
        name: dimension.dimension.name,
        value: Number(dimension.value),
        weight: Number(dimension.weight),
        insight: dimension.insight,
        actionableTip: dimension.actionableTip,
      })),
    }));
    const timeline = [
      ...history.map((snapshot) => ({
        id: `snapshot-${snapshot.id}`,
        type: 'CYCLE_SCORE',
        occurredAt: snapshot.computedAt,
        cycleId: snapshot.cycle.id,
        message: `Cycle ${snapshot.cycle.cycleNumber} Growth snapshot is ready.`,
        score: snapshot.score,
      })),
      ...incidents.map((incident) => ({
        id: `concern-${incident.id}`,
        type: 'CONCERN_NOTE',
        occurredAt: incident.createdAt,
        cycleId: incident.cycleId,
        message: 'A concern was noted.',
      })),
    ].sort((left, right) => new Date(right.occurredAt) - new Date(left.occurredAt));
    const current = history[0] ?? null;
    return {
      profile: {
        currentScore:
          current?.score ??
          (student.currentGrowthScore === null ? null : Number(student.currentGrowthScore)),
        currentState: current?.state?.label ?? student.currentGrowthState,
        personalBestScore: student.personalBestScore ? Number(student.personalBestScore) : null,
        accumulatedPoints: pointLedger._sum.points ?? 0,
      },
      current,
      history,
      insights:
        current?.dimensions.map((dimension) => ({
          code: dimension.code,
          name: dimension.name,
          insight: dimension.insight,
          actionableTip: dimension.actionableTip,
        })) ?? [],
      timeline,
      privacy: 'This view contains only your own Growth information.',
    };
  }

  static async getOwnPointHistory({ page, limit }, actor) {
    const scope = actorScope(actor, 'STUDENT');
    const student = await prisma.studentProfile.findFirst({
      where: { userId: scope.userId, schoolId: scope.schoolId },
      select: { id: true },
    });
    if (!student) throw new CustomError('Student profile is unavailable', 403);

    const where = {
      studentId: student.id,
      schoolId: scope.schoolId,
      points: { not: 0 },
    };
    const [events, totals, earned, reversed] = await Promise.all([
      prisma.activityEvent.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          type: true,
          sourceType: true,
          sourceId: true,
          points: true,
          metadata: true,
          createdAt: true,
          cycle: {
            select: { cycleNumber: true, startsOn: true, endsOn: true },
          },
        },
      }),
      prisma.activityEvent.aggregate({
        where,
        _count: { _all: true },
        _sum: { points: true },
      }),
      prisma.activityEvent.aggregate({
        where: { ...where, points: { gt: 0 } },
        _sum: { points: true },
      }),
      prisma.activityEvent.aggregate({
        where: { ...where, points: { lt: 0 } },
        _sum: { points: true },
      }),
    ]);

    const labels = {
      QUIZ_ATTEMPTED: 'Quiz completed',
      QUIZ_SCORE: 'Quiz result recorded',
      RESOURCE_ACKNOWLEDGED: 'Learning activity acknowledged',
      HOMEWORK_SUBMITTED: 'Learning activity submitted',
      SPARK_ATTEMPTED: 'Spark response submitted',
      SPARK_STREAK_BADGE: 'Spark milestone earned',
      ECHO_SUBMITTED: 'Echo submitted',
      ECHO_ACKNOWLEDGED: 'Echo acknowledged privately',
      ECHO_DISCARDED: 'Echo submission points reversed',
      ECHO_CLASS_PROMOTED: 'Echo promoted to the Class Wall',
      ECHO_SCHOOL_PROMOTED: 'Echo promoted to the School Wall',
      ECHO_APPROVED: 'Echo published',
      ECHO_REMARKED: 'Echo feedback recorded',
      ACHIEVEMENT_VERIFIED: 'Achievement verified',
      OBSERVATION_LOGGED: 'Growth observation recorded',
      BADGE_EARNED: 'Milestone earned',
      MANUAL_ADJUSTMENT: 'Confirmed points adjustment',
      REVERSAL: 'Earlier points reversed',
    };
    const sourceLabels = {
      QUIZ_ATTEMPTED: 'Quiz',
      QUIZ_SCORE: 'Quiz',
      RESOURCE_ACKNOWLEDGED: 'Learning activity',
      HOMEWORK_SUBMITTED: 'Learning activity',
      SPARK_ATTEMPTED: 'Spark',
      SPARK_STREAK_BADGE: 'Spark',
      ECHO_SUBMITTED: 'Echo',
      ECHO_ACKNOWLEDGED: 'Echo',
      ECHO_DISCARDED: 'Echo',
      ECHO_CLASS_PROMOTED: 'Echo',
      ECHO_SCHOOL_PROMOTED: 'Echo',
      ECHO_APPROVED: 'Echo',
      ECHO_REMARKED: 'Echo',
      ACHIEVEMENT_VERIFIED: 'Achievement',
      OBSERVATION_LOGGED: 'Observation',
      BADGE_EARNED: 'Milestone',
      MANUAL_ADJUSTMENT: 'School review',
      REVERSAL: 'Points ledger',
    };
    const achievementIds = events
      .filter((event) => event.type === 'ACHIEVEMENT_VERIFIED' && event.sourceId)
      .map((event) => event.sourceId);
    const quizAttemptIds = events
      .filter((event) => ['QUIZ_ATTEMPTED', 'QUIZ_SCORE'].includes(event.type) && event.sourceId)
      .map((event) => event.sourceId);
    const echoIds = events
      .filter((event) => event.type.startsWith('ECHO_') && event.sourceId)
      .map((event) => event.sourceId);
    const [achievements, quizAttempts, echoes] = await Promise.all([
      achievementIds.length
        ? prisma.achievement.findMany({
            where: { id: { in: achievementIds }, studentId: student.id },
            select: { id: true, title: true },
          })
        : [],
      quizAttemptIds.length
        ? prisma.quizAttempt.findMany({
            where: { id: { in: quizAttemptIds }, studentId: student.id },
            select: { id: true, quiz: { select: { title: true } } },
          })
        : [],
      echoIds.length
        ? prisma.echo.findMany({
            where: { id: { in: echoIds }, studentId: student.id },
            select: { id: true, category: true },
          })
        : [],
    ]);
    const achievementTitles = new Map(achievements.map((item) => [item.id, item.title]));
    const quizTitles = new Map(quizAttempts.map((item) => [item.id, item.quiz.title]));
    const echoCategories = new Map(
      echoes.map((item) => [
        item.id,
        item.category
          .toLowerCase()
          .replaceAll('_', ' ')
          .replace(/^./, (letter) => letter.toUpperCase()),
      ]),
    );
    const total = totals._count._all;
    const items = events.map((event) => {
      const achievement =
        event.type === 'ACHIEVEMENT_VERIFIED' && event.metadata?.categoryName
          ? {
              category: String(event.metadata.categoryName),
              maximumPoints: Number(event.metadata.maximumPoints),
              growthWeight: Number(event.metadata.growthWeight),
              growthContribution: Number(event.metadata.growthContribution),
              growthDimension: String(event.metadata.growthDimension ?? 'PART'),
            }
          : null;
      const sourceLabel = sourceLabels[event.type] ?? 'School activity';
      const observationLabels =
        event.type === 'OBSERVATION_LOGGED' && Array.isArray(event.metadata?.categoryLabels)
          ? event.metadata.categoryLabels.map(String).join(', ')
          : null;
      const sourceTitle =
        achievementTitles.get(event.sourceId) ??
        quizTitles.get(event.sourceId) ??
        echoCategories.get(event.sourceId) ??
        observationLabels;
      return {
        id: event.id,
        type: event.type,
        label: labels[event.type] ?? 'Points updated',
        source: sourceLabel,
        scope: sourceTitle
          ? `${sourceLabel} · ${sourceTitle}`
          : achievement
            ? `Achievement · ${achievement.category}`
            : sourceLabel,
        points: event.points,
        occurredAt: event.createdAt,
        cycle: event.cycle,
        scoring:
          achievement &&
          Number.isFinite(achievement.maximumPoints) &&
          Number.isFinite(achievement.growthWeight) &&
          Number.isFinite(achievement.growthContribution)
            ? achievement
            : null,
      };
    });

    return {
      summary: {
        balance: totals._sum.points ?? 0,
        earned: earned._sum.points ?? 0,
        reversed: Math.abs(reversed._sum.points ?? 0),
        entries: total,
      },
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasNext: page * limit < total,
        hasPrevious: page > 1,
      },
      privacy: 'Only your own points ledger is included.',
    };
  }

  static async getOwnObservations({ page, limit }, actor) {
    const scope = actorScope(actor, 'STUDENT');
    const student = await prisma.studentProfile.findFirst({
      where: { userId: scope.userId, schoolId: scope.schoolId },
      select: { id: true },
    });
    if (!student) throw new CustomError('Student profile is unavailable', 403);

    const where = {
      studentId: student.id,
      cycle: { schoolId: scope.schoolId },
    };
    const [observations, total] = await Promise.all([
      prisma.observation.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          type: true,
          note: true,
          rating: true,
          awardedPoints: true,
          weighted: true,
          createdAt: true,
          teacher: { select: { fullName: true, avatarUrl: true } },
          cycle: { select: { cycleNumber: true, startsOn: true, endsOn: true } },
          tags: {
            orderBy: { tag: { sortOrder: 'asc' } },
            select: {
              labelSnapshot: true,
              minPointsSnapshot: true,
              maxPointsSnapshot: true,
              awardedPoints: true,
            },
          },
          tag: { select: { label: true, minPoints: true, maxPoints: true } },
        },
      }),
      prisma.observation.count({ where }),
    ]);

    return {
      items: observations.map((observation) => {
        const categories = observation.tags.length
          ? observation.tags.map((category) => ({
              label: category.labelSnapshot,
              minPoints: category.minPointsSnapshot,
              maxPoints: category.maxPointsSnapshot,
              awardedPoints: category.awardedPoints,
            }))
          : observation.tag
            ? [
                {
                  label: observation.tag.label,
                  minPoints: observation.tag.minPoints,
                  maxPoints: observation.tag.maxPoints,
                  awardedPoints: observation.awardedPoints,
                },
              ]
            : [];
        return {
          id: observation.id,
          type: observation.type,
          feedback: observation.note,
          rating: observation.rating,
          awardedPoints: observation.awardedPoints,
          pointStatus:
            observation.awardedPoints > 0
              ? 'AWARDED'
              : observation.type === 'CONCERN'
                ? 'NON_SCORING_CONCERN'
                : observation.weighted
                  ? 'NO_POINTS'
                  : 'LIMIT_REACHED',
          categories,
          teacher: observation.teacher,
          cycle: observation.cycle,
          createdAt: observation.createdAt,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasNext: page * limit < total,
        hasPrevious: page > 1,
      },
      privacy: 'Only observations recorded for your own student profile are included.',
    };
  }
}
