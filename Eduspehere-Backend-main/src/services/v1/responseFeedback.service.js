import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { responseFeedbackTags } from '@/schema/edusphere/responseFeedback.schema.js';

const identityFor = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
});

const studentIdentity = async (client, actor) => {
  const identity = identityFor(actor);
  if (!identity.userId || !identity.schoolId || identity.kind !== 'STUDENT') {
    throw new CustomError('Student feedback access is required', 403);
  }
  const student = await client.studentProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { status: 'ACTIVE', kind: 'STUDENT' },
    },
    select: {
      id: true,
      enrollments: {
        where: { isCurrent: true, classSection: { isActive: true } },
        orderBy: { updatedAt: 'desc' },
        take: 1,
        select: { classSectionId: true },
      },
    },
  });
  if (!student) throw new CustomError('Student profile is unavailable', 403);
  return {
    ...identity,
    studentId: student.id,
    currentClassSectionId: student.enrollments[0]?.classSectionId ?? null,
  };
};

const resolveTarget = async (client, identity, input) => {
  if (input.targetType === 'SPARK_RESPONSE') {
    const response = await client.sparkResponse.findFirst({
      where: {
        id: input.targetId,
        studentId: identity.studentId,
        prompt: { schoolId: identity.schoolId },
      },
      select: { id: true, promptId: true, classSectionId: true },
    });
    if (!response) throw new CustomError('Submitted Spark response not found', 404);
    return {
      targetId: response.id,
      parentId: response.promptId,
      classSectionId: response.classSectionId ?? identity.currentClassSectionId,
    };
  }
  if (input.targetType === 'LEARNING_ACTIVITY') {
    const submission = await client.homeworkSubmission.findFirst({
      where: {
        id: input.targetId,
        studentId: identity.studentId,
        submittedAt: { not: null },
        resource: { schoolId: identity.schoolId },
      },
      select: {
        id: true,
        resourceId: true,
        resource: { select: { classSectionId: true } },
      },
    });
    if (!submission) throw new CustomError('Submitted learning activity not found', 404);
    return {
      targetId: submission.id,
      parentId: submission.resourceId,
      classSectionId:
        submission.resource.classSectionId ?? identity.currentClassSectionId,
    };
  }
  const question = await client.quizQuestion.findFirst({
    where: {
      id: input.targetId,
      quiz: {
        schoolId: identity.schoolId,
        attempts: {
          some: {
            studentId: identity.studentId,
            status: { in: ['SUBMITTED', 'AUTO_SCORED'] },
            answers: { some: { questionId: input.targetId } },
          },
        },
      },
    },
    select: {
      id: true,
      quizId: true,
      quiz: { select: { classSectionId: true } },
    },
  });
  if (!question) throw new CustomError('Submitted quiz question not found', 404);
  return {
    targetId: question.id,
    parentId: question.quizId,
    classSectionId: question.quiz.classSectionId,
  };
};

const teacherClassIds = async (client, identity) => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const activeWindow = {
    AND: [
      { OR: [{ startsOn: null }, { startsOn: { lte: today } }] },
      { OR: [{ endsOn: null }, { endsOn: { gte: today } }] },
    ],
  };
  const teacher = await client.teacherProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { status: 'ACTIVE', kind: 'TEACHER' },
    },
    select: { id: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);
  const [assignments, mappings] = await Promise.all([
    client.teacherAssignment.findMany({
      where: {
        teacherId: teacher.id,
        classSection: { schoolId: identity.schoolId, isActive: true },
        ...activeWindow,
      },
      select: { classSectionId: true },
    }),
    client.subjectTeacherMapping.findMany({
      where: {
        teacherId: teacher.id,
        classSubject: {
          classSection: { schoolId: identity.schoolId, isActive: true },
        },
        ...activeWindow,
      },
      select: { classSubject: { select: { classSectionId: true } } },
    }),
  ]);
  return new Set([
    ...assignments.map(({ classSectionId }) => classSectionId),
    ...mappings.map(({ classSubject }) => classSubject.classSectionId),
  ]);
};

export class ResponseFeedbackService {
  static async getOwn(query, actor) {
    const identity = await studentIdentity(prisma, actor);
    await resolveTarget(prisma, identity, query);
    const feedback = await prisma.responseExperienceFeedback.findUnique({
      where: {
        studentId_targetType_targetId: {
          studentId: identity.studentId,
          targetType: query.targetType,
          targetId: query.targetId,
        },
      },
      select: {
        id: true,
        targetType: true,
        targetId: true,
        parentId: true,
        tags: true,
        updatedAt: true,
      },
    });
    return { feedback };
  }

  static async save(input, actor) {
    return prisma.$transaction(async (tx) => {
      const identity = await studentIdentity(tx, actor);
      const target = await resolveTarget(tx, identity, input);
      const feedback = await tx.responseExperienceFeedback.upsert({
        where: {
          studentId_targetType_targetId: {
            studentId: identity.studentId,
            targetType: input.targetType,
            targetId: target.targetId,
          },
        },
        create: {
          schoolId: identity.schoolId,
          studentId: identity.studentId,
          targetType: input.targetType,
          targetId: target.targetId,
          parentId: target.parentId,
          classSectionId: target.classSectionId,
          tags: input.tags,
        },
        update: {
          tags: input.tags,
          parentId: target.parentId,
          classSectionId: target.classSectionId,
        },
        select: {
          id: true,
          targetType: true,
          targetId: true,
          parentId: true,
          tags: true,
          updatedAt: true,
        },
      });
      return { feedback };
    });
  }

  static async analytics(query, actor) {
    const identity = identityFor(actor);
    if (
      !identity.userId ||
      !identity.schoolId ||
      !['TEACHER', 'PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)
    ) {
      throw new CustomError('Staff feedback analytics access is required', 403);
    }
    let classIds = query.classSectionId ? [query.classSectionId] : [];
    if (identity.kind === 'TEACHER') {
      const allowed = await teacherClassIds(prisma, identity);
      if (query.classSectionId && !allowed.has(query.classSectionId)) {
        throw new CustomError('Feedback class not found', 404);
      }
      classIds = query.classSectionId ? [query.classSectionId] : [...allowed];
      if (classIds.length === 0) throw new CustomError('Mapped teacher access is required', 403);
    } else if (query.classSectionId) {
      const exists = await prisma.classSection.findFirst({
        where: { id: query.classSectionId, schoolId: identity.schoolId },
        select: { id: true },
      });
      if (!exists) throw new CustomError('Feedback class not found', 404);
    }

    const targetTypes = query.targetType
      ? [query.targetType]
      : ['SPARK_RESPONSE', 'QUIZ_QUESTION', 'LEARNING_ACTIVITY'];
    const rows = [];
    for (const targetType of targetTypes) {
      let parentIds = query.parentId ? [query.parentId] : null;
      rows.push(
        ...(await prisma.responseExperienceFeedback.findMany({
          where: {
            schoolId: identity.schoolId,
            targetType,
            ...(classIds.length > 0
              ? { classSectionId: { in: classIds } }
              : {}),
            ...(parentIds ? { parentId: { in: parentIds } } : {}),
            ...(query.from || query.to
              ? {
                  createdAt: {
                    ...(query.from ? { gte: query.from } : {}),
                    ...(query.to ? { lte: query.to } : {}),
                  },
                }
              : {}),
          },
          select: { tags: true, targetType: true, parentId: true },
        })),
      );
    }
    const tagCounts = Object.fromEntries(responseFeedbackTags.map((tag) => [tag, 0]));
    const targetCounts = Object.fromEntries(targetTypes.map((type) => [type, 0]));
    for (const row of rows) {
      targetCounts[row.targetType] = (targetCounts[row.targetType] ?? 0) + 1;
      for (const tag of row.tags) tagCounts[tag] += 1;
    }
    return {
      totalResponses: rows.length,
      tagCounts,
      targetCounts,
      filters: {
        targetType: query.targetType ?? null,
        parentId: query.parentId ?? null,
        classSectionId: query.classSectionId ?? null,
        from: query.from ?? null,
        to: query.to ?? null,
      },
    };
  }
}
