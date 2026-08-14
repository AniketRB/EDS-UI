import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const TYPE_PRESENTATION = Object.freeze({
  OBSERVATION_CLASS_COVERAGE: {
    label: 'Observation coverage exceeded',
    severity: 'WARNING',
  },
  GROWTH_SCORE_JUMP: { label: 'Growth score jump', severity: 'WARNING' },
  ACHIEVEMENT_CYCLE_SPIKE: { label: 'Achievement cycle spike', severity: 'WARNING' },
  ACHIEVEMENT_CONSECUTIVE_VERIFIER: {
    label: 'Consecutive achievement verifier',
    severity: 'CRITICAL',
  },
});

const identityFor = (actor) => {
  const identity = {
    userId: actor?.id ?? actor?.userId,
    schoolId: actor?.schoolId,
    kind: actor?.kind ?? actor?.userType,
  };
  if (!identity.userId || !identity.schoolId || identity.kind !== 'PRINCIPAL') {
    throw new CustomError('Principal anomaly-governance access is required', 403);
  }
  return identity;
};

const numberOrNull = (value) =>
  value === null || value === undefined || Number.isNaN(Number(value)) ? null : Number(value);

export const projectAnomalyEvidence = (type, details = {}, context = {}) => {
  if (type === 'OBSERVATION_CLASS_COVERAGE') {
    return {
      class: context.classSection ?? null,
      observedStudents: numberOrNull(details.observedStudents),
      enrolledStudents: numberOrNull(details.enrolledStudents),
      coveragePercent: numberOrNull(details.coveragePercent),
      thresholdPercent: numberOrNull(details.thresholdPercent),
    };
  }
  if (type === 'GROWTH_SCORE_JUMP') {
    return {
      previousScore: numberOrNull(details.previousScore),
      currentScore: numberOrNull(details.currentScore),
      absoluteJump: numberOrNull(details.absoluteJump),
      threshold: numberOrNull(details.threshold),
    };
  }
  if (type === 'ACHIEVEMENT_CYCLE_SPIKE') {
    return {
      previousVerifiedCount: numberOrNull(details.previousVerifiedCount),
      currentVerifiedCount: numberOrNull(details.currentVerifiedCount),
      multiplier: numberOrNull(details.multiplier),
      thresholdMultiplier: numberOrNull(details.thresholdMultiplier),
    };
  }
  if (type === 'ACHIEVEMENT_CONSECUTIVE_VERIFIER') {
    return {
      consecutiveVerifications: numberOrNull(details.consecutiveVerifications),
      verifier: context.verifier ?? null,
      secondApprovalRequired: true,
    };
  }
  return {};
};

const anomalySelect = {
  id: true,
  type: true,
  subjectType: true,
  subjectId: true,
  details: true,
  resolvedAt: true,
  resolutionReason: true,
  createdAt: true,
  updatedAt: true,
  cycle: {
    select: {
      id: true,
      cycleNumber: true,
      startsOn: true,
      endsOn: true,
      status: true,
    },
  },
  resolvedBy: { select: { id: true, fullName: true, kind: true } },
};

const projectionContext = async (schoolId, rows) => {
  const studentIds = rows
    .filter(({ subjectType, subjectId }) => subjectType === 'STUDENT' && subjectId)
    .map(({ subjectId }) => subjectId);
  const teacherUserIds = new Set(
    rows
      .filter(({ subjectType, subjectId }) => subjectType === 'TEACHER' && subjectId)
      .map(({ subjectId }) => subjectId),
  );
  rows.forEach(({ details }) => {
    if (details?.teacherUserId) teacherUserIds.add(details.teacherUserId);
  });
  const classIds = rows.map(({ details }) => details?.classSectionId).filter(Boolean);
  const [students, teachers, classes] = await Promise.all([
    studentIds.length
      ? prisma.studentProfile.findMany({
          where: { id: { in: studentIds }, schoolId },
          select: {
            id: true,
            admissionNo: true,
            rollNo: true,
            user: { select: { id: true, fullName: true, avatarUrl: true } },
            enrollments: {
              where: { isCurrent: true, classSection: { schoolId } },
              take: 1,
              select: {
                rollNo: true,
                classSection: { select: { id: true, displayName: true } },
              },
            },
          },
        })
      : [],
    teacherUserIds.size
      ? prisma.user.findMany({
          where: {
            id: { in: [...teacherUserIds] },
            schoolId,
            kind: 'TEACHER',
          },
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            teacherProfile: { select: { employeeNo: true } },
          },
        })
      : [],
    classIds.length
      ? prisma.classSection.findMany({
          where: { id: { in: classIds }, schoolId },
          select: { id: true, displayName: true },
        })
      : [],
  ]);
  return {
    students: new Map(students.map((student) => [student.id, student])),
    teachers: new Map(teachers.map((teacher) => [teacher.id, teacher])),
    classes: new Map(classes.map((classSection) => [classSection.id, classSection])),
  };
};

const safeStudent = (student) => {
  if (!student) return null;
  const enrollment = student.enrollments[0];
  return {
    type: 'STUDENT',
    studentId: student.id,
    userId: student.user.id,
    fullName: student.user.fullName,
    avatarUrl: student.user.avatarUrl,
    admissionNo: student.admissionNo,
    rollNo: enrollment?.rollNo ?? student.rollNo,
    class: enrollment?.classSection ?? null,
  };
};

const safeTeacher = (teacher) =>
  teacher
    ? {
        type: 'TEACHER',
        userId: teacher.id,
        fullName: teacher.fullName,
        avatarUrl: teacher.avatarUrl,
        employeeNo: teacher.teacherProfile?.employeeNo ?? null,
      }
    : null;

const projectRows = async (schoolId, rows) => {
  const context = await projectionContext(schoolId, rows);
  return rows.map((row) => {
    const details = row.details && typeof row.details === 'object' ? row.details : {};
    const classSection = details.classSectionId
      ? (context.classes.get(details.classSectionId) ?? null)
      : null;
    const verifier = details.teacherUserId
      ? safeTeacher(context.teachers.get(details.teacherUserId))
      : null;
    const subject =
      row.subjectType === 'STUDENT'
        ? safeStudent(context.students.get(row.subjectId))
        : row.subjectType === 'TEACHER'
          ? safeTeacher(context.teachers.get(row.subjectId))
          : { type: row.subjectType };
    const presentation = TYPE_PRESENTATION[row.type] ?? {
      label: 'Growth anomaly',
      severity: 'WARNING',
    };
    return {
      id: row.id,
      type: row.type,
      label: presentation.label,
      severity: presentation.severity,
      state: row.resolvedAt ? 'RESOLVED' : 'OPEN',
      subject,
      evidence: projectAnomalyEvidence(row.type, details, { classSection, verifier }),
      cycle: row.cycle,
      resolution: row.resolvedAt
        ? {
            resolvedAt: row.resolvedAt,
            reason: row.resolutionReason,
            resolvedBy: row.resolvedBy,
          }
        : null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  });
};

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

export class AnomalyGovernanceService {
  static async list(query, actor) {
    const identity = identityFor(actor);
    const where = {
      cycle: { schoolId: identity.schoolId },
      principalVisible: true,
      ...(query.type ? { type: query.type } : {}),
      ...(query.state === 'OPEN'
        ? { resolvedAt: null }
        : query.state === 'RESOLVED'
          ? { resolvedAt: { not: null } }
          : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [rows, total] = await prisma.$transaction([
      prisma.anomalyFlag.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: anomalySelect,
      }),
      prisma.anomalyFlag.count({ where }),
    ]);
    return {
      items: await projectRows(identity.schoolId, rows),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: rows.length,
      }),
    };
  }

  static async get(anomalyId, actor) {
    const identity = identityFor(actor);
    const anomaly = await prisma.anomalyFlag.findFirst({
      where: {
        id: anomalyId,
        principalVisible: true,
        cycle: { schoolId: identity.schoolId },
      },
      select: anomalySelect,
    });
    if (!anomaly) throw new CustomError('Growth anomaly not found', 404);
    return (await projectRows(identity.schoolId, [anomaly]))[0];
  }

  static async resolve(anomalyId, reason, actor) {
    const identity = identityFor(actor);
    const normalizedReason = String(reason ?? '').trim();
    if (normalizedReason.length < 8 || normalizedReason.length > 500) {
      throw new CustomError('A resolution reason between 8 and 500 characters is required', 400);
    }
    const result = await prisma.$transaction(
      async (tx) => {
        const locked = await tx.$queryRaw`
          SELECT anomaly."id"
          FROM "anomaly_flags" anomaly
          INNER JOIN "growth_cycles" cycle ON cycle."id" = anomaly."cycleId"
          WHERE anomaly."id" = ${anomalyId}::uuid
            AND cycle."schoolId" = ${identity.schoolId}::uuid
            AND anomaly."principalVisible" = TRUE
          FOR UPDATE OF anomaly
        `;
        if (!locked.length) throw new CustomError('Growth anomaly not found', 404);
        const existing = await tx.anomalyFlag.findFirst({
          where: {
            id: anomalyId,
            principalVisible: true,
            cycle: { schoolId: identity.schoolId },
          },
          select: anomalySelect,
        });
        if (!existing) throw new CustomError('Growth anomaly not found', 404);
        if (existing.resolvedAt) return { anomaly: existing, replay: true };

        const resolvedAt = new Date();
        const anomaly = await tx.anomalyFlag.update({
          where: { id: existing.id },
          data: {
            resolvedAt,
            resolvedByUserId: identity.userId,
            resolutionReason: normalizedReason,
          },
          select: anomalySelect,
        });
        await tx.auditLog.create({
          data: {
            schoolId: identity.schoolId,
            actorUserId: identity.userId,
            action: 'UPDATE',
            entityType: 'AnomalyFlag',
            entityId: existing.id,
            before: { resolvedAt: null },
            after: {
              resolvedAt,
              resolvedByUserId: identity.userId,
              resolutionReason: normalizedReason,
            },
            metadata: { source: 'principal-anomaly-governance' },
          },
        });
        return { anomaly, replay: false };
      },
      { isolationLevel: 'Serializable' },
    );
    return {
      anomaly: (await projectRows(identity.schoolId, [result.anomaly]))[0],
      replay: result.replay,
    };
  }
}
