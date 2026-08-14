import { prisma } from '@/config/app.config.js';
import {
  generateStudentCode,
  generateStudentTemporaryPassphrase,
  generateStudentUsernameCandidate,
  normalizeUsername,
} from '@/domain/identity/studentCredentials.js';
import { normalizeInvitedUserName } from '@/domain/identity/schoolUserInvitation.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { schoolUserSelect, toSchoolUser } from '@/services/v1/schoolUserInvitation.service.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const duplicate = (values) => {
  const seen = new Set();
  for (const value of values.filter(Boolean)) {
    if (seen.has(value)) return value;
    seen.add(value);
  }
  return null;
};

const normalizeOptional = (value) => {
  const normalized = String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toUpperCase();
  return normalized || undefined;
};

const normalizeStudents = (students) => {
  const normalized = students.map((student) => ({
    fullName: normalizeInvitedUserName(student.fullName),
    admissionNo: normalizeOptional(student.admissionNo),
    rollNo: normalizeOptional(student.rollNo),
    classSectionId: student.classSectionId,
  }));
  const duplicateAdmission = duplicate(normalized.map((student) => student.admissionNo));
  if (duplicateAdmission) {
    throw new CustomError(`Admission number ${duplicateAdmission} appears more than once`, 409);
  }
  const duplicateClassRoll = duplicate(
    normalized
      .filter((student) => student.rollNo)
      .map((student) => `${student.classSectionId}:${student.rollNo}`),
  );
  if (duplicateClassRoll) {
    throw new CustomError('A roll number appears more than once in the same class section', 409);
  }
  return normalized;
};

const audit = (tx, { schoolId, actorUserId, action, entityType, entityId, after, metadata }) =>
  tx.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action,
      entityType,
      entityId,
      ...(after ? { after } : {}),
      metadata,
    },
  });

const uniqueUsername = async (tx, schoolCode, reserved) => {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const username = generateStudentUsernameCandidate(schoolCode);
    const normalizedUsername = normalizeUsername(username);
    if (reserved.has(normalizedUsername)) continue;
    const exists = await tx.user.findUnique({
      where: { normalizedUsername },
      select: { id: true },
    });
    if (!exists) {
      reserved.add(normalizedUsername);
      return { username, normalizedUsername };
    }
  }
  throw new CustomError('A unique student username could not be generated; try again', 503);
};

const uniqueStudentCode = async (tx, schoolId, schoolCode, reserved) => {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const studentCode = generateStudentCode(schoolCode);
    if (reserved.has(studentCode)) continue;
    const exists = await tx.studentProfile.findUnique({
      where: { schoolId_studentCode: { schoolId, studentCode } },
      select: { id: true },
    });
    if (!exists) {
      reserved.add(studentCode);
      return studentCode;
    }
  }
  throw new CustomError('A unique student identity could not be generated; try again', 503);
};

const assertStudentTargets = (users, requestedIds) => {
  if (users.length !== new Set(requestedIds).size) {
    throw new CustomError('One or more selected students are unavailable in this school', 404);
  }
};

export class StudentRosterService {
  static async importStudents({ schoolId, actorUserId, students: rawStudents }) {
    const students = normalizeStudents(rawStudents);
    return prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`student-roster:${schoolId}`}, 0))`;
        const school = await tx.school.findUnique({
          where: { id: schoolId },
          select: { id: true, code: true, status: true },
        });
        if (!school) throw new CustomError('School not found', 404);
        if (!['ACTIVE', 'TRIAL'].includes(school.status)) {
          throw new CustomError('Students cannot be imported for this school', 409);
        }

        const classSectionIds = [...new Set(students.map((student) => student.classSectionId))];
        const classSections = await tx.classSection.findMany({
          where: {
            id: { in: classSectionIds },
            schoolId,
            isActive: true,
            academicYear: { isCurrent: true, isLocked: false },
          },
          select: { id: true, academicYearId: true },
        });
        if (classSections.length !== classSectionIds.length) {
          throw new CustomError(
            'Every student must use an active class in the current academic year',
            409,
          );
        }
        const classSectionById = new Map(classSections.map((row) => [row.id, row]));

        const admissionNos = students.map((student) => student.admissionNo).filter(Boolean);
        if (admissionNos.length) {
          const existing = await tx.studentProfile.findFirst({
            where: { schoolId, admissionNo: { in: admissionNos } },
            select: { admissionNo: true },
          });
          if (existing) {
            throw new CustomError(
              `Admission number ${existing.admissionNo} already belongs to a student`,
              409,
            );
          }
        }

        const classRollPairs = students.filter((student) => student.rollNo);
        if (classRollPairs.length) {
          const existingEnrollment = await tx.studentEnrollment.findFirst({
            where: {
              OR: classRollPairs.map((student) => ({
                classSectionId: student.classSectionId,
                rollNo: student.rollNo,
              })),
            },
            select: { rollNo: true },
          });
          if (existingEnrollment) {
            throw new CustomError(
              `Roll number ${existingEnrollment.rollNo} already belongs to a student in this class`,
              409,
            );
          }
        }

        const role = await tx.role.findUnique({
          where: { schoolId_slug: { schoolId, slug: 'student' } },
          select: { id: true },
        });
        if (!role) throw new CustomError('The student role is not configured for this school', 409);

        const created = [];
        const reservedStudentCodes = new Set();
        for (let index = 0; index < students.length; index += 1) {
          const student = students[index];
          const classSection = classSectionById.get(student.classSectionId);
          const record = await tx.user.create({
            data: {
              schoolId,
              kind: 'STUDENT',
              fullName: student.fullName,
              status: 'INVITED',
              mustChangePassword: false,
              roles: { create: { roleId: role.id } },
              studentProfile: {
                create: {
                  schoolId,
                  studentCode: await uniqueStudentCode(
                    tx,
                    schoolId,
                    school.code,
                    reservedStudentCodes,
                  ),
                  admissionNo: student.admissionNo,
                  enrollments: {
                    create: {
                      academicYearId: classSection.academicYearId,
                      classSectionId: student.classSectionId,
                      rollNo: student.rollNo,
                      isCurrent: true,
                    },
                  },
                },
              },
            },
            select: schoolUserSelect,
          });
          const publicUser = toSchoolUser(record);
          await audit(tx, {
            schoolId,
            actorUserId,
            action: 'CREATE',
            entityType: 'StudentRosterEntry',
            entityId: record.id,
            after: {
              fullName: record.fullName,
              studentCode: record.studentProfile.studentCode,
              admissionNo: record.studentProfile.admissionNo,
              classSectionId: student.classSectionId,
            },
            metadata: { source: 'school-student-roster', row: index + 1 },
          });
          created.push(publicUser);
        }
        return {
          students: created,
          summary: { requested: students.length, created: created.length },
        };
      },
      { timeout: 30_000 },
    );
  }

  static async issueCredentials({ schoolId, actorUserId, studentUserIds }) {
    return prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`student-credentials:${schoolId}`}, 0))`;
        const school = await tx.school.findUnique({
          where: { id: schoolId },
          select: { code: true },
        });
        if (!school) throw new CustomError('School not found', 404);
        const users = await tx.user.findMany({
          where: { id: { in: studentUserIds }, schoolId, kind: 'STUDENT', archivedAt: null },
          select: { id: true, fullName: true, username: true, passwordHash: true },
        });
        assertStudentTargets(users, studentUserIds);
        const alreadyIssued = users.find((user) => user.username || user.passwordHash);
        if (alreadyIssued) {
          throw new CustomError(`Credentials already exist for ${alreadyIssued.fullName}`, 409);
        }

        const reserved = new Set();
        const credentials = [];
        for (const user of users) {
          const { username, normalizedUsername } = await uniqueUsername(tx, school.code, reserved);
          const temporaryPassword = generateStudentTemporaryPassphrase();
          await tx.user.update({
            where: { id: user.id },
            data: {
              username,
              normalizedUsername,
              passwordHash: hashPassword(temporaryPassword),
              mustChangePassword: true,
              status: 'INVITED',
              invitedAt: new Date(),
            },
          });
          await audit(tx, {
            schoolId,
            actorUserId,
            action: 'UPDATE',
            entityType: 'StudentCredential',
            entityId: user.id,
            after: { username, state: 'FIRST_LOGIN_PENDING' },
            metadata: { source: 'school-student-credential-issue', passwordExposedOnce: true },
          });
          credentials.push({
            studentUserId: user.id,
            fullName: user.fullName,
            username,
            temporaryPassword,
          });
        }
        return { credentials, oneTimeDisplay: true };
      },
      { timeout: 30_000 },
    );
  }

  static async rotateCredential({ schoolId, actorUserId, studentUserId, reason }) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`student-credential:${studentUserId}`}, 0))`;
      const user = await tx.user.findFirst({
        where: { id: studentUserId, schoolId, kind: 'STUDENT', archivedAt: null },
        select: { id: true, fullName: true, username: true },
      });
      if (!user) throw new CustomError('Student not found', 404);
      if (!user.username)
        throw new CustomError('Issue the student credentials before rotating them', 409);
      const temporaryPassword = generateStudentTemporaryPassphrase();
      const now = new Date();
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash: hashPassword(temporaryPassword),
          mustChangePassword: true,
          status: 'INVITED',
        },
      });
      await Promise.all([
        tx.userSession.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: now },
        }),
        tx.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: now },
        }),
      ]);
      await audit(tx, {
        schoolId,
        actorUserId,
        action: 'UPDATE',
        entityType: 'StudentCredential',
        entityId: user.id,
        after: { username: user.username, state: 'FIRST_LOGIN_PENDING' },
        metadata: { source: 'school-student-credential-rotation', reason, sessionsRevoked: true },
      });
      return {
        credential: {
          studentUserId: user.id,
          fullName: user.fullName,
          username: user.username,
          temporaryPassword,
        },
        oneTimeDisplay: true,
      };
    });
  }
}
