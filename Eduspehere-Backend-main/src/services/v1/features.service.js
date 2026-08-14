import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import {
  buildNotificationAudience,
  STUDENT_NOTIFICATION_EVENTS,
} from '@/domain/notifications/notificationAudience.js';

export class FeaturesService {
  static async logObservation({
    studentId,
    teacherUserId,
    cycleId,
    tagId,
    type,
    note,
    rating = 5,
    weight = 1,
    weighted = true,
  }) {
    if (!studentId || !teacherUserId || !cycleId || !type || !note) {
      throw new CustomError(
        'studentId, teacherUserId, cycleId, type and feedback are required',
        400,
      );
    }
    if (!Number.isInteger(rating) || rating < 0 || rating > 10) {
      throw new CustomError('Observation rating must be between 0 and 10', 400);
    }

    const cycle = await prisma.growthCycle.findUnique({ where: { id: cycleId } });
    if (!cycle) throw new CustomError('Growth cycle not found', 404);

    return prisma.$transaction(async (tx) => {
      const observation = await tx.observation.create({
        data: {
          studentId,
          teacherUserId,
          cycleId,
          tagId,
          type,
          note,
          rating,
          weight,
          weighted,
        },
        include: { student: { include: { user: true } }, teacher: true, cycle: true, tag: true },
      });

      await tx.activityEvent.create({
        data: {
          schoolId: cycle.schoolId,
          studentId,
          cycleId,
          type: 'OBSERVATION_LOGGED',
          sourceType: 'Observation',
          sourceId: observation.id,
          reason: note,
        },
      });

      return observation;
    });
  }

  static async submitQuizAttempt(quizId, { studentId, answers = [] }) {
    if (!studentId) throw new CustomError('studentId is required', 400);

    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: { include: { options: true } } },
    });
    if (!quiz) throw new CustomError('Quiz not found', 404);

    const questionById = new Map(quiz.questions.map((question) => [question.id, question]));
    let score = 0;
    const answerRows = answers.map((answer) => {
      const question = questionById.get(answer.questionId);
      if (!question) throw new CustomError(`Question not found: ${answer.questionId}`, 400);
      const selected = question.options.find((option) => option.id === answer.selectedOptionId);
      const isCorrect = selected?.isCorrect ?? null;
      const awarded = isCorrect ? question.points : 0;
      score += awarded;
      return {
        questionId: answer.questionId,
        selectedOptionId: answer.selectedOptionId,
        textAnswer: answer.textAnswer,
        isCorrect,
        score: awarded,
      };
    });

    const attempt = await prisma.quizAttempt.upsert({
      where: { quizId_studentId: { quizId, studentId } },
      create: {
        quizId,
        studentId,
        status: 'AUTO_SCORED',
        score,
        maxScore:
          quiz.totalMarks || quiz.questions.reduce((sum, question) => sum + question.points, 0),
        submittedAt: new Date(),
        answers: { create: answerRows },
      },
      update: {
        status: 'AUTO_SCORED',
        score,
        maxScore:
          quiz.totalMarks || quiz.questions.reduce((sum, question) => sum + question.points, 0),
        submittedAt: new Date(),
        answers: {
          deleteMany: {},
          create: answerRows,
        },
      },
      include: { answers: true, quiz: true },
    });

    await prisma.activityEvent.create({
      data: {
        schoolId: quiz.schoolId,
        studentId,
        type: 'QUIZ_ATTEMPTED',
        sourceType: 'QuizAttempt',
        sourceId: attempt.id,
        points: score,
        outcomeUnits: score,
      },
    });

    return attempt;
  }

  static async upsertGrowthSnapshot({
    studentId,
    cycleId,
    overallScore,
    direction,
    summary,
    metadata,
    dimensions = [],
  }) {
    if (!studentId || !cycleId || overallScore === undefined || overallScore === null) {
      throw new CustomError('studentId, cycleId and overallScore are required', 400);
    }

    const cycle = await prisma.growthCycle.findUnique({ where: { id: cycleId } });
    if (!cycle) throw new CustomError('Growth cycle not found', 404);
    const student = await prisma.studentProfile.findUnique({ where: { id: studentId } });
    if (!student) throw new CustomError('Student profile not found', 404);

    const growthState = await prisma.growthState.findFirst({
      where: {
        minScore: { lte: overallScore },
        maxScore: { gte: overallScore },
      },
      orderBy: { sortOrder: 'asc' },
    });

    return prisma.$transaction(async (tx) => {
      const snapshot = await tx.growthScoreSnapshot.upsert({
        where: { studentId_cycleId: { studentId, cycleId } },
        create: {
          studentId,
          cycleId,
          overallScore,
          direction,
          summary,
          metadata,
          growthStateId: growthState?.id,
        },
        update: {
          overallScore,
          direction,
          summary,
          metadata,
          growthStateId: growthState?.id,
          computedAt: new Date(),
          dimensions: { deleteMany: {} },
        },
      });

      if (dimensions.length) {
        await tx.dimensionScore.createMany({
          data: dimensions.map((dimension) => ({
            snapshotId: snapshot.id,
            dimensionId: dimension.dimensionId,
            value: dimension.value,
            weight: dimension.weight,
            insight: dimension.insight,
            actionableTip: dimension.actionableTip,
            inputs: dimension.inputs,
          })),
        });
      }

      await tx.studentProfile.update({
        where: { id: studentId },
        data: {
          currentGrowthScore: overallScore,
          currentGrowthState: growthState?.label,
          personalBestScore:
            !student.personalBestScore || Number(overallScore) > Number(student.personalBestScore)
              ? overallScore
              : student.personalBestScore,
        },
      });

      return tx.growthScoreSnapshot.findUnique({
        where: { id: snapshot.id },
        include: {
          student: { include: { user: true } },
          cycle: true,
          growthState: true,
          dimensions: true,
        },
      });
    });
  }

  static async acknowledgeResource(resourceId, { studentId }) {
    if (!studentId) throw new CustomError('studentId is required', 400);

    return prisma.resourceAcknowledgement.upsert({
      where: { resourceId_studentId: { resourceId, studentId } },
      create: { resourceId, studentId },
      update: { acknowledgedAt: new Date() },
      include: { resource: true, student: { include: { user: true } } },
    });
  }

  static async submitHomework(resourceId, { studentId, response, attachmentUrl }) {
    if (!studentId) throw new CustomError('studentId is required', 400);

    const submission = await prisma.homeworkSubmission.upsert({
      where: { resourceId_studentId: { resourceId, studentId } },
      create: {
        resourceId,
        studentId,
        response,
        attachmentUrl,
        status: 'SUBMITTED',
        submittedAt: new Date(),
      },
      update: {
        response,
        attachmentUrl,
        status: 'SUBMITTED',
        submittedAt: new Date(),
      },
      include: { resource: true, student: { include: { user: true } } },
    });

    await prisma.activityEvent.create({
      data: {
        schoolId: submission.resource.schoolId,
        studentId,
        type: 'HOMEWORK_SUBMITTED',
        sourceType: 'HomeworkSubmission',
        sourceId: submission.id,
        participationUnits: 1,
      },
    });

    return submission;
  }

  static async submitSparkResponse(promptId, { studentId, responseText }) {
    if (!studentId || !responseText)
      throw new CustomError('studentId and responseText are required', 400);

    const response = await prisma.sparkResponse.upsert({
      where: { promptId_studentId: { promptId, studentId } },
      create: { promptId, studentId, responseText },
      update: { responseText, status: 'PENDING', submittedAt: new Date() },
      include: { prompt: true, student: { include: { user: true } } },
    });

    await prisma.sparkStreak.upsert({
      where: { studentId },
      create: {
        studentId,
        currentStreak: 1,
        bestStreak: 1,
        lastParticipationDate: new Date(),
      },
      update: {
        currentStreak: { increment: 1 },
        lastParticipationDate: new Date(),
      },
    });

    await prisma.activityEvent.create({
      data: {
        schoolId: response.prompt.schoolId,
        studentId,
        type: 'SPARK_ATTEMPTED',
        sourceType: 'SparkResponse',
        sourceId: response.id,
        participationUnits: 1,
      },
    });

    return response;
  }

  static async moderateEcho(
    echoId,
    { moderatedByUserId, status, archiveReason, remarkText, points = 0 },
  ) {
    if (!moderatedByUserId || !status)
      throw new CustomError('moderatedByUserId and status are required', 400);

    const echo = await prisma.echo.update({
      where: { id: echoId },
      data: {
        status,
        moderatedByUserId,
        archiveReason,
        conductBonus: points,
        schoolWideVisible: status === 'APPROVED' || status === 'FEATURED',
        moderatedAt: new Date(),
        ...(remarkText
          ? {
              remarks: {
                create: {
                  teacherUserId: moderatedByUserId,
                  text: remarkText,
                  points,
                },
              },
            }
          : {}),
      },
      include: { remarks: true, student: { include: { user: true } }, classSection: true },
    });

    if (status === 'APPROVED' || status === 'FEATURED') {
      await prisma.activityEvent.create({
        data: {
          schoolId: echo.classSection.schoolId,
          studentId: echo.studentId,
          type: remarkText ? 'ECHO_REMARKED' : 'ECHO_APPROVED',
          sourceType: 'Echo',
          sourceId: echo.id,
          points,
        },
      });
    }

    return echo;
  }

  static async submitDrop({ schoolId, categoryId, text }) {
    if (!schoolId || !categoryId || !text)
      throw new CustomError('schoolId, categoryId and text are required', 400);

    return prisma.dropSubmission.create({
      data: {
        schoolId,
        categoryId,
        text,
        status: 'REVIEWING',
      },
      include: { category: true },
    });
  }

  static async updateDropStatus(id, { status, internalNotes, addressedPublicNote }) {
    if (!status) throw new CustomError('status is required', 400);

    return prisma.dropSubmission.update({
      where: { id },
      data: {
        status,
        internalNotes,
        addressedPublicNote,
        addressedAt: status === 'ADDRESSED' ? new Date() : undefined,
      },
      include: { category: true },
    });
  }

  static async verifyAchievement(
    id,
    { verifiedByTeacherId, status = 'VERIFIED', secondApproverUserId, badge },
  ) {
    if (!verifiedByTeacherId) throw new CustomError('verifiedByTeacherId is required', 400);

    const achievement = await prisma.achievement.update({
      where: { id },
      data: {
        verifiedByTeacherId,
        status,
        secondApproverUserId,
        verifiedAt: status === 'VERIFIED' ? new Date() : undefined,
      },
      include: { student: { include: { user: true } }, loggedBy: true, verifiedBy: true },
    });

    if (status === 'VERIFIED') {
      const student = achievement.student;
      const badgeAward = badge
        ? await prisma.badgeAward.create({
            data: {
              studentId: achievement.studentId,
              type: badge.type ?? achievement.category,
              label: badge.label ?? achievement.title,
              visibility: badge.visibility ?? 'PRIVATE',
              permanent: badge.permanent ?? false,
              metadata: badge.metadata,
            },
          })
        : null;

      await prisma.activityEvent.create({
        data: {
          schoolId: student.schoolId,
          studentId: achievement.studentId,
          type: badgeAward ? 'BADGE_EARNED' : 'ACHIEVEMENT_VERIFIED',
          sourceType: 'Achievement',
          sourceId: achievement.id,
          points: badge?.points ?? 0,
        },
      });

      return { achievement, badge: badgeAward };
    }

    return { achievement, badge: null };
  }

  static async reactToWallPost(postId, { userId, kind }) {
    if (!userId || !kind) throw new CustomError('userId and kind are required', 400);

    return prisma.wallReaction.upsert({
      where: { postId_userId_kind: { postId, userId, kind } },
      create: { postId, userId, kind },
      update: {},
    });
  }

  static async reviewWallPost(postId, { reviewerUserId, action, note }) {
    if (!action) throw new CustomError('action is required', 400);

    const review = await prisma.wallPostReview.create({
      data: { postId, reviewerUserId, action, note },
      include: { post: true },
    });

    const statusByAction = {
      APPROVE: 'APPROVED',
      PUBLISH: 'PUBLISHED',
      REQUEST_CHANGES: 'REQUESTED_CHANGES',
      DECLINE: 'DECLINED',
      ARCHIVE: 'ARCHIVED',
    };

    await prisma.wallPost.update({
      where: { id: postId },
      data: {
        status: statusByAction[action] ?? undefined,
        publishedAt: action === 'PUBLISH' ? new Date() : undefined,
      },
    });

    return review;
  }

  static async publishAnnouncement(announcementId, { createNotification = true } = {}) {
    const announcement = await prisma.announcement.update({
      where: { id: announcementId },
      data: { publishedAt: new Date() },
      include: { classTargets: true },
    });

    if (!createNotification) return { announcement, notification: null };

    const classSectionIds = announcement.classTargets.map((target) => target.classSectionId);
    const studentWhere =
      announcement.target === 'SPECIFIC_CLASS'
        ? { enrollments: { some: { classSectionId: { in: classSectionIds }, isCurrent: true } } }
        : { schoolId: announcement.schoolId };
    const userWhere =
      announcement.target === 'TEACHERS_ONLY'
        ? { schoolId: announcement.schoolId, kind: 'TEACHER' }
        : {
            schoolId: announcement.schoolId,
            kind: { in: ['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER'] },
          };

    const [students, users] = await Promise.all([
      ['ALL', 'STUDENTS_ONLY', 'SPECIFIC_CLASS'].includes(announcement.target)
        ? prisma.studentProfile.findMany({ where: studentWhere, select: { id: true } })
        : [],
      ['ALL', 'TEACHERS_ONLY'].includes(announcement.target)
        ? prisma.user.findMany({ where: userWhere, select: { id: true } })
        : [],
    ]);

    const notification = await prisma.notification.create({
      data: {
        schoolId: announcement.schoolId,
        category: 'SCHOOL_NOTICE',
        title: announcement.title,
        body: announcement.body,
        urgent: announcement.priority === 'URGENT',
        sourceType: STUDENT_NOTIFICATION_EVENTS.ANNOUNCEMENT,
        sourceId: announcement.id,
        audienceSize: students.length + users.length,
        ...buildNotificationAudience(
          announcement.priority === 'URGENT'
            ? {
                studentIds: students.map(({ id }) => id),
                userIds: users.map(({ id }) => id),
              }
            : announcement.target === 'SPECIFIC_CLASS'
              ? { classSectionIds, userIds: users.map(({ id }) => id) }
              : ['ALL', 'STUDENTS_ONLY'].includes(announcement.target)
                ? { allStudents: true, userIds: users.map(({ id }) => id) }
                : { userIds: users.map(({ id }) => id) },
        ),
      },
      include: { recipients: true },
    });

    return { announcement, notification };
  }

  static async markNotificationRecipient(recipientId, { read = true, acknowledged = false }) {
    return prisma.notificationRecipient.update({
      where: { id: recipientId },
      data: {
        readAt: read ? new Date() : undefined,
        acknowledgedAt: acknowledged ? new Date() : undefined,
      },
      include: { notification: true },
    });
  }
}
