import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const SAFE_ACTIVITY = Object.freeze({
  QUIZ_ATTEMPTED: 'Quiz attempted',
  QUIZ_SCORE: 'Quiz result recorded',
  RESOURCE_ACKNOWLEDGED: 'Learning activity acknowledged',
  HOMEWORK_SUBMITTED: 'Learning activity response submitted',
  SPARK_ATTEMPTED: 'Spark response submitted',
  SPARK_STREAK_BADGE: 'Spark Gold milestone earned',
  ECHO_SUBMITTED: 'Echo submitted',
  ECHO_ACKNOWLEDGED: 'Echo acknowledged privately',
  ECHO_DISCARDED: 'Echo submission points reversed',
  ECHO_CLASS_PROMOTED: 'Echo promoted to the Class Wall',
  ECHO_SCHOOL_PROMOTED: 'Echo promoted to the School Wall',
  ECHO_APPROVED: 'Echo published',
  ECHO_REMARKED: 'Teacher remarked on an Echo',
  ACHIEVEMENT_VERIFIED: 'Achievement verified',
  BADGE_EARNED: 'Milestone earned',
});

const identityFor = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
});

export class StudentProfileService {
  static async updateOwn(input, actor) {
    const identity = identityFor(actor);
    if (!identity.userId || !identity.schoolId || identity.kind !== 'STUDENT') {
      throw new CustomError('Student profile access is required', 403);
    }
    return prisma.$transaction(async (tx) => {
      const existing = await tx.studentProfile.findFirst({
        where: {
          userId: identity.userId,
          schoolId: identity.schoolId,
          user: { status: 'ACTIVE', kind: 'STUDENT' },
        },
        select: {
          id: true,
          gender: true,
          dateOfBirth: true,
          guardianName: true,
          guardianPhone: true,
          aspiration: true,
          interests: true,
          user: { select: { phone: true } },
        },
      });
      if (!existing) throw new CustomError('Student profile is unavailable', 403);
      if (input.phone !== undefined) {
        await tx.user.update({
          where: { id: identity.userId },
          data: { phone: input.phone || null },
        });
      }
      const updated = await tx.studentProfile.update({
        where: { id: existing.id },
        data: {
          ...(input.gender !== undefined ? { gender: input.gender } : {}),
          ...(input.dateOfBirth !== undefined ? { dateOfBirth: input.dateOfBirth } : {}),
          ...(input.guardianName !== undefined ? { guardianName: input.guardianName || null } : {}),
          ...(input.guardianPhone !== undefined
            ? { guardianPhone: input.guardianPhone || null }
            : {}),
          ...(input.aspiration !== undefined ? { aspiration: input.aspiration || null } : {}),
          ...(input.interests !== undefined ? { interests: input.interests } : {}),
        },
        select: {
          gender: true,
          dateOfBirth: true,
          guardianName: true,
          guardianPhone: true,
          aspiration: true,
          interests: true,
          user: { select: { phone: true } },
        },
      });
      const before = {
        phone: existing.user.phone,
        gender: existing.gender,
        dateOfBirth: existing.dateOfBirth,
        guardianName: existing.guardianName,
        guardianPhone: existing.guardianPhone,
        aspiration: existing.aspiration,
        interests: existing.interests,
      };
      const after = {
        phone: updated.user.phone,
        gender: updated.gender,
        dateOfBirth: updated.dateOfBirth,
        guardianName: updated.guardianName,
        guardianPhone: updated.guardianPhone,
        aspiration: updated.aspiration,
        interests: updated.interests,
      };
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'UPDATE',
          entityType: 'StudentProfile',
          entityId: existing.id,
          before,
          after,
          metadata: { source: 'student-own-profile' },
        },
      });
      return { profile: after };
    });
  }

  static async getOwn(query, actor) {
    const identity = identityFor(actor);
    if (!identity.userId || !identity.schoolId || identity.kind !== 'STUDENT') {
      throw new CustomError('Student profile access is required', 403);
    }
    const activityTypes = Object.keys(SAFE_ACTIVITY);
    const [student, pointLedger] = await Promise.all([
      prisma.studentProfile.findFirst({
        where: {
          userId: identity.userId,
          schoolId: identity.schoolId,
          user: { status: 'ACTIVE', kind: 'STUDENT' },
        },
        select: {
          admissionNo: true,
          rollNo: true,
          dateOfBirth: true,
          gender: true,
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
              school: {
                select: { name: true, slug: true, logoUrl: true, timezone: true, status: true },
              },
            },
          },
          enrollments: {
            where: { isCurrent: true },
            take: 1,
            select: {
              rollNo: true,
              joinedOn: true,
              academicYear: { select: { name: true, startsOn: true, endsOn: true } },
              classSection: {
                select: {
                  displayName: true,
                  gradeLevel: { select: { name: true, gradeNumber: true } },
                  section: { select: { name: true } },
                },
              },
            },
          },
          achievements: {
            where: { status: 'VERIFIED' },
            orderBy: [{ verifiedAt: 'desc' }, { id: 'desc' }],
            take: 100,
            select: {
              id: true,
              title: true,
              category: true,
              description: true,
              evidenceUrl: true,
              verifiedAt: true,
            },
          },
          sparkStreaks: {
            take: 1,
            select: {
              currentStreak: true,
              bestStreak: true,
              lastParticipationDate: true,
              goldBadgeEarned: true,
            },
          },
          badges: {
            orderBy: [{ earnedAt: 'desc' }, { id: 'desc' }],
            take: 100,
            select: {
              id: true,
              type: true,
              label: true,
              visibility: true,
              permanent: true,
              earnedAt: true,
            },
          },
          activityEvents: {
            where: { type: { in: activityTypes } },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: query.activityLimit,
            select: { id: true, type: true, points: true, metadata: true, createdAt: true },
          },
          _count: {
            select: {
              sparkResponses: true,
              echoes: true,
              quizAttempts: true,
            },
          },
        },
      }),
      prisma.activityEvent.aggregate({
        where: {
          schoolId: identity.schoolId,
          student: { userId: identity.userId },
        },
        _sum: { points: true },
      }),
    ]);
    if (!student) throw new CustomError('Student profile is unavailable', 403);
    const { user, enrollments, sparkStreaks, _count, ...profile } = student;
    return {
      profile: {
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        email: user.email,
        phone: user.phone,
        status: user.status,
        admissionNo: profile.admissionNo,
        rollNo: enrollments[0]?.rollNo ?? profile.rollNo,
        dateOfBirth: profile.dateOfBirth,
        gender: profile.gender,
        guardianName: profile.guardianName,
        guardianPhone: profile.guardianPhone,
        aspiration: profile.aspiration,
        interests: profile.interests,
      },
      school: user.school,
      enrollment: enrollments[0] ?? null,
      growth: {
        currentScore: profile.currentGrowthScore,
        currentState: profile.currentGrowthState,
        personalBestScore: profile.personalBestScore,
        accumulatedPoints: pointLedger._sum.points ?? 0,
      },
      spark: {
        ...(sparkStreaks[0] ?? {
          currentStreak: 0,
          bestStreak: 0,
          lastParticipationDate: null,
          goldBadgeEarned: false,
        }),
        responseCount: _count.sparkResponses,
      },
      activityCounts: {
        quizAttempts: _count.quizAttempts,
        sparkResponses: _count.sparkResponses,
        echoes: _count.echoes,
      },
      achievements: profile.achievements,
      badges: profile.badges,
      activityTimeline: profile.activityEvents.map((event) => ({
        id: event.id,
        type: event.type,
        label: SAFE_ACTIVITY[event.type],
        points: event.points,
        scope:
          event.type === 'ACHIEVEMENT_VERIFIED' && event.metadata?.categoryName
            ? `Achievement · ${event.metadata.categoryName}`
            : SAFE_ACTIVITY[event.type],
        growthDimension:
          event.type === 'ACHIEVEMENT_VERIFIED'
            ? (event.metadata?.growthDimension ?? 'PART')
            : null,
        occurredAt: event.createdAt,
      })),
    };
  }
}
