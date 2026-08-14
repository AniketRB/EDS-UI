import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const identityFor = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
});

const assertIdentity = (actor) => {
  const identity = identityFor(actor);
  if (!identity.userId || !identity.schoolId || identity.kind === 'SYSTEM_ADMIN') {
    throw new CustomError('A school tenant context is required', 403);
  }
  return identity;
};

const activeAt = () => ({
  AND: [
    { OR: [{ startsOn: null }, { startsOn: { lte: new Date() } }] },
    { OR: [{ endsOn: null }, { endsOn: { gte: new Date() } }] },
  ],
});

const projectDefinition = (definition) => ({
  id: definition.id,
  name: definition.name,
  category: definition.category,
  description: definition.description,
  sortOrder: definition.sortOrder,
});

const projectAssessment = (assessment) =>
  assessment
    ? {
        id: assessment.id,
        skillId: assessment.skillId,
        level: assessment.level,
        evidenceNote: assessment.evidenceNote,
        verifiedAt: assessment.verifiedAt,
        verifiedBy: assessment.verifiedBy
          ? {
              fullName: assessment.verifiedBy.fullName,
              kind: assessment.verifiedBy.kind,
            }
          : null,
      }
    : null;

const resolveStudent = async (identity, studentUserId, { write = false } = {}) => {
  if (identity.kind === 'STUDENT' && studentUserId !== identity.userId) {
    throw new CustomError('Student skills are private', 404);
  }
  const student = await prisma.studentProfile.findFirst({
    where: {
      schoolId: identity.schoolId,
      userId: studentUserId,
      user: { kind: 'STUDENT', status: 'ACTIVE' },
    },
    select: {
      id: true,
      userId: true,
      user: { select: { fullName: true } },
      enrollments: { where: { isCurrent: true }, take: 1, select: { classSectionId: true } },
    },
  });
  if (!student) throw new CustomError('Student not found', 404);
  if (identity.kind !== 'TEACHER') return student;

  const teacher = await prisma.teacherProfile.findFirst({
    where: { schoolId: identity.schoolId, userId: identity.userId },
    select: { id: true },
  });
  const classSectionId = student.enrollments[0]?.classSectionId;
  if (!teacher || !classSectionId) throw new CustomError('Assigned student not found', 404);
  const [assignment, mapping] = await Promise.all([
    prisma.teacherAssignment.findFirst({
      where: { teacherId: teacher.id, classSectionId, ...activeAt() },
      select: { id: true },
    }),
    prisma.subjectTeacherMapping.findFirst({
      where: { teacherId: teacher.id, classSubject: { classSectionId }, ...activeAt() },
      select: { id: true },
    }),
  ]);
  if (!assignment && !mapping) throw new CustomError('Assigned student not found', 404);
  if (write && !assignment) {
    throw new CustomError('A mapped class-teacher assignment is required to verify skills', 403);
  }
  return student;
};

const matrixFor = async (identity, student) => {
  const [definitions, values] = await Promise.all([
    prisma.skillDefinition.findMany({
      where: { schoolId: identity.schoolId, isActive: true },
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.studentSkill.findMany({
      where: { schoolId: identity.schoolId, studentId: student.id },
      include: { verifiedBy: { select: { id: true, fullName: true, kind: true } } },
    }),
  ]);
  const bySkill = new Map(values.map((value) => [value.skillId, value]));
  return {
    student: { userId: student.userId, fullName: student.user.fullName },
    skills: definitions.map((definition) => ({
      ...projectDefinition(definition),
      assessment: projectAssessment(bySkill.get(definition.id)),
    })),
  };
};

export class SkillsMatrixService {
  static async own(actor) {
    const identity = assertIdentity(actor);
    if (identity.kind !== 'STUDENT') throw new CustomError('Student access is required', 403);
    return matrixFor(identity, await resolveStudent(identity, identity.userId));
  }

  static async forStudent(studentUserId, actor) {
    const identity = assertIdentity(actor);
    if (!['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER'].includes(identity.kind)) {
      throw new CustomError('School staff access is required', 403);
    }
    return matrixFor(identity, await resolveStudent(identity, studentUserId));
  }

  static async createDefinition(input, actor) {
    const identity = assertIdentity(actor);
    if (!['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
      throw new CustomError('School administrator access is required', 403);
    }
    return prisma.$transaction(async (tx) => {
      const definition = await tx.skillDefinition.create({
        data: { schoolId: identity.schoolId, ...input },
      });
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'CREATE',
          entityType: 'SkillDefinition',
          entityId: definition.id,
          after: { name: definition.name, category: definition.category },
          metadata: { source: 'skills-matrix-definition' },
        },
      });
      return projectDefinition(definition);
    });
  }

  static async verify(studentUserId, skillId, input, actor) {
    const identity = assertIdentity(actor);
    if (!['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER'].includes(identity.kind)) {
      throw new CustomError('School staff access is required', 403);
    }
    const student = await resolveStudent(identity, studentUserId, { write: true });
    const definition = await prisma.skillDefinition.findFirst({
      where: { id: skillId, schoolId: identity.schoolId, isActive: true },
      select: { id: true },
    });
    if (!definition) throw new CustomError('Skill not found', 404);
    const now = new Date();
    return prisma.$transaction(async (tx) => {
      const value = await tx.studentSkill.upsert({
        where: { studentId_skillId: { studentId: student.id, skillId } },
        create: {
          schoolId: identity.schoolId,
          studentId: student.id,
          skillId,
          level: input.level,
          evidenceNote: input.evidenceNote ?? null,
          verifiedById: identity.userId,
          verifiedAt: now,
        },
        update: {
          level: input.level,
          evidenceNote: input.evidenceNote ?? null,
          verifiedById: identity.userId,
          verifiedAt: now,
        },
        include: { skill: true, verifiedBy: { select: { id: true, fullName: true, kind: true } } },
      });
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'UPDATE',
          entityType: 'StudentSkill',
          entityId: value.id,
          after: { studentUserId, skillId, level: input.level },
          metadata: { source: 'skills-matrix-verification' },
        },
      });
      return {
        ...projectAssessment(value),
        skill: projectDefinition(value.skill),
      };
    });
  }

  static async remove(studentUserId, skillId, actor) {
    const identity = assertIdentity(actor);
    const student = await resolveStudent(identity, studentUserId, { write: true });
    const existing = await prisma.studentSkill.findFirst({
      where: { schoolId: identity.schoolId, studentId: student.id, skillId },
      select: { id: true },
    });
    if (!existing) throw new CustomError('Verified skill not found', 404);
    await prisma.$transaction(async (tx) => {
      await tx.studentSkill.delete({ where: { id: existing.id } });
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'DELETE',
          entityType: 'StudentSkill',
          entityId: existing.id,
          before: { studentUserId, skillId },
          metadata: { source: 'skills-matrix-verification' },
        },
      });
    });
    return { removed: true, skillId };
  }
}
