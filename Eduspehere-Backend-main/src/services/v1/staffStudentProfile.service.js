import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const ADMIN_KINDS = new Set(['PRINCIPAL', 'SCHOOL_ADMIN']);
const CLASS_WIDE_ROLES = new Set(['CLASS_TEACHER', 'CO_TEACHER']);
const SAFE_ACTIVITY_LABELS = Object.freeze({
  QUIZ_ATTEMPTED: 'Quiz attempted',
  QUIZ_SCORE: 'Quiz result recorded',
  RESOURCE_ACKNOWLEDGED: 'Resource acknowledged',
  HOMEWORK_SUBMITTED: 'Homework submitted',
  SPARK_ATTEMPTED: 'Spark response submitted',
  SPARK_STREAK_BADGE: 'Spark milestone earned',
  ECHO_SUBMITTED: 'Echo submitted',
  ECHO_ACKNOWLEDGED: 'Echo acknowledged privately',
  ECHO_DISCARDED: 'Echo submission points reversed',
  ECHO_CLASS_PROMOTED: 'Echo promoted to the Class Wall',
  ECHO_SCHOOL_PROMOTED: 'Echo promoted to the School Wall',
  ECHO_APPROVED: 'Echo published',
  ECHO_REMARKED: 'Teacher remarked on an Echo',
  ACHIEVEMENT_VERIFIED: 'Achievement verified',
  OBSERVATION_LOGGED: 'Teacher observation recorded',
  BADGE_EARNED: 'Badge earned',
  MANUAL_ADJUSTMENT: 'Admin-confirmed conduct event',
  REVERSAL: 'Prior event reversed',
});

const activeAt = (at = new Date()) => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: at } }] },
    { OR: [{ endsOn: null }, { endsOn: { gte: at } }] },
  ],
});

const numberOrNull = (value) => (value === null || value === undefined ? null : Number(value));

const staffIdentity = (actor) => {
  const identity = {
    userId: actor?.id ?? actor?.userId,
    schoolId: actor?.schoolId,
    kind: actor?.kind ?? actor?.userType,
    permissions: Array.isArray(actor?.permissions) ? actor.permissions : [],
  };
  if (
    !identity.userId ||
    !identity.schoolId ||
    !['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER'].includes(identity.kind)
  ) {
    throw new CustomError('A school staff context is required', 403);
  }
  return identity;
};

const resolveAccessScope = async (identity, enrollment) => {
  if (ADMIN_KINDS.has(identity.kind)) {
    return {
      mode: 'SCHOOL_OVERSIGHT',
      canViewContact: true,
      canViewAllSubjects: true,
      classSubjectIds: [],
    };
  }
  if (!enrollment) throw new CustomError('Assigned student not found', 404);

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
        classSectionId: enrollment.classSectionId,
        ...activeAt(),
      },
      select: { role: true },
    }),
    prisma.subjectTeacherMapping.findMany({
      where: {
        teacherId: teacher.id,
        classSubject: { classSectionId: enrollment.classSectionId },
        ...activeAt(),
      },
      select: { classSubjectId: true },
    }),
  ]);
  if (!assignments.length && !mappings.length) {
    throw new CustomError('Assigned student not found', 404);
  }
  const roles = assignments.map(({ role }) => role);
  const canViewAllSubjects = roles.some((role) => CLASS_WIDE_ROLES.has(role));
  return {
    mode: canViewAllSubjects ? 'MAPPED_CLASS' : 'MAPPED_SUBJECT',
    canViewContact: canViewAllSubjects,
    canViewAllSubjects,
    classSubjectIds: mappings.map(({ classSubjectId }) => classSubjectId),
  };
};

const subjectFilter = (scope) =>
  scope.canViewAllSubjects
    ? {}
    : {
        classSubjectId: {
          in: scope.classSubjectIds,
        },
      };

const projectSnapshot = (snapshot) => ({
  id: snapshot.id,
  score: numberOrNull(snapshot.overallScore),
  direction: snapshot.direction,
  summary: snapshot.summary,
  computedAt: snapshot.computedAt,
  state: snapshot.growthState?.label ?? snapshot.growthState?.code ?? null,
  cycle: snapshot.cycle,
  dimensions: snapshot.dimensions.map((item) => ({
    code: item.dimension.code,
    name: item.dimension.name,
    value: numberOrNull(item.value),
    weight: numberOrNull(item.weight),
    insight: item.insight,
    actionableTip: item.actionableTip,
  })),
});

export class StaffStudentProfileService {
  static async update(studentUserId, input, actor) {
    const identity = staffIdentity(actor);
    if (!ADMIN_KINDS.has(identity.kind) || !identity.permissions.includes('school:users:manage')) {
      throw new CustomError('Student profile management permission is required', 403);
    }

    return prisma.$transaction(async (tx) => {
      const student = await tx.studentProfile.findFirst({
        where: {
          userId: studentUserId,
          schoolId: identity.schoolId,
          user: { schoolId: identity.schoolId, kind: 'STUDENT' },
        },
        select: {
          id: true,
          admissionNo: true,
          rollNo: true,
          gender: true,
          dateOfBirth: true,
          guardianName: true,
          guardianPhone: true,
          user: { select: { id: true, fullName: true, phone: true } },
          enrollments: {
            where: { isCurrent: true },
            orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
            take: 1,
            select: { id: true, rollNo: true },
          },
        },
      });
      if (!student) throw new CustomError('Student profile not found', 404);

      const currentEnrollment = student.enrollments[0] ?? null;
      const before = {
        fullName: student.user.fullName,
        admissionNo: student.admissionNo,
        rollNo: currentEnrollment?.rollNo ?? student.rollNo,
        phone: student.user.phone,
        gender: student.gender,
        dateOfBirth: student.dateOfBirth,
        guardianName: student.guardianName,
        guardianPhone: student.guardianPhone,
      };

      if (input.fullName !== undefined || input.phone !== undefined) {
        await tx.user.update({
          where: { id: student.user.id },
          data: {
            ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
            ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
          },
        });
      }
      await tx.studentProfile.update({
        where: { id: student.id },
        data: {
          ...(input.admissionNo !== undefined ? { admissionNo: input.admissionNo || null } : {}),
          ...(!currentEnrollment && input.rollNo !== undefined
            ? { rollNo: input.rollNo || null }
            : {}),
          ...(input.gender !== undefined ? { gender: input.gender } : {}),
          ...(input.dateOfBirth !== undefined ? { dateOfBirth: input.dateOfBirth } : {}),
          ...(input.guardianName !== undefined ? { guardianName: input.guardianName || null } : {}),
          ...(input.guardianPhone !== undefined
            ? { guardianPhone: input.guardianPhone || null }
            : {}),
        },
      });
      if (currentEnrollment && input.rollNo !== undefined) {
        await tx.studentEnrollment.update({
          where: { id: currentEnrollment.id },
          data: { rollNo: input.rollNo || null },
        });
      }

      const after = { ...before, ...input };
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'UPDATE',
          entityType: 'StudentProfile',
          entityId: student.id,
          before,
          after,
          metadata: { source: 'staff-student-profile', studentUserId },
        },
      });
      await tx.notification.create({
        data: {
          schoolId: identity.schoolId,
          category: 'SYSTEM',
          title: 'Your school updated your profile',
          body: 'Review your profile to see the latest school-recorded information.',
          audienceSize: 1,
          sourceType: 'StudentProfile',
          sourceId: student.id,
          recipients: {
            create: { studentId: student.id, userId: student.user.id },
          },
        },
      });
      return { profile: after };
    });
  }

  static async get(studentUserId, actor) {
    const identity = staffIdentity(actor);
    const student = await prisma.studentProfile.findFirst({
      where: {
        userId: studentUserId,
        schoolId: identity.schoolId,
        user: {
          schoolId: identity.schoolId,
          kind: 'STUDENT',
          ...(identity.kind === 'TEACHER' ? { status: 'ACTIVE' } : {}),
        },
      },
      select: {
        id: true,
        userId: true,
        studentCode: true,
        admissionNo: true,
        rollNo: true,
        gender: true,
        dateOfBirth: true,
        guardianName: true,
        guardianPhone: true,
        aspiration: true,
        interests: true,
        currentGrowthScore: true,
        currentGrowthState: true,
        personalBestScore: true,
        user: {
          select: {
            fullName: true,
            avatarUrl: true,
            email: true,
            phone: true,
            status: true,
            createdAt: true,
            lastLoginAt: true,
          },
        },
        enrollments: {
          where: { isCurrent: true },
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          take: 1,
          select: {
            id: true,
            classSectionId: true,
            rollNo: true,
            joinedOn: true,
            academicYear: {
              select: { id: true, name: true, startsOn: true, endsOn: true, isCurrent: true },
            },
            classSection: {
              select: {
                id: true,
                displayName: true,
                roomNo: true,
                gradeLevel: { select: { id: true, name: true, gradeNumber: true } },
                section: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });
    if (!student) throw new CustomError('Student profile not found', 404);

    const enrollment = student.enrollments[0] ?? null;
    const scope = await resolveAccessScope(identity, enrollment);
    const academicSubjectFilter = subjectFilter(scope);
    const quizWhere = {
      studentId: student.id,
      quiz: { schoolId: identity.schoolId, ...academicSubjectFilter },
    };
    const resourceWhere = {
      studentId: student.id,
      resource: { schoolId: identity.schoolId, ...academicSubjectFilter },
    };
    const admin = ADMIN_KINDS.has(identity.kind);

    const [
      growthHistory,
      achievements,
      badges,
      sparkStreak,
      activity,
      quizAttempts,
      quizAttemptCount,
      resourceAcknowledgements,
      resourceAcknowledgementCount,
      homeworkSubmissions,
      homeworkSubmissionCount,
      sparkResponseCount,
      echoCount,
      observations,
      concerns,
      incidents,
      pointLedger,
    ] = await Promise.all([
      prisma.growthScoreSnapshot.findMany({
        where: { studentId: student.id, isCurrent: true, cycle: { schoolId: identity.schoolId } },
        orderBy: [{ computedAt: 'desc' }, { id: 'desc' }],
        take: 6,
        select: {
          id: true,
          overallScore: true,
          direction: true,
          summary: true,
          computedAt: true,
          growthState: { select: { code: true, label: true } },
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
      prisma.achievement.findMany({
        where: { studentId: student.id, status: 'VERIFIED' },
        orderBy: [{ verifiedAt: 'desc' }, { id: 'desc' }],
        take: 20,
        select: {
          id: true,
          title: true,
          category: true,
          awardedPoints: true,
          categoryGrowthWeight: true,
          description: true,
          evidenceUrl: true,
          verifiedAt: true,
        },
      }),
      prisma.badgeAward.findMany({
        where: { studentId: student.id },
        orderBy: [{ earnedAt: 'desc' }, { id: 'desc' }],
        take: 20,
        select: {
          id: true,
          type: true,
          label: true,
          visibility: true,
          permanent: true,
          earnedAt: true,
        },
      }),
      prisma.sparkStreak.findUnique({
        where: { studentId: student.id },
        select: {
          currentStreak: true,
          bestStreak: true,
          lastParticipationDate: true,
          goldBadgeEarned: true,
        },
      }),
      prisma.activityEvent.findMany({
        where: {
          studentId: student.id,
          schoolId: identity.schoolId,
          type: { in: Object.keys(SAFE_ACTIVITY_LABELS) },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 20,
        select: { id: true, type: true, points: true, metadata: true, createdAt: true },
      }),
      prisma.quizAttempt.findMany({
        where: quizWhere,
        orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
        take: 10,
        select: {
          id: true,
          status: true,
          score: true,
          maxScore: true,
          submittedAt: true,
          quiz: {
            select: {
              id: true,
              title: true,
              classSubject: {
                select: { subject: { select: { id: true, name: true, code: true } } },
              },
            },
          },
        },
      }),
      prisma.quizAttempt.count({ where: quizWhere }),
      prisma.resourceAcknowledgement.findMany({
        where: resourceWhere,
        orderBy: [{ acknowledgedAt: 'desc' }, { id: 'desc' }],
        take: 10,
        select: {
          id: true,
          acknowledgedAt: true,
          resource: {
            select: {
              id: true,
              title: true,
              type: true,
              classSubject: {
                select: { subject: { select: { id: true, name: true, code: true } } },
              },
            },
          },
        },
      }),
      prisma.resourceAcknowledgement.count({ where: resourceWhere }),
      prisma.homeworkSubmission.findMany({
        where: resourceWhere,
        orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
        take: 10,
        select: {
          id: true,
          status: true,
          submittedAt: true,
          reviewedAt: true,
          feedback: true,
          resource: {
            select: {
              id: true,
              title: true,
              classSubject: {
                select: { subject: { select: { id: true, name: true, code: true } } },
              },
            },
          },
        },
      }),
      prisma.homeworkSubmission.count({ where: resourceWhere }),
      prisma.sparkResponse.count({ where: { studentId: student.id } }),
      scope.canViewAllSubjects
        ? prisma.echo.count({ where: { studentId: student.id } })
        : Promise.resolve(null),
      prisma.observation.findMany({
        where: {
          studentId: student.id,
          ...(admin ? {} : { teacherUserId: identity.userId }),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 20,
        select: {
          id: true,
          type: true,
          note: true,
          rating: true,
          weighted: true,
          awardedPoints: true,
          createdAt: true,
          teacher: { select: { id: true, fullName: true, avatarUrl: true } },
          tag: { select: { slug: true, label: true, type: true } },
          tags: {
            select: { tag: { select: { slug: true, label: true, type: true } } },
          },
          cycle: { select: { id: true, cycleNumber: true } },
        },
      }),
      admin
        ? prisma.concernEscalation.findMany({
            where: { studentId: student.id, cycle: { schoolId: identity.schoolId } },
            orderBy: [{ openedAt: 'desc' }, { id: 'desc' }],
            take: 10,
            select: {
              id: true,
              tier: true,
              status: true,
              openedAt: true,
              resolvedAt: true,
              cycle: { select: { id: true, cycleNumber: true } },
            },
          })
        : Promise.resolve([]),
      admin
        ? prisma.disciplinaryIncident.findMany({
            where: { studentId: student.id, cycle: { schoolId: identity.schoolId } },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 10,
            select: {
              id: true,
              title: true,
              description: true,
              resolved: true,
              parentNotifiedAt: true,
              resolvedAt: true,
              createdAt: true,
              cycle: { select: { id: true, cycleNumber: true } },
            },
          })
        : Promise.resolve([]),
      prisma.activityEvent.aggregate({
        where: { studentId: student.id, schoolId: identity.schoolId },
        _sum: { points: true },
      }),
    ]);

    const latestGrowth = growthHistory[0] ? projectSnapshot(growthHistory[0]) : null;
    return {
      student: {
        id: student.id,
        userId: student.userId,
        fullName: student.user.fullName,
        avatarUrl: student.user.avatarUrl,
        status: student.user.status,
        studentCode: student.studentCode,
        admissionNo: student.admissionNo,
        rollNo: enrollment?.rollNo ?? student.rollNo,
        gender: student.gender,
        dateOfBirth: student.dateOfBirth,
        aspiration: student.aspiration,
        interests: student.interests,
        accountCreatedAt: student.user.createdAt,
        lastLoginAt: student.user.lastLoginAt,
        contact: scope.canViewContact
          ? {
              email: student.user.email,
              phone: student.user.phone,
              guardianName: student.guardianName,
              guardianPhone: student.guardianPhone,
            }
          : null,
      },
      enrollment,
      growth: {
        currentScore: numberOrNull(student.currentGrowthScore),
        currentState: student.currentGrowthState,
        personalBestScore: numberOrNull(student.personalBestScore),
        accumulatedPoints: pointLedger._sum.points ?? 0,
        latest: latestGrowth,
        history: growthHistory.map(projectSnapshot),
      },
      engagement: {
        spark: {
          currentStreak: sparkStreak?.currentStreak ?? 0,
          bestStreak: sparkStreak?.bestStreak ?? 0,
          lastParticipationDate: sparkStreak?.lastParticipationDate ?? null,
          goldBadgeEarned: sparkStreak?.goldBadgeEarned ?? false,
          responseCount: sparkResponseCount,
        },
        echoCount,
        quizAttemptCount,
        resourceAcknowledgementCount,
        homeworkSubmissionCount,
      },
      achievements: achievements.map((achievement) => ({
        ...achievement,
        growthWeight:
          achievement.categoryGrowthWeight === null
            ? null
            : Number(achievement.categoryGrowthWeight),
        categoryGrowthWeight: undefined,
      })),
      badges,
      academics: {
        quizAttempts: quizAttempts.map((attempt) => ({
          ...attempt,
          percent:
            attempt.maxScore > 0
              ? Math.round((attempt.score / attempt.maxScore) * 1000) / 10
              : null,
        })),
        resourceAcknowledgements,
        homeworkSubmissions,
      },
      observations,
      safeguarding: admin ? { concerns, incidents } : null,
      recentActivity: activity.map((event) => ({
        id: event.id,
        type: event.type,
        label: SAFE_ACTIVITY_LABELS[event.type],
        points: event.points,
        scope:
          event.type === 'ACHIEVEMENT_VERIFIED' && event.metadata?.categoryName
            ? `Achievement · ${event.metadata.categoryName}`
            : SAFE_ACTIVITY_LABELS[event.type],
        growthDimension:
          event.type === 'ACHIEVEMENT_VERIFIED'
            ? (event.metadata?.growthDimension ?? 'PART')
            : null,
        occurredAt: event.createdAt,
      })),
      access: {
        mode: scope.mode,
        contactVisible: scope.canViewContact,
        safeguardingVisible: admin,
        observationScope: admin ? 'SCHOOL' : 'OWN',
      },
      allowedActions: {
        addObservation:
          identity.kind === 'TEACHER' && identity.permissions.includes('observation:create'),
        manageGrowth: identity.permissions.includes('growth:manage'),
        verifyAchievement: identity.permissions.includes('achievement:verify'),
        manageCredentials: identity.permissions.includes('school:users:manage'),
        editProfile:
          ADMIN_KINDS.has(identity.kind) && identity.permissions.includes('school:users:manage'),
      },
    };
  }
}
