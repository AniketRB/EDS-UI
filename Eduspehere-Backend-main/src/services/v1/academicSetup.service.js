import { prisma } from '@/config/app.config.js';
import { authorizeSchoolAccess, schoolAuditSource } from '@/domain/tenant/schoolAccess.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const toDate = (value) => new Date(`${value}T00:00:00.000Z`);

const resolveAcademicAccess = (schoolId, actor, mode) => {
  const access = authorizeSchoolAccess({ actor, requestedSchoolId: schoolId, mode });
  return {
    ...access,
    auditSource: schoolAuditSource(mode, {
      systemAdmin: 'system-admin-academic-setup',
      tenant: 'school-tenant-academic-setup',
    }),
  };
};

const assertEditableSchool = async (tx, schoolId) => {
  const school = await tx.school.findUnique({
    where: { id: schoolId },
    select: { id: true, status: true },
  });
  if (!school) throw new CustomError('School not found', 404);
  if (school.status === 'ARCHIVED') {
    throw new CustomError('Archived schools cannot be configured', 409);
  }
  return school;
};

const auditCreate = (tx, { schoolId, actorUserId, entityType, entityId, after, auditSource }) =>
  tx.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action: 'CREATE',
      entityType,
      entityId,
      after: JSON.parse(JSON.stringify(after)),
      metadata: { source: auditSource },
    },
  });

const auditUpdate = (
  tx,
  { schoolId, actorUserId, entityType, entityId, before, after, auditSource },
) =>
  tx.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action: 'UPDATE',
      entityType,
      entityId,
      before: JSON.parse(JSON.stringify(before)),
      after: JSON.parse(JSON.stringify(after)),
      metadata: { source: auditSource },
    },
  });

const translateWriteError = (error) => {
  if (error?.code === 'P2002') {
    throw new CustomError('An academic setup record with these values already exists', 409);
  }
  throw error;
};

const academicSetupSelect = {
  academicYears: {
    orderBy: [{ startsOn: 'desc' }, { name: 'asc' }],
    include: {
      terms: { orderBy: [{ sortOrder: 'asc' }, { startsOn: 'asc' }] },
    },
  },
  gradeLevels: {
    orderBy: [{ sortOrder: 'asc' }, { gradeNumber: 'asc' }],
  },
  sections: {
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  },
  classSections: {
    orderBy: [{ displayName: 'asc' }],
    include: {
      academicYear: { select: { id: true, name: true, isCurrent: true, isLocked: true } },
      gradeLevel: { select: { id: true, name: true, gradeNumber: true } },
      section: { select: { id: true, name: true } },
      classSubjects: {
        orderBy: [{ sortOrder: 'asc' }],
        include: { subject: { select: { id: true, name: true, code: true } } },
      },
      _count: { select: { enrollments: true, classSubjects: true } },
    },
  },
  subjects: {
    orderBy: [{ name: 'asc' }],
  },
};

export class AcademicSetupService {
  static async getSetup(schoolId, actor, accessMode) {
    ({ schoolId } = resolveAcademicAccess(schoolId, actor, accessMode));
    const school = await prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        id: true,
        name: true,
        code: true,
        status: true,
        ...academicSetupSelect,
      },
    });
    if (!school) throw new CustomError('School not found', 404);
    return school;
  }

  static async createAcademicYear(schoolId, academicYear, actor, accessMode) {
    const access = resolveAcademicAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    const { actorUserId, auditSource } = access;
    const startsOn = toDate(academicYear.startsOn);
    const endsOn = toDate(academicYear.endsOn);

    try {
      return await prisma.$transaction(async (tx) => {
        await assertEditableSchool(tx, schoolId);
        const overlap = await tx.academicYear.findFirst({
          where: {
            schoolId,
            startsOn: { lte: endsOn },
            endsOn: { gte: startsOn },
          },
          select: { id: true },
        });
        if (overlap) throw new CustomError('Academic year dates overlap an existing year', 409);

        if (academicYear.isCurrent) {
          await tx.academicYear.updateMany({
            where: { schoolId, isCurrent: true },
            data: { isCurrent: false },
          });
        }

        const created = await tx.academicYear.create({
          data: {
            schoolId,
            name: academicYear.name,
            startsOn,
            endsOn,
            isCurrent: academicYear.isCurrent,
            terms: {
              create: academicYear.terms.map((term) => ({
                name: term.name,
                startsOn: toDate(term.startsOn),
                endsOn: toDate(term.endsOn),
                sortOrder: term.sortOrder,
              })),
            },
          },
          include: { terms: { orderBy: [{ sortOrder: 'asc' }, { startsOn: 'asc' }] } },
        });
        await auditCreate(tx, {
          schoolId,
          actorUserId,
          entityType: 'AcademicYear',
          entityId: created.id,
          auditSource,
          after: {
            id: created.id,
            name: created.name,
            startsOn: created.startsOn,
            endsOn: created.endsOn,
            isCurrent: created.isCurrent,
            termCount: created.terms.length,
          },
        });
        return created;
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }

  static async updateAcademicYear(schoolId, academicYearId, academicYear, actor, accessMode) {
    const access = resolveAcademicAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    const { actorUserId, auditSource } = access;
    const startsOn = toDate(academicYear.startsOn);
    const endsOn = toDate(academicYear.endsOn);

    try {
      return await prisma.$transaction(async (tx) => {
        await assertEditableSchool(tx, schoolId);
        const existing = await tx.academicYear.findFirst({
          where: { id: academicYearId, schoolId },
          include: {
            terms: {
              include: {
                growthCycles: { select: { id: true, startsOn: true, endsOn: true } },
              },
            },
            growthCycles: { select: { id: true, startsOn: true, endsOn: true } },
          },
        });
        if (!existing) throw new CustomError('Academic year not found', 404);
        if (existing.isLocked)
          throw new CustomError('Locked academic years cannot be changed', 409);

        const overlap = await tx.academicYear.findFirst({
          where: {
            schoolId,
            id: { not: existing.id },
            startsOn: { lte: endsOn },
            endsOn: { gte: startsOn },
          },
          select: { id: true },
        });
        if (overlap) throw new CustomError('Academic year dates overlap an existing year', 409);

        if (
          existing.growthCycles.some((cycle) => cycle.startsOn < startsOn || cycle.endsOn > endsOn)
        ) {
          throw new CustomError(
            'Academic year dates must contain every existing Growth cycle',
            409,
          );
        }

        const existingTerms = new Map(existing.terms.map((term) => [term.id, term]));
        for (const term of academicYear.terms) {
          if (term.id && !existingTerms.has(term.id)) {
            throw new CustomError('Every edited term must belong to this academic year', 400);
          }
          const stored = term.id ? existingTerms.get(term.id) : null;
          const termStartsOn = toDate(term.startsOn);
          const termEndsOn = toDate(term.endsOn);
          if (
            stored?.growthCycles.some(
              (cycle) => cycle.startsOn < termStartsOn || cycle.endsOn > termEndsOn,
            )
          ) {
            throw new CustomError('Term dates must contain every linked Growth cycle', 409);
          }
        }

        const retainedIds = new Set(
          academicYear.terms.flatMap((term) => (term.id ? [term.id] : [])),
        );
        const removedTerms = existing.terms.filter((term) => !retainedIds.has(term.id));
        if (removedTerms.some((term) => term.growthCycles.length)) {
          throw new CustomError('A term linked to a Growth cycle cannot be removed', 409);
        }

        if (academicYear.isCurrent) {
          await tx.academicYear.updateMany({
            where: { schoolId, isCurrent: true, id: { not: existing.id } },
            data: { isCurrent: false },
          });
        }
        if (removedTerms.length) {
          await tx.academicTerm.deleteMany({
            where: { id: { in: removedTerms.map((term) => term.id) } },
          });
        }
        const retainedTerms = academicYear.terms.filter((term) => term.id);
        for (const term of retainedTerms) {
          await tx.academicTerm.update({
            where: { id: term.id },
            data: { name: `__editing_${term.id}` },
          });
        }
        for (const term of academicYear.terms) {
          const data = {
            name: term.name,
            startsOn: toDate(term.startsOn),
            endsOn: toDate(term.endsOn),
            sortOrder: term.sortOrder,
          };
          if (term.id) await tx.academicTerm.update({ where: { id: term.id }, data });
          else await tx.academicTerm.create({ data: { ...data, academicYearId: existing.id } });
        }

        const updated = await tx.academicYear.update({
          where: { id: existing.id },
          data: {
            name: academicYear.name,
            startsOn,
            endsOn,
            isCurrent: academicYear.isCurrent,
          },
          include: { terms: { orderBy: [{ sortOrder: 'asc' }, { startsOn: 'asc' }] } },
        });
        const project = (year) => ({
          id: year.id,
          name: year.name,
          startsOn: year.startsOn,
          endsOn: year.endsOn,
          isCurrent: year.isCurrent,
          terms: year.terms.map((term) => ({
            id: term.id,
            name: term.name,
            startsOn: term.startsOn,
            endsOn: term.endsOn,
            sortOrder: term.sortOrder,
          })),
        });
        await auditUpdate(tx, {
          schoolId,
          actorUserId,
          entityType: 'AcademicYear',
          entityId: updated.id,
          auditSource,
          before: project(existing),
          after: project(updated),
        });
        return updated;
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }

  static async createGradeLevel(schoolId, gradeLevel, actor, accessMode) {
    const access = resolveAcademicAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    const { actorUserId, auditSource } = access;
    try {
      return await prisma.$transaction(async (tx) => {
        await assertEditableSchool(tx, schoolId);
        const created = await tx.gradeLevel.create({
          data: {
            schoolId,
            name: gradeLevel.name,
            gradeNumber: gradeLevel.gradeNumber,
            sortOrder: gradeLevel.sortOrder ?? gradeLevel.gradeNumber + 2,
          },
        });
        await auditCreate(tx, {
          schoolId,
          actorUserId,
          entityType: 'GradeLevel',
          entityId: created.id,
          auditSource,
          after: created,
        });
        return created;
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }

  static async createSection(schoolId, section, actor, accessMode) {
    const access = resolveAcademicAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    const { actorUserId, auditSource } = access;
    try {
      return await prisma.$transaction(async (tx) => {
        await assertEditableSchool(tx, schoolId);
        const created = await tx.section.create({
          data: {
            schoolId,
            name: section.name,
            sortOrder: section.sortOrder ?? 0,
          },
        });
        await auditCreate(tx, {
          schoolId,
          actorUserId,
          entityType: 'Section',
          entityId: created.id,
          auditSource,
          after: created,
        });
        return created;
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }

  static async createClassSection(schoolId, classSection, actor, accessMode) {
    const access = resolveAcademicAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    const { actorUserId, auditSource } = access;
    try {
      return await prisma.$transaction(async (tx) => {
        await assertEditableSchool(tx, schoolId);
        const [academicYear, gradeLevel, section] = await Promise.all([
          tx.academicYear.findFirst({
            where: { id: classSection.academicYearId, schoolId },
            select: { id: true, name: true, isLocked: true },
          }),
          tx.gradeLevel.findFirst({
            where: { id: classSection.gradeLevelId, schoolId },
            select: { id: true, name: true },
          }),
          tx.section.findFirst({
            where: { id: classSection.sectionId, schoolId },
            select: { id: true, name: true },
          }),
        ]);
        if (!academicYear || !gradeLevel || !section) {
          throw new CustomError(
            'Academic year, grade, and section must belong to this school',
            400,
          );
        }
        if (academicYear.isLocked) {
          throw new CustomError('Locked academic years cannot be changed', 409);
        }

        const created = await tx.classSection.create({
          data: {
            schoolId,
            academicYearId: academicYear.id,
            gradeLevelId: gradeLevel.id,
            sectionId: section.id,
            displayName: classSection.displayName || `${gradeLevel.name} ${section.name}`,
            roomNo: classSection.roomNo || null,
            capacity: classSection.capacity ?? null,
          },
        });
        await auditCreate(tx, {
          schoolId,
          actorUserId,
          entityType: 'ClassSection',
          entityId: created.id,
          auditSource,
          after: created,
        });
        return created;
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }

  static async createSubject(schoolId, subject, actor, accessMode) {
    const access = resolveAcademicAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    const { actorUserId, auditSource } = access;
    try {
      return await prisma.$transaction(async (tx) => {
        await assertEditableSchool(tx, schoolId);
        const created = await tx.subject.create({
          data: {
            schoolId,
            name: subject.name,
            code: subject.code ? subject.code.toUpperCase() : null,
            description: subject.description || null,
          },
        });
        await auditCreate(tx, {
          schoolId,
          actorUserId,
          entityType: 'Subject',
          entityId: created.id,
          auditSource,
          after: created,
        });
        return created;
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }

  static async createClassSubject(schoolId, classSubject, actor, accessMode) {
    const access = resolveAcademicAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    const { actorUserId, auditSource } = access;
    try {
      return await prisma.$transaction(async (tx) => {
        await assertEditableSchool(tx, schoolId);
        const [classSection, subject] = await Promise.all([
          tx.classSection.findFirst({
            where: { id: classSubject.classSectionId, schoolId },
            select: { id: true, academicYear: { select: { isLocked: true } } },
          }),
          tx.subject.findFirst({
            where: { id: classSubject.subjectId, schoolId },
            select: { id: true },
          }),
        ]);
        if (!classSection || !subject) {
          throw new CustomError('Class section and subject must belong to this school', 400);
        }
        if (classSection.academicYear.isLocked) {
          throw new CustomError('Locked academic years cannot be changed', 409);
        }

        const created = await tx.classSubject.create({
          data: {
            classSectionId: classSection.id,
            subjectId: subject.id,
            isCore: classSubject.isCore,
            sortOrder: classSubject.sortOrder,
          },
          include: {
            subject: { select: { id: true, name: true, code: true } },
          },
        });
        await auditCreate(tx, {
          schoolId,
          actorUserId,
          entityType: 'ClassSubject',
          entityId: created.id,
          auditSource,
          after: {
            id: created.id,
            classSectionId: created.classSectionId,
            subjectId: created.subjectId,
            isCore: created.isCore,
            sortOrder: created.sortOrder,
          },
        });
        return created;
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }
}
