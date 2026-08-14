import { prisma } from '@/config/app.config.js';
import { quizQuestionSchema } from '@/schema/edusphere/quiz.schema.js';
import { GeminiAIService } from '@/services/common/GeminiAI.service.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { buildCollectiveQuizFeedback } from '@/domain/quizzes/collectiveFeedback.js';
import {
  buildNotificationAudience,
  STUDENT_NOTIFICATION_EVENTS,
} from '@/domain/notifications/notificationAudience.js';

const QUIZ_SOURCE_TYPE = 'QUIZ_ATTEMPT';
const REMINDER_SOURCE_TYPE = 'QUIZ_REMINDER';
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const mediaAssetSelect = {
  id: true,
  url: true,
  mimeType: true,
  width: true,
  height: true,
};

const actorScope = (actor, kind) => {
  const userId = actor?.id ?? actor?.userId;
  if (!userId || !actor?.schoolId || actor.kind !== kind) {
    throw new CustomError(`${kind === 'TEACHER' ? 'Teacher' : 'Student'} access is required`, 403);
  }
  return { userId, schoolId: actor.schoolId };
};

const activeWindow = (now) => {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return {
    AND: [
      { OR: [{ startsOn: null }, { startsOn: { lte: today } }] },
      { OR: [{ endsOn: null }, { endsOn: { gte: today } }] },
    ],
  };
};

const audit = (tx, { action, schoolId, actorUserId, entityId, before, after }) =>
  tx.auditLog.create({
    data: {
      action,
      schoolId,
      actorUserId,
      entityType: 'Quiz',
      entityId,
      before,
      after,
      metadata: { source: 'school-quiz-lifecycle' },
    },
  });

const teacherQuizInclude = {
  classSection: {
    select: {
      id: true,
      displayName: true,
      academicYear: { select: { id: true, name: true } },
    },
  },
  classSubject: {
    select: { id: true, subject: { select: { id: true, name: true, code: true } } },
  },
  questions: {
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      type: true,
      text: true,
      explanation: true,
      imageAsset: { select: mediaAssetSelect },
      points: true,
      sortOrder: true,
      options: {
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          text: true,
          imageAsset: { select: mediaAssetSelect },
          isCorrect: true,
          sortOrder: true,
        },
      },
    },
  },
};

const studentQuestionSelect = {
  id: true,
  type: true,
  text: true,
  imageAsset: { select: mediaAssetSelect },
  points: true,
  sortOrder: true,
  options: {
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      text: true,
      imageAsset: { select: mediaAssetSelect },
      sortOrder: true,
    },
  },
};

const studentResultInclude = {
  quiz: {
    include: {
      classSection: { select: { id: true, displayName: true } },
      classSubject: {
        select: { id: true, subject: { select: { id: true, name: true, code: true } } },
      },
      questions: {
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: {
          ...studentQuestionSelect,
          explanation: true,
          options: {
            orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
            select: {
              id: true,
              text: true,
              imageAsset: { select: mediaAssetSelect },
              sortOrder: true,
              isCorrect: true,
            },
          },
        },
      },
    },
  },
  answers: {
    select: {
      questionId: true,
      selectedOptionId: true,
      isCorrect: true,
      score: true,
    },
  },
};

const toTeacherQuiz = (quiz) => ({
  id: quiz.id,
  title: quiz.title,
  description: quiz.description,
  instructions: quiz.instructions,
  availableFrom: quiz.availableFrom,
  deadline: quiz.deadline,
  answerKeyUnlockAt: quiz.answerKeyUnlockAt,
  status: quiz.status,
  totalMarks: quiz.totalMarks,
  createdAt: quiz.createdAt,
  updatedAt: quiz.updatedAt,
  archivedAt: quiz.archivedAt,
  classSection: quiz.classSection,
  classSubject: quiz.classSubject,
  questions: quiz.questions,
});

const round = (value) => Math.round(value * 100) / 100;

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const teacherQuizLifecycle = (quiz, now) => {
  if (quiz.status === 'ARCHIVED' || quiz.archivedAt) return 'ARCHIVED';
  if (quiz.status === 'DRAFT') return 'DRAFT';
  if (quiz.status === 'CLOSED' || quiz.deadline <= now) return 'COMPLETED';
  if (quiz.availableFrom && quiz.availableFrom > now) return 'SCHEDULED';
  return 'ACTIVE';
};

const teacherQuizStateWhere = (status, now) => {
  if (status === 'DRAFT') return { status: 'DRAFT', archivedAt: null };
  if (status === 'SCHEDULED') {
    return {
      status: 'PUBLISHED',
      archivedAt: null,
      availableFrom: { gt: now },
      deadline: { gt: now },
    };
  }
  if (status === 'ACTIVE') {
    return {
      status: 'PUBLISHED',
      archivedAt: null,
      deadline: { gt: now },
      OR: [{ availableFrom: null }, { availableFrom: { lte: now } }],
    };
  }
  if (status === 'COMPLETED') {
    return {
      archivedAt: null,
      OR: [{ status: 'CLOSED' }, { status: 'PUBLISHED', deadline: { lte: now } }],
    };
  }
  if (status === 'ARCHIVED') {
    return { OR: [{ status: 'ARCHIVED' }, { archivedAt: { not: null } }] };
  }
  return {};
};

const getTeacherProfile = async (tx, scope) => {
  const teacher = await tx.teacherProfile.findFirst({
    where: {
      schoolId: scope.schoolId,
      userId: scope.userId,
      user: { kind: 'TEACHER', status: 'ACTIVE' },
    },
    select: { id: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);
  return teacher;
};

const assertTeacherMapping = async (
  tx,
  { schoolId, userId, classSectionId, classSubjectId },
  now,
) => {
  const teacher = await tx.teacherProfile.findFirst({
    where: {
      schoolId,
      userId,
      user: { kind: 'TEACHER', status: 'ACTIVE' },
    },
    select: { id: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);

  const classSubject = await tx.classSubject.findFirst({
    where: {
      id: classSubjectId,
      classSectionId,
      classSection: { schoolId, isActive: true, academicYear: { isLocked: false } },
      subject: { schoolId, isActive: true },
    },
    select: {
      id: true,
      classSectionId: true,
      subject: { select: { id: true, name: true, code: true } },
    },
  });
  if (!classSubject) throw new CustomError('Assigned class subject not found', 404);

  const [subjectMapping, classAssignment] = await Promise.all([
    tx.subjectTeacherMapping.findFirst({
      where: {
        teacherId: teacher.id,
        classSubjectId,
        ...activeWindow(now),
      },
      select: { id: true },
    }),
    tx.teacherAssignment.findFirst({
      where: {
        teacherId: teacher.id,
        classSectionId,
        role: 'CLASS_TEACHER',
        ...activeWindow(now),
      },
      select: { id: true },
    }),
  ]);
  if (!subjectMapping && !classAssignment) {
    throw new CustomError('Quiz access requires a current class or subject mapping', 403);
  }
  return { teacher, classSubject };
};

const assertOwnedMediaAssets = async (tx, scope, questions) => {
  const assetIds = [
    ...new Set(
      questions
        .flatMap((question) => [
          question.imageAssetId,
          ...question.options.map((option) => option.imageAssetId),
        ])
        .filter(Boolean),
    ),
  ];
  if (!assetIds.length) return;
  const count = await tx.mediaLibraryItem.count({
    where: {
      schoolId: scope.schoolId,
      userId: scope.userId,
      assetId: { in: assetIds },
      asset: { schoolId: scope.schoolId, kind: 'IMAGE' },
    },
  });
  if (count !== assetIds.length) {
    throw new CustomError('Every quiz image must come from your Media Vault', 400);
  }
};

const getOwnedTeacherQuiz = async (tx, quizId, actor, now, include = teacherQuizInclude) => {
  const scope = actorScope(actor, 'TEACHER');
  const quiz = await tx.quiz.findFirst({
    where: { id: quizId, schoolId: scope.schoolId, teacherUserId: scope.userId },
    include,
  });
  if (!quiz) throw new CustomError('Quiz not found', 404);
  if (!quiz.classSubjectId) throw new CustomError('Quiz subject mapping is unavailable', 409);
  await assertTeacherMapping(
    tx,
    {
      ...scope,
      classSectionId: quiz.classSectionId,
      classSubjectId: quiz.classSubjectId,
    },
    now,
  );
  return { quiz, scope };
};

const getStudentScope = async (tx, actor) => {
  const scope = actorScope(actor, 'STUDENT');
  const student = await tx.studentProfile.findFirst({
    where: {
      schoolId: scope.schoolId,
      userId: scope.userId,
      user: { kind: 'STUDENT', status: 'ACTIVE' },
    },
    select: {
      id: true,
      enrollments: {
        where: { isCurrent: true, classSection: { schoolId: scope.schoolId, isActive: true } },
        select: { id: true, academicYearId: true, classSectionId: true },
      },
    },
  });
  if (!student) throw new CustomError('Student profile is unavailable', 403);
  if (student.enrollments.length !== 1) {
    throw new CustomError('One current school enrollment is required for quiz access', 403);
  }
  return { ...scope, studentId: student.id, enrollment: student.enrollments[0] };
};

const quizState = (quiz, attempt, now) => {
  if (attempt?.status === 'AUTO_SCORED' || attempt?.status === 'SUBMITTED') return 'ATTEMPTED';
  return quiz.status === 'PUBLISHED' &&
    (!quiz.availableFrom || quiz.availableFrom <= now) &&
    quiz.deadline > now
    ? 'PENDING'
    : 'MISSED';
};

const toStudentQuizSummary = (quiz, studentId, now) => {
  const attempt = quiz.attempts?.find((item) => item.studentId === studentId) ?? null;
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description,
    instructions: quiz.instructions,
    availableFrom: quiz.availableFrom,
    deadline: quiz.deadline,
    answerKeyUnlockAt: quiz.answerKeyUnlockAt,
    answerKeyUnlocked: now >= quiz.answerKeyUnlockAt,
    totalMarks: quiz.totalMarks,
    state: quizState(quiz, attempt, now),
    classSection: quiz.classSection,
    subject: quiz.classSubject?.subject ?? null,
    attempt: attempt
      ? {
          id: attempt.id,
          status: attempt.status,
          score: attempt.status === 'AUTO_SCORED' ? attempt.score : null,
          maxScore: attempt.status === 'AUTO_SCORED' ? attempt.maxScore : null,
          startedAt: attempt.startedAt,
          submittedAt: attempt.submittedAt,
        }
      : null,
  };
};

const toStudentAttemptQuiz = (quiz) => ({
  id: quiz.id,
  title: quiz.title,
  description: quiz.description,
  instructions: quiz.instructions,
  deadline: quiz.deadline,
  totalMarks: quiz.totalMarks,
  classSection: quiz.classSection,
  subject: quiz.classSubject?.subject ?? null,
  questions: quiz.questions,
});

const toStudentResult = (attempt, now, idempotentReplay = false) => {
  const answerKeyUnlocked = now >= attempt.quiz.answerKeyUnlockAt;
  const answers = new Map(attempt.answers.map((answer) => [answer.questionId, answer]));
  const questions = attempt.quiz.questions.map((question) => {
    const answer = answers.get(question.id);
    return {
      id: question.id,
      type: question.type,
      text: question.text,
      imageAsset: question.imageAsset,
      points: question.points,
      sortOrder: question.sortOrder,
      options: question.options.map(({ isCorrect: _isCorrect, ...option }) => option),
      selectedOptionId: answer?.selectedOptionId ?? null,
      ...(answerKeyUnlocked
        ? {
            isCorrect: answer?.isCorrect ?? false,
            awardedScore: answer?.score ?? 0,
            correctOptionId: question.options.find((option) => option.isCorrect)?.id ?? null,
            explanation: question.explanation,
          }
        : {}),
    };
  });
  return {
    idempotentReplay,
    attemptId: attempt.id,
    score: attempt.score,
    maxScore: attempt.maxScore,
    submittedAt: attempt.submittedAt,
    answerKey: {
      unlocked: answerKeyUnlocked,
      unlockAt: attempt.quiz.answerKeyUnlockAt,
    },
    overallFeedback: buildCollectiveQuizFeedback({
      score: attempt.score,
      maxScore: attempt.maxScore,
      questions,
      answerKeyUnlocked,
    }),
    quiz: {
      id: attempt.quiz.id,
      title: attempt.quiz.title,
      description: attempt.quiz.description,
      deadline: attempt.quiz.deadline,
      classSection: attempt.quiz.classSection,
      subject: attempt.quiz.classSubject?.subject ?? null,
      questions,
    },
  };
};

const fetchStudentResult = (tx, attemptId) =>
  tx.quizAttempt.findUnique({ where: { id: attemptId }, include: studentResultInclude });

const translateConflict = (error) => {
  if (error?.code === 'P2002') throw new CustomError('Quiz lifecycle conflict', 409);
  throw error;
};

const questionCreateData = (questions, subjectId) =>
  questions.map((question, questionIndex) => ({
    subjectId,
    type: question.type,
    text: question.text,
    imageAssetId: question.imageAssetId,
    explanation: question.explanation,
    points: question.points,
    sortOrder: questionIndex,
    options: {
      create: question.options.map((option, optionIndex) => ({
        text: option.text,
        imageAssetId: option.imageAssetId,
        isCorrect: option.isCorrect,
        sortOrder: optionIndex,
      })),
    },
  }));

const assertQuizTiming = ({ availableFrom, deadline, answerKeyUnlockAt }, now) => {
  if (deadline <= now) throw new CustomError('Quiz deadline must be in the future', 400);
  if (availableFrom && availableFrom >= deadline) {
    throw new CustomError('Quiz availability must begin before the submission deadline', 400);
  }
  if (answerKeyUnlockAt < deadline) {
    throw new CustomError('Answer key cannot unlock before the quiz deadline', 400);
  }
};

const claimQuizVersion = async (tx, quiz, expectedUpdatedAt, now) => {
  if (quiz.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
    throw new CustomError(
      'This quiz changed in another session. Refresh before saving your changes.',
      409,
    );
  }
  const claimed = await tx.quiz.updateMany({
    where: { id: quiz.id, updatedAt: quiz.updatedAt },
    data: { updatedAt: now },
  });
  if (claimed.count !== 1) {
    throw new CustomError(
      'This quiz changed in another session. Refresh before saving your changes.',
      409,
    );
  }
};

const quizAuditSnapshot = (quiz) => ({
  status: quiz.status,
  classSectionId: quiz.classSectionId,
  classSubjectId: quiz.classSubjectId,
  title: quiz.title,
  availableFrom: quiz.availableFrom,
  deadline: quiz.deadline,
  answerKeyUnlockAt: quiz.answerKeyUnlockAt,
  totalMarks: quiz.totalMarks,
  questionCount: quiz.questions?.length,
  updatedAt: quiz.updatedAt,
});

export class QuizService {
  static async generateTeacherQuestion(input, actor, now = new Date()) {
    const scope = actorScope(actor, 'TEACHER');
    const { classSubject } = await assertTeacherMapping(
      prisma,
      {
        ...scope,
        classSectionId: input.classSectionId,
        classSubjectId: input.classSubjectId,
      },
      now,
    );
    const generated = await GeminiAIService.generateSingleQuestion({
      subjectName: classSubject.subject.name,
      questionType: input.type === 'TRUE_FALSE' ? 'TRUE_FALSE' : 'SINGLE_CHOICE',
      context: input.prompt,
      difficulty: input.difficulty,
      points: input.points,
    });
    const draftResult = quizQuestionSchema.safeParse({
      type: input.type,
      text: generated.questionText,
      points: input.points,
      options: generated.questionOptions.map((option) => ({
        text: option.optionText,
        isCorrect: option.isCorrect,
      })),
    });
    if (!draftResult.success) {
      throw new CustomError('AI returned a question that could not be safely validated', 502);
    }
    const draft = draftResult.data;
    return {
      ...draft,
      imageAssetId: null,
      explanation: '',
      options: draft.options.map((option) => ({
        ...option,
        imageAssetId: null,
      })),
    };
  }

  static async createTeacherQuiz(input, actor, now = new Date()) {
    const scope = actorScope(actor, 'TEACHER');
    const availableFrom = input.availableFrom ? new Date(input.availableFrom) : null;
    const deadline = new Date(input.deadline);
    const answerKeyUnlockAt = new Date(input.answerKeyUnlockAt);
    assertQuizTiming({ availableFrom, deadline, answerKeyUnlockAt }, now);

    try {
      return await prisma.$transaction(async (tx) => {
        const { classSubject } = await assertTeacherMapping(
          tx,
          {
            ...scope,
            classSectionId: input.classSectionId,
            classSubjectId: input.classSubjectId,
          },
          now,
        );
        await assertOwnedMediaAssets(tx, scope, input.questions);
        const totalMarks = input.questions.reduce((total, question) => total + question.points, 0);
        const created = await tx.quiz.create({
          data: {
            schoolId: scope.schoolId,
            classSectionId: input.classSectionId,
            classSubjectId: classSubject.id,
            teacherUserId: scope.userId,
            title: input.title,
            description: input.description,
            instructions: input.instructions,
            availableFrom,
            deadline,
            answerKeyUnlockAt,
            totalMarks,
            questions: {
              create: questionCreateData(input.questions, classSubject.subject.id),
            },
          },
          include: teacherQuizInclude,
        });
        await audit(tx, {
          action: 'CREATE',
          schoolId: scope.schoolId,
          actorUserId: scope.userId,
          entityId: created.id,
          after: {
            id: created.id,
            classSectionId: created.classSectionId,
            classSubjectId: created.classSubjectId,
            status: created.status,
            availableFrom: created.availableFrom,
            deadline: created.deadline,
            totalMarks: created.totalMarks,
            questionCount: created.questions.length,
          },
        });
        return toTeacherQuiz(created);
      });
    } catch (error) {
      return translateConflict(error);
    }
  }

  static async updateTeacherQuiz(quizId, input, actor, now = new Date()) {
    return prisma.$transaction(async (tx) => {
      const { quiz, scope } = await getOwnedTeacherQuiz(tx, quizId, actor, now);
      const expectedUpdatedAt = new Date(input.expectedUpdatedAt);
      const attemptCount = await tx.quizAttempt.count({ where: { quizId: quiz.id } });
      const lifecycleState = teacherQuizLifecycle(quiz, now);
      const canEditFull =
        lifecycleState === 'DRAFT' || (lifecycleState === 'SCHEDULED' && attemptCount === 0);

      if (input.mode === 'FULL') {
        if (!canEditFull) {
          throw new CustomError(
            'Question content and audience can be changed only before the quiz opens',
            409,
          );
        }
        const availableFrom = input.quiz.availableFrom ? new Date(input.quiz.availableFrom) : null;
        const deadline = new Date(input.quiz.deadline);
        const answerKeyUnlockAt = new Date(input.quiz.answerKeyUnlockAt);
        assertQuizTiming({ availableFrom, deadline, answerKeyUnlockAt }, now);
        const { classSubject } = await assertTeacherMapping(
          tx,
          {
            ...scope,
            classSectionId: input.quiz.classSectionId,
            classSubjectId: input.quiz.classSubjectId,
          },
          now,
        );
        await assertOwnedMediaAssets(tx, scope, input.quiz.questions);
        await claimQuizVersion(tx, quiz, expectedUpdatedAt, now);

        const totalMarks = input.quiz.questions.reduce(
          (total, question) => total + question.points,
          0,
        );
        await tx.quizQuestion.deleteMany({ where: { quizId: quiz.id } });
        const updated = await tx.quiz.update({
          where: { id: quiz.id },
          data: {
            classSectionId: input.quiz.classSectionId,
            classSubjectId: classSubject.id,
            title: input.quiz.title,
            description: input.quiz.description ?? null,
            instructions: input.quiz.instructions ?? null,
            availableFrom,
            deadline,
            answerKeyUnlockAt,
            totalMarks,
            questions: {
              create: questionCreateData(input.quiz.questions, classSubject.subject.id),
            },
          },
          include: teacherQuizInclude,
        });
        await audit(tx, {
          action: 'UPDATE',
          schoolId: scope.schoolId,
          actorUserId: scope.userId,
          entityId: quiz.id,
          before: quizAuditSnapshot(quiz),
          after: { ...quizAuditSnapshot(updated), editMode: 'FULL' },
        });
        return {
          ...toTeacherQuiz(updated),
          lifecycleState: teacherQuizLifecycle(updated, now),
          editMode: 'FULL',
        };
      }

      if (lifecycleState !== 'ACTIVE') {
        throw new CustomError('This quiz is not open for configuration-only editing', 409);
      }
      const deadline = new Date(input.configuration.deadline);
      const answerKeyUnlockAt = new Date(input.configuration.answerKeyUnlockAt);
      assertQuizTiming({ availableFrom: quiz.availableFrom, deadline, answerKeyUnlockAt }, now);
      if (deadline < quiz.deadline) {
        throw new CustomError('An active quiz deadline can only be extended', 409);
      }
      if (answerKeyUnlockAt < quiz.answerKeyUnlockAt) {
        throw new CustomError('An active quiz answer reveal can only be postponed', 409);
      }
      await claimQuizVersion(tx, quiz, expectedUpdatedAt, now);
      const updated = await tx.quiz.update({
        where: { id: quiz.id },
        data: {
          title: input.configuration.title,
          description: input.configuration.description ?? null,
          instructions: input.configuration.instructions ?? null,
          deadline,
          answerKeyUnlockAt,
        },
        include: teacherQuizInclude,
      });
      await audit(tx, {
        action: 'UPDATE',
        schoolId: scope.schoolId,
        actorUserId: scope.userId,
        entityId: quiz.id,
        before: quizAuditSnapshot(quiz),
        after: { ...quizAuditSnapshot(updated), editMode: 'ACTIVE_CONFIGURATION' },
      });
      return {
        ...toTeacherQuiz(updated),
        lifecycleState: teacherQuizLifecycle(updated, now),
        editMode: 'ACTIVE_CONFIGURATION',
      };
    });
  }

  static async duplicateTeacherQuiz(quizId, input, actor, now = new Date()) {
    return prisma.$transaction(async (tx) => {
      const { quiz, scope } = await getOwnedTeacherQuiz(tx, quizId, actor, now);
      if (
        input.expectedUpdatedAt &&
        quiz.updatedAt.getTime() !== new Date(input.expectedUpdatedAt).getTime()
      ) {
        throw new CustomError(
          'This quiz changed in another session. Refresh before duplicating it.',
          409,
        );
      }
      const revealDelay = Math.max(0, quiz.answerKeyUnlockAt.getTime() - quiz.deadline.getTime());
      const deadline = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const questions = quiz.questions.map((question) => ({
        type: question.type,
        text: question.text,
        imageAssetId: question.imageAsset?.id,
        explanation: question.explanation ?? undefined,
        points: question.points,
        options: question.options.map((option) => ({
          text: option.text,
          imageAssetId: option.imageAsset?.id,
          isCorrect: option.isCorrect,
        })),
      }));
      const duplicated = await tx.quiz.create({
        data: {
          schoolId: scope.schoolId,
          classSectionId: quiz.classSectionId,
          classSubjectId: quiz.classSubjectId,
          teacherUserId: scope.userId,
          title: `Copy of ${quiz.title}`.slice(0, 180),
          description: quiz.description,
          instructions: quiz.instructions,
          availableFrom: null,
          deadline,
          answerKeyUnlockAt: new Date(deadline.getTime() + revealDelay),
          totalMarks: quiz.totalMarks,
          questions: {
            create: questionCreateData(questions, quiz.classSubject.subject.id),
          },
        },
        include: teacherQuizInclude,
      });
      await audit(tx, {
        action: 'CREATE',
        schoolId: scope.schoolId,
        actorUserId: scope.userId,
        entityId: duplicated.id,
        after: {
          ...quizAuditSnapshot(duplicated),
          duplicatedFromQuizId: quiz.id,
        },
      });
      return { ...toTeacherQuiz(duplicated), duplicatedFromQuizId: quiz.id };
    });
  }

  static async publishTeacherQuiz(quizId, actor, now = new Date()) {
    return prisma.$transaction(async (tx) => {
      const { quiz, scope } = await getOwnedTeacherQuiz(tx, quizId, actor, now);
      if (quiz.status === 'ARCHIVED' || quiz.archivedAt) {
        throw new CustomError('Archived quizzes cannot be published', 409);
      }
      if (quiz.status === 'PUBLISHED') return { ...toTeacherQuiz(quiz), idempotentReplay: true };
      if (quiz.status !== 'DRAFT')
        throw new CustomError('Only draft quizzes can be published', 409);
      if (quiz.deadline <= now) throw new CustomError('Quiz deadline must be in the future', 409);
      if (quiz.availableFrom && quiz.availableFrom >= quiz.deadline) {
        throw new CustomError('Quiz availability must begin before the submission deadline', 409);
      }
      if (quiz.answerKeyUnlockAt < quiz.deadline) {
        throw new CustomError('Answer key cannot unlock before the quiz deadline', 409);
      }
      if (!quiz.questions.length || quiz.questions.some((question) => !question.options.length)) {
        throw new CustomError('Quiz requires auto-scoreable questions before publishing', 409);
      }
      const published = await tx.quiz.update({
        where: { id: quiz.id },
        data: { status: 'PUBLISHED' },
        include: teacherQuizInclude,
      });
      await audit(tx, {
        action: 'UPDATE',
        schoolId: scope.schoolId,
        actorUserId: scope.userId,
        entityId: quiz.id,
        after: {
          status: 'PUBLISHED',
          availableFrom: published.availableFrom,
          deadline: published.deadline,
        },
      });
      const recipientCount = await tx.studentProfile.count({
        where: {
          schoolId: scope.schoolId,
          user: { schoolId: scope.schoolId, kind: 'STUDENT', status: 'ACTIVE' },
          enrollments: {
            some: { classSectionId: published.classSection.id, isCurrent: true },
          },
        },
      });
      if (recipientCount > 0) {
        const scheduled = published.availableFrom && published.availableFrom > now;
        await tx.notification.create({
          data: {
            schoolId: scope.schoolId,
            category: 'ACADEMIC',
            title: scheduled
              ? `Quiz scheduled: ${published.title}`.slice(0, 180)
              : `Quiz available: ${published.title}`.slice(0, 180),
            body: scheduled
              ? `The quiz opens at ${published.availableFrom.toISOString()} and closes at ${published.deadline.toISOString()}.`
              : `The quiz is available now and closes at ${published.deadline.toISOString()}.`,
            sourceType: STUDENT_NOTIFICATION_EVENTS.QUIZ_PUBLISHED,
            sourceId: published.id,
            audienceSize: recipientCount,
            ...buildNotificationAudience({ classSectionIds: [published.classSection.id] }),
          },
        });
      }
      return { ...toTeacherQuiz(published), idempotentReplay: false };
    });
  }

  static async archiveTeacherQuiz(quizId, actor, now = new Date()) {
    return prisma.$transaction(async (tx) => {
      const { quiz, scope } = await getOwnedTeacherQuiz(tx, quizId, actor, now);
      if (quiz.status === 'ARCHIVED' || quiz.archivedAt) {
        return {
          id: quiz.id,
          status: 'ARCHIVED',
          archivedAt: quiz.archivedAt,
          idempotentReplay: true,
        };
      }
      const archived = await tx.quiz.update({
        where: { id: quiz.id },
        data: { status: 'ARCHIVED', archivedAt: now },
        select: { id: true, status: true, archivedAt: true },
      });
      await audit(tx, {
        action: 'UPDATE',
        schoolId: scope.schoolId,
        actorUserId: scope.userId,
        entityId: quiz.id,
        after: { status: archived.status, archivedAt: archived.archivedAt },
      });
      return { ...archived, idempotentReplay: false };
    });
  }

  static async listTeacherQuizzes(
    { page, limit, status, classSectionId },
    actor,
    now = new Date(),
  ) {
    const scope = actorScope(actor, 'TEACHER');
    const teacher = await getTeacherProfile(prisma, scope);
    const authority = {
      OR: [
        {
          classSection: {
            teacherAssignments: {
              some: { teacherId: teacher.id, ...activeWindow(now) },
            },
          },
        },
        {
          classSubject: {
            teacherMappings: {
              some: { teacherId: teacher.id, ...activeWindow(now) },
            },
          },
        },
      ],
    };
    const where = {
      schoolId: scope.schoolId,
      teacherUserId: scope.userId,
      ...(classSectionId ? { classSectionId } : {}),
      AND: [authority, teacherQuizStateWhere(status, now)],
    };
    const skip = (page - 1) * limit;
    const [quizzes, total] = await prisma.$transaction([
      prisma.quiz.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          title: true,
          description: true,
          availableFrom: true,
          deadline: true,
          answerKeyUnlockAt: true,
          status: true,
          totalMarks: true,
          createdAt: true,
          updatedAt: true,
          archivedAt: true,
          classSection: {
            select: {
              id: true,
              displayName: true,
              _count: { select: { enrollments: { where: { isCurrent: true } } } },
            },
          },
          classSubject: {
            select: { id: true, subject: { select: { id: true, name: true, code: true } } },
          },
          _count: {
            select: {
              questions: true,
              attempts: { where: { status: 'AUTO_SCORED' } },
            },
          },
        },
      }),
      prisma.quiz.count({ where }),
    ]);
    return {
      items: quizzes.map(({ _count, classSection, ...quiz }) => {
        const totalStudents = classSection._count.enrollments;
        const attemptedCount = _count.attempts;
        return {
          ...quiz,
          lifecycleState: teacherQuizLifecycle(quiz, now),
          answerKeyUnlocked: now >= quiz.answerKeyUnlockAt,
          classSection: { id: classSection.id, displayName: classSection.displayName },
          subject: quiz.classSubject?.subject ?? null,
          questionCount: _count.questions,
          totalStudents,
          attemptedCount,
          nonAttemptedCount: Math.max(0, totalStudents - attemptedCount),
          attemptRate: totalStudents ? round((attemptedCount / totalStudents) * 100) : 0,
        };
      }),
      pagination: pagination({ page, limit, total, count: quizzes.length }),
    };
  }

  static async listStudentQuizzes({ status }, actor, now = new Date()) {
    const scope = await getStudentScope(prisma, actor);
    const quizzes = await prisma.quiz.findMany({
      where: {
        schoolId: scope.schoolId,
        classSectionId: scope.enrollment.classSectionId,
        status: { in: ['PUBLISHED', 'CLOSED'] },
        archivedAt: null,
        OR: [{ availableFrom: null }, { availableFrom: { lte: now } }],
      },
      orderBy: [{ deadline: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        title: true,
        description: true,
        instructions: true,
        availableFrom: true,
        deadline: true,
        answerKeyUnlockAt: true,
        status: true,
        totalMarks: true,
        classSection: { select: { id: true, displayName: true } },
        classSubject: {
          select: { subject: { select: { id: true, name: true, code: true } } },
        },
        attempts: {
          where: { studentId: scope.studentId },
          select: {
            id: true,
            studentId: true,
            status: true,
            score: true,
            maxScore: true,
            startedAt: true,
            submittedAt: true,
          },
        },
      },
    });
    const items = quizzes.map((quiz) => toStudentQuizSummary(quiz, scope.studentId, now));
    const filtered = status === 'ALL' ? items : items.filter((quiz) => quiz.state === status);
    return {
      items: filtered,
      counts: {
        pending: items.filter((quiz) => quiz.state === 'PENDING').length,
        attempted: items.filter((quiz) => quiz.state === 'ATTEMPTED').length,
        missed: items.filter((quiz) => quiz.state === 'MISSED').length,
      },
    };
  }

  static async startStudentAttempt(quizId, actor, now = new Date()) {
    return prisma.$transaction(async (tx) => {
      const scope = await getStudentScope(tx, actor);
      const quiz = await tx.quiz.findFirst({
        where: {
          id: quizId,
          schoolId: scope.schoolId,
          classSectionId: scope.enrollment.classSectionId,
          status: 'PUBLISHED',
          archivedAt: null,
          OR: [{ availableFrom: null }, { availableFrom: { lte: now } }],
        },
        include: {
          classSection: { select: { id: true, displayName: true } },
          classSubject: {
            select: { subject: { select: { id: true, name: true, code: true } } },
          },
          questions: {
            orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
            select: studentQuestionSelect,
          },
        },
      });
      if (!quiz) throw new CustomError('Quiz not found', 404);
      const existing = await tx.quizAttempt.findUnique({
        where: { quizId_studentId: { quizId: quiz.id, studentId: scope.studentId } },
        include: studentResultInclude,
      });
      if (existing?.status === 'AUTO_SCORED') {
        return { state: 'ATTEMPTED', result: toStudentResult(existing, now, true) };
      }
      if (quiz.deadline <= now) throw new CustomError('Quiz deadline has passed', 409);
      const attempt = await tx.quizAttempt.upsert({
        where: { quizId_studentId: { quizId: quiz.id, studentId: scope.studentId } },
        create: {
          quizId: quiz.id,
          studentId: scope.studentId,
          status: 'IN_PROGRESS',
          maxScore: quiz.totalMarks,
        },
        update: {},
        select: {
          id: true,
          status: true,
          startedAt: true,
          answers: {
            orderBy: { updatedAt: 'asc' },
            select: { questionId: true, selectedOptionId: true, updatedAt: true },
          },
        },
      });
      if (attempt.status !== 'IN_PROGRESS') {
        throw new CustomError('Quiz attempt cannot be resumed in its current state', 409);
      }
      return {
        state: 'IN_PROGRESS',
        attempt: { id: attempt.id, status: attempt.status, startedAt: attempt.startedAt },
        savedAnswers: attempt.answers.map((answer) => ({
          questionId: answer.questionId,
          selectedOptionId: answer.selectedOptionId,
          savedAt: answer.updatedAt,
        })),
        quiz: toStudentAttemptQuiz(quiz),
      };
    });
  }

  static async saveStudentAnswer(quizId, questionId, input, actor, now = new Date()) {
    return prisma.$transaction(async (tx) => {
      const scope = await getStudentScope(tx, actor);
      const attemptStub = await tx.quizAttempt.findFirst({
        where: {
          quizId,
          studentId: scope.studentId,
          quiz: {
            schoolId: scope.schoolId,
            classSectionId: scope.enrollment.classSectionId,
            archivedAt: null,
          },
        },
        select: { id: true },
      });
      if (!attemptStub) throw new CustomError('Start the quiz before saving an answer', 409);
      await tx.$queryRaw`SELECT "id" FROM "quiz_attempts" WHERE "id" = ${attemptStub.id}::uuid FOR UPDATE`;
      const attempt = await tx.quizAttempt.findUnique({
        where: { id: attemptStub.id },
        select: {
          id: true,
          status: true,
          quiz: {
            select: {
              status: true,
              availableFrom: true,
              deadline: true,
              questions: {
                where: { id: questionId },
                select: {
                  id: true,
                  options: { where: { id: input.selectedOptionId }, select: { id: true } },
                },
              },
            },
          },
          answers: {
            where: { questionId },
            select: { id: true, selectedOptionId: true, updatedAt: true },
          },
        },
      });
      if (!attempt) throw new CustomError('Quiz attempt not found', 404);
      if (attempt.status !== 'IN_PROGRESS') {
        throw new CustomError('Submitted quiz answers cannot be changed', 409);
      }
      if (
        attempt.quiz.status !== 'PUBLISHED' ||
        (attempt.quiz.availableFrom && attempt.quiz.availableFrom > now) ||
        attempt.quiz.deadline <= now
      ) {
        throw new CustomError('Quiz is not currently available', 409);
      }
      const question = attempt.quiz.questions[0];
      if (!question) throw new CustomError('Quiz question not found', 404);
      if (!question.options.length) {
        throw new CustomError('The selected option does not belong to this question', 400);
      }
      const existing = attempt.answers[0] ?? null;
      if (existing?.selectedOptionId === input.selectedOptionId) {
        return {
          questionId,
          selectedOptionId: existing.selectedOptionId,
          savedAt: existing.updatedAt,
          idempotentReplay: true,
        };
      }
      const saved = await tx.quizAnswer.upsert({
        where: { attemptId_questionId: { attemptId: attempt.id, questionId } },
        create: {
          attemptId: attempt.id,
          questionId,
          selectedOptionId: input.selectedOptionId,
          isCorrect: null,
          score: null,
        },
        update: {
          selectedOptionId: input.selectedOptionId,
          isCorrect: null,
          score: null,
        },
        select: { selectedOptionId: true, updatedAt: true },
      });
      return {
        questionId,
        selectedOptionId: saved.selectedOptionId,
        savedAt: saved.updatedAt,
        idempotentReplay: false,
      };
    });
  }

  static async submitStudentAttempt(quizId, input, actor, now = new Date()) {
    return prisma.$transaction(async (tx) => {
      const scope = await getStudentScope(tx, actor);
      const attemptStub = await tx.quizAttempt.findFirst({
        where: {
          quizId,
          studentId: scope.studentId,
          quiz: {
            schoolId: scope.schoolId,
            classSectionId: scope.enrollment.classSectionId,
            archivedAt: null,
          },
        },
        select: { id: true },
      });
      if (!attemptStub) throw new CustomError('Start the quiz before submitting', 409);
      await tx.$queryRaw`SELECT "id" FROM "quiz_attempts" WHERE "id" = ${attemptStub.id}::uuid FOR UPDATE`;
      const attempt = await fetchStudentResult(tx, attemptStub.id);
      if (!attempt) throw new CustomError('Quiz attempt not found', 404);
      if (attempt.status === 'AUTO_SCORED') return toStudentResult(attempt, now, true);
      if (attempt.status !== 'IN_PROGRESS') {
        throw new CustomError('Quiz attempt cannot be submitted in its current state', 409);
      }
      if (
        attempt.quiz.status !== 'PUBLISHED' ||
        (attempt.quiz.availableFrom && attempt.quiz.availableFrom > now) ||
        attempt.quiz.deadline <= now
      ) {
        throw new CustomError('Quiz is not currently available', 409);
      }

      const questions = attempt.quiz.questions;
      if (input.answers.length !== questions.length) {
        throw new CustomError('Every quiz question must be answered exactly once', 400);
      }
      const submitted = new Map(input.answers.map((answer) => [answer.questionId, answer]));
      const answerRows = questions.map((question) => {
        const answer = submitted.get(question.id);
        if (!answer)
          throw new CustomError('Every quiz question must be answered exactly once', 400);
        const selected = question.options.find((option) => option.id === answer.selectedOptionId);
        if (!selected)
          throw new CustomError('A selected option does not belong to its question', 400);
        return {
          attemptId: attempt.id,
          questionId: question.id,
          selectedOptionId: selected.id,
          isCorrect: selected.isCorrect,
          score: selected.isCorrect ? question.points : 0,
        };
      });
      const score = answerRows.reduce((total, answer) => total + answer.score, 0);
      const maxScore = questions.reduce((total, question) => total + question.points, 0);

      for (const answer of answerRows) {
        await tx.quizAnswer.upsert({
          where: {
            attemptId_questionId: {
              attemptId: answer.attemptId,
              questionId: answer.questionId,
            },
          },
          create: answer,
          update: {
            selectedOptionId: answer.selectedOptionId,
            isCorrect: answer.isCorrect,
            score: answer.score,
          },
        });
      }
      await tx.quizAttempt.update({
        where: { id: attempt.id },
        data: {
          status: 'AUTO_SCORED',
          score,
          maxScore,
          submittedAt: now,
        },
      });
      const cycle = await tx.growthCycle.findFirst({
        where: {
          schoolId: scope.schoolId,
          academicYearId: scope.enrollment.academicYearId,
          startsOn: { lte: now },
          endsOn: { gte: now },
          status: 'OPEN',
        },
        select: { id: true },
      });
      await tx.activityEvent.createMany({
        data: [
          {
            schoolId: scope.schoolId,
            studentId: scope.studentId,
            cycleId: cycle?.id ?? null,
            type: 'QUIZ_ATTEMPTED',
            sourceType: QUIZ_SOURCE_TYPE,
            sourceId: attempt.id,
            participationUnits: 1,
            reason: 'Quiz submitted',
            metadata: { quizId: attempt.quizId },
          },
          {
            schoolId: scope.schoolId,
            studentId: scope.studentId,
            cycleId: cycle?.id ?? null,
            type: 'QUIZ_SCORE',
            sourceType: QUIZ_SOURCE_TYPE,
            sourceId: attempt.id,
            outcomeUnits: score,
            reason: 'Quiz auto-scored',
            metadata: { quizId: attempt.quizId, score, maxScore },
          },
        ],
        skipDuplicates: true,
      });
      if (maxScore > 0 && (score / maxScore) * 100 > 80) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`quiz-milestone:${scope.studentId}`}, 0))`;
        const existingMilestone = await tx.badgeAward.findFirst({
          where: { studentId: scope.studentId, type: 'FIRST_QUIZ_ABOVE_80' },
          select: { id: true },
        });
        if (!existingMilestone) {
          const badge = await tx.badgeAward.create({
            data: {
              studentId: scope.studentId,
              type: 'FIRST_QUIZ_ABOVE_80',
              label: 'First quiz above 80%',
              visibility: 'SCHOOL',
              permanent: true,
              metadata: { thresholdPercent: 80 },
            },
            select: { id: true },
          });
          await tx.activityEvent.create({
            data: {
              schoolId: scope.schoolId,
              studentId: scope.studentId,
              cycleId: cycle?.id ?? null,
              type: 'BADGE_EARNED',
              sourceType: 'QUIZ_MILESTONE',
              sourceId: badge.id,
              reason: 'First quiz score above 80%',
              metadata: { thresholdPercent: 80 },
            },
          });
          await tx.notification.create({
            data: {
              schoolId: scope.schoolId,
              category: 'ACADEMIC',
              title: 'Quiz milestone earned',
              body: 'A first quiz score above 80% earned a permanent profile badge.',
              sourceType: 'QUIZ_MILESTONE',
              sourceId: badge.id,
              recipients: {
                create: [{ studentId: scope.studentId }, { userId: attempt.quiz.teacherUserId }],
              },
            },
          });
          await tx.auditLog.create({
            data: {
              action: 'CREATE',
              schoolId: scope.schoolId,
              actorUserId: scope.userId,
              entityType: 'BadgeAward',
              entityId: badge.id,
              after: { type: 'FIRST_QUIZ_ABOVE_80', thresholdPercent: 80 },
              metadata: { source: 'quiz-milestone' },
            },
          });
        }
      }
      return toStudentResult(await fetchStudentResult(tx, attempt.id), now, false);
    });
  }

  static async getStudentResult(quizId, actor, now = new Date()) {
    const scope = await getStudentScope(prisma, actor);
    const attempt = await prisma.quizAttempt.findFirst({
      where: {
        quizId,
        studentId: scope.studentId,
        status: 'AUTO_SCORED',
        quiz: {
          schoolId: scope.schoolId,
          classSectionId: scope.enrollment.classSectionId,
          status: { in: ['PUBLISHED', 'CLOSED'] },
          archivedAt: null,
        },
      },
      include: studentResultInclude,
    });
    if (!attempt) throw new CustomError('Quiz result not found', 404);
    return toStudentResult(attempt, now, false);
  }

  static async getTeacherAnalytics(quizId, actor, now = new Date()) {
    const { quiz } = await getOwnedTeacherQuiz(prisma, quizId, actor, now, {
      classSubject: {
        select: { id: true, subject: { select: { id: true, name: true, code: true } } },
      },
      classSection: {
        select: {
          id: true,
          displayName: true,
          enrollments: {
            where: { isCurrent: true },
            orderBy: [{ rollNo: 'asc' }, { createdAt: 'asc' }],
            select: {
              studentId: true,
              rollNo: true,
              student: {
                select: { userId: true, user: { select: { fullName: true, avatarUrl: true } } },
              },
            },
          },
        },
      },
      questions: {
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          text: true,
          type: true,
          explanation: true,
          imageAsset: { select: mediaAssetSelect },
          points: true,
          sortOrder: true,
          options: {
            orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
            select: {
              id: true,
              text: true,
              imageAsset: { select: mediaAssetSelect },
              isCorrect: true,
              sortOrder: true,
            },
          },
        },
      },
      attempts: {
        select: {
          id: true,
          studentId: true,
          status: true,
          score: true,
          maxScore: true,
          startedAt: true,
          submittedAt: true,
          answers: {
            select: {
              questionId: true,
              selectedOptionId: true,
              isCorrect: true,
              score: true,
            },
          },
        },
      },
    });
    const students = quiz.classSection.enrollments;
    const studentIds = new Set(students.map((enrollment) => enrollment.studentId));
    const classAttempts = quiz.attempts.filter((attempt) => studentIds.has(attempt.studentId));
    const submittedAttempts = classAttempts.filter((attempt) => attempt.status === 'AUTO_SCORED');
    const lifecycleState = teacherQuizLifecycle(quiz, now);
    const editMode =
      lifecycleState === 'DRAFT' || (lifecycleState === 'SCHEDULED' && !classAttempts.length)
        ? 'FULL'
        : lifecycleState === 'ACTIVE'
          ? 'ACTIVE_CONFIGURATION'
          : 'READ_ONLY';
    const submittedIds = new Set(submittedAttempts.map((attempt) => attempt.studentId));
    const percentages = submittedAttempts.map((attempt) =>
      attempt.maxScore > 0 ? (attempt.score / attempt.maxScore) * 100 : 0,
    );
    const totalStudents = students.length;
    const distribution = [
      { label: '0-39', minimum: 0, maximum: 39.999, count: 0 },
      { label: '40-59', minimum: 40, maximum: 59.999, count: 0 },
      { label: '60-79', minimum: 60, maximum: 79.999, count: 0 },
      { label: '80-100', minimum: 80, maximum: 100, count: 0 },
    ];
    for (const percentage of percentages) {
      const bucket = distribution.find(
        ({ minimum, maximum }) => percentage >= minimum && percentage <= maximum,
      );
      if (bucket) bucket.count += 1;
    }
    const attemptsByStudent = new Map(classAttempts.map((attempt) => [attempt.studentId, attempt]));
    const scoreTable = students.flatMap((enrollment) => {
      const attempt = attemptsByStudent.get(enrollment.studentId);
      if (attempt?.status !== 'AUTO_SCORED') return [];
      return [
        {
          studentId: enrollment.studentId,
          studentUserId: enrollment.student.userId,
          fullName: enrollment.student.user.fullName,
          avatarUrl: enrollment.student.user.avatarUrl,
          rollNo: enrollment.rollNo,
          score: attempt.score,
          maxScore: attempt.maxScore,
          percentage: attempt.maxScore > 0 ? round((attempt.score / attempt.maxScore) * 100) : 0,
          submittedAt: attempt.submittedAt,
        },
      ];
    });
    const participantTable = students.map((enrollment) => {
      const attempt = attemptsByStudent.get(enrollment.studentId);
      const status =
        attempt?.status === 'AUTO_SCORED'
          ? 'SUBMITTED'
          : attempt?.status === 'IN_PROGRESS'
            ? 'IN_PROGRESS'
            : 'NOT_STARTED';
      return {
        studentId: enrollment.studentId,
        studentUserId: enrollment.student.userId,
        fullName: enrollment.student.user.fullName,
        avatarUrl: enrollment.student.user.avatarUrl,
        rollNo: enrollment.rollNo,
        status,
        startedAt: attempt?.startedAt ?? null,
        submittedAt: attempt?.submittedAt ?? null,
        score: status === 'SUBMITTED' ? attempt.score : null,
        maxScore: status === 'SUBMITTED' ? attempt.maxScore : null,
        percentage:
          status === 'SUBMITTED' && attempt.maxScore > 0
            ? round((attempt.score / attempt.maxScore) * 100)
            : null,
      };
    });
    const questionAnalytics = quiz.questions.map((question) => {
      const answers = submittedAttempts.flatMap((attempt) =>
        attempt.answers.filter((answer) => answer.questionId === question.id),
      );
      const incorrectCount = answers.filter((answer) => answer.isCorrect === false).length;
      return {
        questionId: question.id,
        text: question.text,
        type: question.type,
        explanation: question.explanation,
        imageAsset: question.imageAsset,
        points: question.points,
        sortOrder: question.sortOrder,
        answerCount: answers.length,
        incorrectCount,
        errorRate: answers.length ? round((incorrectCount / answers.length) * 100) : 0,
        correctOptionId: question.options.find((option) => option.isCorrect)?.id ?? null,
        options: question.options.map((option) => {
          const selectionCount = answers.filter(
            (answer) => answer.selectedOptionId === option.id,
          ).length;
          return {
            id: option.id,
            text: option.text,
            imageAsset: option.imageAsset,
            isCorrect: option.isCorrect,
            sortOrder: option.sortOrder,
            selectionCount,
            selectionRate: answers.length ? round((selectionCount / answers.length) * 100) : 0,
          };
        }),
      };
    });
    return {
      quiz: {
        id: quiz.id,
        title: quiz.title,
        description: quiz.description,
        instructions: quiz.instructions,
        status: quiz.status,
        lifecycleState,
        totalMarks: quiz.totalMarks,
        questionCount: quiz.questions.length,
        availableFrom: quiz.availableFrom,
        deadline: quiz.deadline,
        answerKeyUnlockAt: quiz.answerKeyUnlockAt,
        answerKeyUnlocked: now >= quiz.answerKeyUnlockAt,
        createdAt: quiz.createdAt,
        updatedAt: quiz.updatedAt,
        archivedAt: quiz.archivedAt,
        classSection: {
          id: quiz.classSection.id,
          displayName: quiz.classSection.displayName,
        },
        classSubjectId: quiz.classSubject?.id ?? null,
        subject: quiz.classSubject?.subject ?? null,
        editPolicy: {
          mode: editMode,
          canEdit: editMode !== 'READ_ONLY',
          canEditAssessment: editMode === 'FULL',
          canDuplicate: true,
          startedAttemptCount: classAttempts.length,
        },
      },
      totalStudents,
      attemptedCount: submittedAttempts.length,
      inProgressCount: classAttempts.filter((attempt) => attempt.status === 'IN_PROGRESS').length,
      notStartedCount: Math.max(0, totalStudents - classAttempts.length),
      nonAttemptedCount: Math.max(0, totalStudents - submittedAttempts.length),
      attemptRate: totalStudents ? round((submittedAttempts.length / totalStudents) * 100) : 0,
      averageScorePercentage: percentages.length
        ? round(percentages.reduce((sum, value) => sum + value, 0) / percentages.length)
        : 0,
      scoreDistribution: distribution.map(
        ({ minimum: _minimum, maximum: _maximum, ...row }) => row,
      ),
      scoreTable,
      participantTable,
      questionAnalytics,
      nonAttempters: students
        .filter((enrollment) => !submittedIds.has(enrollment.studentId))
        .map((enrollment) => ({
          studentId: enrollment.studentId,
          studentUserId: enrollment.student.userId,
          fullName: enrollment.student.user.fullName,
          avatarUrl: enrollment.student.user.avatarUrl,
          rollNo: enrollment.rollNo,
        })),
    };
  }

  static async remindNonAttempters(quizId, actor, now = new Date()) {
    const { quiz, scope } = await getOwnedTeacherQuiz(prisma, quizId, actor, now, {
      classSection: {
        select: {
          id: true,
          enrollments: {
            where: { isCurrent: true },
            select: { studentId: true },
          },
        },
      },
      attempts: {
        where: { status: 'AUTO_SCORED' },
        select: { studentId: true },
      },
      classSubject: { select: { id: true } },
    });
    if (
      quiz.status !== 'PUBLISHED' ||
      quiz.archivedAt ||
      (quiz.availableFrom && quiz.availableFrom > now)
    ) {
      throw new CustomError('Only active published quizzes can send reminders', 409);
    }
    if (quiz.deadline <= now) throw new CustomError('Quiz deadline has passed', 409);

    const existing = await prisma.notification.findFirst({
      where: {
        schoolId: scope.schoolId,
        sourceType: REMINDER_SOURCE_TYPE,
        sourceId: quiz.id,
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

    const attemptedIds = new Set(quiz.attempts.map((attempt) => attempt.studentId));
    const recipients = quiz.classSection.enrollments.filter(
      (enrollment) => !attemptedIds.has(enrollment.studentId),
    );
    if (!recipients.length) {
      return { notificationId: null, recipientCount: 0, idempotentReplay: false };
    }

    try {
      const notification = await prisma.$transaction(async (tx) => {
        const created = await tx.notification.create({
          data: {
            schoolId: scope.schoolId,
            category: 'ACADEMIC',
            title: `Quiz reminder: ${quiz.title}`.slice(0, 180),
            body: `Your quiz “${quiz.title}” closes at ${quiz.deadline.toISOString()}. Submit before the deadline.`,
            urgent: quiz.deadline.getTime() - now.getTime() <= TWO_HOURS_MS,
            sourceType: REMINDER_SOURCE_TYPE,
            sourceId: quiz.id,
            recipients: {
              create: recipients.map(({ studentId }) => ({ studentId })),
            },
          },
          select: { id: true, _count: { select: { recipients: true } } },
        });
        await audit(tx, {
          action: 'CREATE',
          schoolId: scope.schoolId,
          actorUserId: scope.userId,
          entityId: quiz.id,
          after: {
            reminderNotificationId: created.id,
            recipientCount: created._count.recipients,
          },
        });
        return created;
      });
      return {
        notificationId: notification.id,
        recipientCount: notification._count.recipients,
        idempotentReplay: false,
      };
    } catch (error) {
      if (error?.code !== 'P2002') throw error;
      const replay = await prisma.notification.findFirst({
        where: {
          schoolId: scope.schoolId,
          sourceType: REMINDER_SOURCE_TYPE,
          sourceId: quiz.id,
        },
        select: { id: true, _count: { select: { recipients: true } } },
      });
      if (!replay) throw error;
      return {
        notificationId: replay.id,
        recipientCount: replay._count.recipients,
        idempotentReplay: true,
      };
    }
  }
}
