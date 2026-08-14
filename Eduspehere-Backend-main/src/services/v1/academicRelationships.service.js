import { prisma } from '@/config/app.config.js';
import { authorizeSchoolAccess, schoolAuditSource } from '@/domain/tenant/schoolAccess.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const toDate = (value) => (value ? new Date(`${value}T00:00:00.000Z`) : null);
const normalizeRollNo = (value) => (value ? value.trim().toUpperCase() : null);

const resolveAccess = (schoolId, actor, mode) => {
  const access = authorizeSchoolAccess({ actor, requestedSchoolId: schoolId, mode });
  return {
    ...access,
    auditSource: schoolAuditSource(mode, {
      systemAdmin: 'system-admin-academic-relationships',
      tenant: 'school-tenant-academic-relationships',
    }),
  };
};

const translateWriteError = (error) => {
  if (error?.code === 'P2002') {
    throw new CustomError('This academic relationship already exists or conflicts', 409);
  }
  throw error;
};

const getClassSection = (tx, schoolId, classSectionId) =>
  tx.classSection.findFirst({
    where: { id: classSectionId, schoolId },
    select: {
      id: true,
      displayName: true,
      capacity: true,
      isActive: true,
      academicYearId: true,
      academicYear: {
        select: {
          id: true,
          name: true,
          startsOn: true,
          endsOn: true,
          isLocked: true,
        },
      },
      gradeLevel: { select: { id: true, name: true, gradeNumber: true } },
      section: { select: { id: true, name: true } },
    },
  });

const assertEditableClass = (classSection) => {
  if (!classSection) throw new CustomError('Class section not found', 404);
  if (!classSection.isActive) throw new CustomError('Inactive class sections cannot change', 409);
  if (classSection.academicYear.isLocked) {
    throw new CustomError('Locked academic years cannot be changed', 409);
  }
};

const assertDateWindow = (window, academicYear) => {
  const startsOn = toDate(window.startsOn);
  const endsOn = toDate(window.endsOn);
  for (const value of [startsOn, endsOn].filter(Boolean)) {
    if (value < academicYear.startsOn || value > academicYear.endsOn) {
      throw new CustomError('Assignment dates must fall within the academic year', 400);
    }
  }
  return { startsOn, endsOn };
};

const getTeacher = (tx, schoolId, teacherUserId) =>
  tx.teacherProfile.findFirst({
    where: {
      schoolId,
      userId: teacherUserId,
      user: { kind: 'TEACHER', status: { in: ['ACTIVE', 'INVITED'] } },
    },
    select: {
      id: true,
      userId: true,
      employeeNo: true,
      title: true,
      user: { select: { fullName: true, status: true } },
    },
  });

const getStudent = (tx, schoolId, studentUserId) =>
  tx.studentProfile.findFirst({
    where: {
      schoolId,
      userId: studentUserId,
      user: { kind: 'STUDENT', status: { in: ['ACTIVE', 'INVITED'] } },
    },
    select: {
      id: true,
      userId: true,
      admissionNo: true,
      rollNo: true,
      user: { select: { fullName: true, status: true } },
    },
  });

const audit = (
  tx,
  { action, schoolId, actorUserId, entityType, entityId, before, after, source },
) =>
  tx.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action,
      entityType,
      entityId,
      ...(before ? { before: JSON.parse(JSON.stringify(before)) } : {}),
      ...(after ? { after: JSON.parse(JSON.stringify(after)) } : {}),
      metadata: { source },
    },
  });

const assertCapacity = async (tx, classSection) => {
  if (!classSection.capacity) return;
  const count = await tx.studentEnrollment.count({
    where: { classSectionId: classSection.id, isCurrent: true },
  });
  if (count >= classSection.capacity) throw new CustomError('Class section is at capacity', 409);
};

const safeTeacher = (teacher) => ({
  profileId: teacher.id,
  userId: teacher.userId,
  fullName: teacher.user.fullName,
  status: teacher.user.status,
  employeeNo: teacher.employeeNo,
  title: teacher.title,
});

const safeStudent = (student) => ({
  profileId: student.id,
  userId: student.userId,
  fullName: student.user.fullName,
  status: student.user.status,
  admissionNo: student.admissionNo,
  rollNo: student.rollNo,
});

export class AcademicRelationshipsService {
  static async getClassRelationships(schoolId, classSectionId, actor, accessMode) {
    ({ schoolId } = resolveAccess(schoolId, actor, accessMode));
    const classSection = await prisma.classSection.findFirst({
      where: { id: classSectionId, schoolId },
      select: {
        id: true,
        displayName: true,
        capacity: true,
        isActive: true,
        academicYear: { select: { id: true, name: true, isLocked: true } },
        gradeLevel: { select: { id: true, name: true, gradeNumber: true } },
        section: { select: { id: true, name: true } },
        teacherAssignments: {
          orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            role: true,
            isPrimary: true,
            startsOn: true,
            endsOn: true,
            teacher: {
              select: {
                id: true,
                userId: true,
                employeeNo: true,
                title: true,
                user: { select: { fullName: true, status: true } },
              },
            },
          },
        },
        classSubjects: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            isCore: true,
            subject: { select: { id: true, name: true, code: true } },
            teacherMappings: {
              orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
              select: {
                id: true,
                isPrimary: true,
                startsOn: true,
                endsOn: true,
                teacher: {
                  select: {
                    id: true,
                    userId: true,
                    employeeNo: true,
                    title: true,
                    user: { select: { fullName: true, status: true } },
                  },
                },
              },
            },
          },
        },
        enrollments: {
          orderBy: [{ isCurrent: 'desc' }, { rollNo: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            rollNo: true,
            joinedOn: true,
            leftOn: true,
            isCurrent: true,
            academicYear: { select: { id: true, name: true } },
            student: {
              select: {
                id: true,
                userId: true,
                admissionNo: true,
                rollNo: true,
                user: { select: { fullName: true, status: true } },
              },
            },
          },
        },
      },
    });
    if (!classSection) throw new CustomError('Class section not found', 404);

    return {
      ...classSection,
      teacherAssignments: classSection.teacherAssignments.map(({ teacher, ...assignment }) => ({
        ...assignment,
        teacher: safeTeacher(teacher),
      })),
      classSubjects: classSection.classSubjects.map(({ teacherMappings, ...classSubject }) => ({
        ...classSubject,
        teacherMappings: teacherMappings.map(({ teacher, ...mapping }) => ({
          ...mapping,
          teacher: safeTeacher(teacher),
        })),
      })),
      enrollments: classSection.enrollments.map(({ student, ...enrollment }) => ({
        ...enrollment,
        student: safeStudent(student),
      })),
    };
  }

  static async createTeacherAssignment(schoolId, input, actor, accessMode) {
    const access = resolveAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    try {
      return await prisma.$transaction(async (tx) => {
        const [classSection, teacher] = await Promise.all([
          getClassSection(tx, schoolId, input.classSectionId),
          getTeacher(tx, schoolId, input.teacherUserId),
        ]);
        assertEditableClass(classSection);
        if (!teacher) throw new CustomError('Teacher not found in this school', 400);
        const dates = assertDateWindow(input, classSection.academicYear);

        if (input.role === 'CLASS_TEACHER') {
          const currentPrimary = await tx.teacherAssignment.findFirst({
            where: {
              classSectionId: classSection.id,
              role: 'CLASS_TEACHER',
              isPrimary: true,
            },
            select: { id: true },
          });
          if (currentPrimary) throw new CustomError('This class already has a class teacher', 409);
        }

        const created = await tx.teacherAssignment.create({
          data: {
            teacherId: teacher.id,
            classSectionId: classSection.id,
            role: input.role,
            isPrimary: input.isPrimary,
            ...dates,
          },
        });
        await audit(tx, {
          action: 'CREATE',
          schoolId,
          actorUserId: access.actorUserId,
          entityType: 'TeacherAssignment',
          entityId: created.id,
          after: {
            id: created.id,
            teacherUserId: teacher.userId,
            classSectionId: created.classSectionId,
            role: created.role,
            isPrimary: created.isPrimary,
            startsOn: created.startsOn,
            endsOn: created.endsOn,
          },
          source: access.auditSource,
        });
        return { ...created, teacher: safeTeacher(teacher) };
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }

  static async createSubjectTeacherMapping(schoolId, input, actor, accessMode) {
    const access = resolveAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    try {
      return await prisma.$transaction(async (tx) => {
        const [classSubject, teacher] = await Promise.all([
          tx.classSubject.findFirst({
            where: { id: input.classSubjectId, classSection: { schoolId } },
            select: {
              id: true,
              classSectionId: true,
              classSection: {
                select: {
                  id: true,
                  isActive: true,
                  academicYear: {
                    select: {
                      id: true,
                      startsOn: true,
                      endsOn: true,
                      isLocked: true,
                    },
                  },
                },
              },
            },
          }),
          getTeacher(tx, schoolId, input.teacherUserId),
        ]);
        if (!classSubject) throw new CustomError('Class subject not found', 404);
        assertEditableClass(classSubject.classSection);
        if (!teacher) throw new CustomError('Teacher not found in this school', 400);
        const dates = assertDateWindow(input, classSubject.classSection.academicYear);

        if (input.isPrimary) {
          const currentPrimary = await tx.subjectTeacherMapping.findFirst({
            where: { classSubjectId: classSubject.id, isPrimary: true },
            select: { id: true },
          });
          if (currentPrimary) {
            throw new CustomError('This class subject already has a primary teacher', 409);
          }
        }

        const created = await tx.subjectTeacherMapping.create({
          data: {
            teacherId: teacher.id,
            classSubjectId: classSubject.id,
            isPrimary: input.isPrimary,
            ...dates,
          },
        });
        await audit(tx, {
          action: 'CREATE',
          schoolId,
          actorUserId: access.actorUserId,
          entityType: 'SubjectTeacherMapping',
          entityId: created.id,
          after: {
            id: created.id,
            teacherUserId: teacher.userId,
            classSubjectId: created.classSubjectId,
            isPrimary: created.isPrimary,
            startsOn: created.startsOn,
            endsOn: created.endsOn,
          },
          source: access.auditSource,
        });
        return { ...created, teacher: safeTeacher(teacher) };
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }

  static async enrollStudent(schoolId, input, actor, accessMode) {
    const access = resolveAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    try {
      return await prisma.$transaction(async (tx) => {
        const [classSection, student] = await Promise.all([
          getClassSection(tx, schoolId, input.classSectionId),
          getStudent(tx, schoolId, input.studentUserId),
        ]);
        assertEditableClass(classSection);
        if (!student) throw new CustomError('Student not found in this school', 400);
        const current = await tx.studentEnrollment.findFirst({
          where: { studentId: student.id, isCurrent: true },
          select: { id: true },
        });
        if (current) {
          throw new CustomError('Student already has a current enrolment; use movement', 409);
        }
        await assertCapacity(tx, classSection);
        const joinedOn = toDate(input.joinedOn);
        if (
          joinedOn &&
          (joinedOn < classSection.academicYear.startsOn ||
            joinedOn > classSection.academicYear.endsOn)
        ) {
          throw new CustomError('Join date must fall within the academic year', 400);
        }
        const rollNo = normalizeRollNo(input.rollNo);
        const created = await tx.studentEnrollment.create({
          data: {
            studentId: student.id,
            academicYearId: classSection.academicYearId,
            classSectionId: classSection.id,
            rollNo,
            joinedOn,
            isCurrent: true,
          },
        });
        if (rollNo !== student.rollNo) {
          await tx.studentProfile.update({ where: { id: student.id }, data: { rollNo } });
        }
        await audit(tx, {
          action: 'CREATE',
          schoolId,
          actorUserId: access.actorUserId,
          entityType: 'StudentEnrollment',
          entityId: created.id,
          after: {
            id: created.id,
            studentUserId: student.userId,
            academicYearId: created.academicYearId,
            classSectionId: created.classSectionId,
            rollNo: created.rollNo,
            joinedOn: created.joinedOn,
            isCurrent: created.isCurrent,
          },
          source: access.auditSource,
        });
        return { ...created, student: { ...safeStudent(student), rollNo } };
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }

  static async moveStudent(schoolId, input, actor, accessMode) {
    const access = resolveAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    try {
      return await prisma.$transaction(async (tx) => {
        const [targetClass, student] = await Promise.all([
          getClassSection(tx, schoolId, input.toClassSectionId),
          getStudent(tx, schoolId, input.studentUserId),
        ]);
        assertEditableClass(targetClass);
        if (!student) throw new CustomError('Student not found in this school', 400);
        const current = await tx.studentEnrollment.findFirst({
          where: { studentId: student.id, isCurrent: true },
          select: {
            id: true,
            academicYearId: true,
            classSectionId: true,
            rollNo: true,
            joinedOn: true,
          },
        });
        if (!current) throw new CustomError('Student has no current enrolment to move', 409);
        if (current.academicYearId === targetClass.academicYearId) {
          throw new CustomError('Movement must target a different academic year', 409);
        }
        await assertCapacity(tx, targetClass);
        const joinedOn = toDate(input.joinedOn);
        if (
          joinedOn < targetClass.academicYear.startsOn ||
          joinedOn > targetClass.academicYear.endsOn
        ) {
          throw new CustomError('Movement date must fall within the target academic year', 400);
        }
        const rollNo = normalizeRollNo(input.rollNo);
        await tx.studentEnrollment.update({
          where: { id: current.id },
          data: { isCurrent: false, leftOn: joinedOn },
        });
        const created = await tx.studentEnrollment.create({
          data: {
            studentId: student.id,
            academicYearId: targetClass.academicYearId,
            classSectionId: targetClass.id,
            rollNo,
            joinedOn,
            isCurrent: true,
          },
        });
        await tx.studentProfile.update({ where: { id: student.id }, data: { rollNo } });
        await audit(tx, {
          action: 'UPDATE',
          schoolId,
          actorUserId: access.actorUserId,
          entityType: 'StudentEnrollment',
          entityId: created.id,
          before: {
            id: current.id,
            academicYearId: current.academicYearId,
            classSectionId: current.classSectionId,
            rollNo: current.rollNo,
            isCurrent: true,
          },
          after: {
            id: created.id,
            academicYearId: created.academicYearId,
            classSectionId: created.classSectionId,
            rollNo: created.rollNo,
            joinedOn: created.joinedOn,
            isCurrent: true,
          },
          source: access.auditSource,
        });
        return {
          previousEnrollmentId: current.id,
          enrollment: { ...created, student: { ...safeStudent(student), rollNo } },
        };
      });
    } catch (error) {
      return translateWriteError(error);
    }
  }
}
