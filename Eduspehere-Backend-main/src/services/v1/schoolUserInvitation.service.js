import { prisma } from '@/config/app.config.js';
import {
  generateTemporaryPassword,
  hashSchoolUserInvitationRequest,
  normalizeInvitedUserEmail,
  normalizeInvitedUserName,
  normalizeInvitedUserProfile,
  roleSlugForInvitedUserKind,
} from '@/domain/identity/schoolUserInvitation.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { queueSchoolUserCredentialDelivery } from '@/services/v1/schoolUserCredentialDelivery.service.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

export const schoolUserSelect = {
  id: true,
  schoolId: true,
  fullName: true,
  email: true,
  username: true,
  emailVerifiedAt: true,
  kind: true,
  status: true,
  mustChangePassword: true,
  invitedAt: true,
  lastLoginAt: true,
  createdAt: true,
  roles: {
    select: {
      role: {
        select: {
          id: true,
          slug: true,
          name: true,
        },
      },
    },
  },
  adminProfile: {
    select: {
      employeeNo: true,
    },
  },
  teacherProfile: {
    select: {
      employeeNo: true,
      title: true,
    },
  },
  studentProfile: {
    select: {
      studentCode: true,
      admissionNo: true,
      rollNo: true,
      guardianName: true,
      guardianPhone: true,
      enrollments: {
        where: { isCurrent: true },
        take: 1,
        select: {
          id: true,
          rollNo: true,
          academicYear: { select: { id: true, name: true } },
          classSection: {
            select: {
              id: true,
              displayName: true,
              gradeLevel: { select: { id: true, name: true, gradeNumber: true } },
              section: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  },
};

export const toSchoolUser = ({ roles, adminProfile, teacherProfile, studentProfile, ...user }) => {
  const profile =
    user.kind === 'TEACHER'
      ? teacherProfile
      : user.kind === 'STUDENT'
        ? studentProfile
        : adminProfile;

  return {
    ...user,
    credentialStatus:
      user.kind !== 'STUDENT'
        ? undefined
        : !user.username
          ? 'NOT_ISSUED'
          : user.mustChangePassword
            ? 'FIRST_LOGIN_PENDING'
            : 'ACTIVE',
    roles: roles.map(({ role }) => role),
    profile: profile ?? null,
  };
};

const invitationRequestInclude = {
  invitedUser: { select: schoolUserSelect },
};

const toSchoolUserInvitationResult = (request, idempotentReplay) => ({
  user: toSchoolUser(request.invitedUser),
  credentialDelivery: {
    channel: 'EMAIL',
    state: request.deliveryState,
  },
  idempotentReplay,
});

const normalizeIdempotencyKey = (value) => String(value ?? '').trim();
const isUniqueConstraintError = (error) => error?.code === 'P2002';

const assertSchoolCanReceiveInvitations = (school) => {
  if (!school) throw new CustomError('School not found', 404);
  if (!['ACTIVE', 'TRIAL'].includes(school.status)) {
    throw new CustomError('Users cannot be invited while the school is suspended or archived', 409);
  }
};

const getInvitationRequest = (actorUserId, idempotencyKey) =>
  prisma.schoolUserInvitationRequest.findUnique({
    where: { actorUserId_idempotencyKey: { actorUserId, idempotencyKey } },
    include: invitationRequestInclude,
  });

const assertInvitationRequestMatches = (request, requestHash) => {
  if (request.requestHash !== requestHash) {
    throw new CustomError('Idempotency-Key was already used for a different request', 409);
  }
};

const profileCreateForUser = ({ schoolId, kind, profile }) => {
  if (kind === 'TEACHER') {
    return {
      teacherProfile: {
        create: { schoolId, ...(profile ?? {}) },
      },
    };
  }
  if (kind === 'STUDENT') {
    return {
      studentProfile: {
        create: { schoolId, ...(profile ?? {}) },
      },
    };
  }
  return {
    adminProfile: {
      create: { schoolId, kind },
    },
  };
};

const assertProfileIdentifiersAvailable = async (tx, schoolId, kind, profile) => {
  if (kind === 'TEACHER' && profile?.employeeNo) {
    const duplicate = await tx.teacherProfile.findFirst({
      where: {
        schoolId,
        employeeNo: { equals: profile.employeeNo, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new CustomError(
        'A teacher with this employee number already exists in this school',
        409,
      );
    }
  }

  if (kind === 'STUDENT' && profile?.admissionNo) {
    const duplicate = await tx.studentProfile.findFirst({
      where: {
        schoolId,
        admissionNo: { equals: profile.admissionNo, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new CustomError(
        'A student with this admission number already exists in this school',
        409,
      );
    }
  }

  if (kind === 'STUDENT' && profile?.rollNo) {
    const duplicate = await tx.studentProfile.findFirst({
      where: {
        schoolId,
        rollNo: { equals: profile.rollNo, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new CustomError('A student with this roll number already exists in this school', 409);
    }
  }
};

const uniqueConstraintMessage = (error) => {
  const target = JSON.stringify(error?.meta?.target ?? '').toLowerCase();
  if (target.includes('employee_no') || target.includes('employeeno')) {
    return 'A teacher with this employee number already exists in this school';
  }
  if (target.includes('admission_no') || target.includes('admissionno')) {
    return 'A student with this admission number already exists in this school';
  }
  if (target.includes('roll_no') || target.includes('rollno')) {
    return 'A student with this roll number already exists in this school';
  }
  return 'A user with this email already exists';
};

export class SchoolUserInvitationService {
  static async listSchoolUsers(schoolId, { page = 1, limit = 20, search, kind, status } = {}) {
    const school = await prisma.school.findUnique({
      where: { id: schoolId },
      select: { id: true },
    });
    if (!school) throw new CustomError('School not found', 404);

    const where = {
      schoolId,
      ...(kind ? { kind } : {}),
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { normalizedEmail: { contains: normalizeInvitedUserEmail(search) } },
              { username: { contains: search, mode: 'insensitive' } },
              {
                studentProfile: { is: { admissionNo: { contains: search, mode: 'insensitive' } } },
              },
              {
                studentProfile: { is: { studentCode: { contains: search, mode: 'insensitive' } } },
              },
            ],
          }
        : {}),
    };
    const skip = (page - 1) * limit;
    const [users, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: schoolUserSelect,
      }),
      prisma.user.count({ where }),
    ]);

    return {
      items: users.map(toSchoolUser),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasNext: skip + users.length < total,
        hasPrevious: page > 1,
      },
    };
  }

  static async inviteSchoolUser({
    schoolId,
    user,
    actorUserId,
    idempotencyKey: rawIdempotencyKey,
    allowedKinds,
    auditSource,
    credentialDelivery = queueSchoolUserCredentialDelivery,
  }) {
    const idempotencyKey = normalizeIdempotencyKey(rawIdempotencyKey);
    if (!idempotencyKey || idempotencyKey.length > 160) {
      throw new CustomError('A valid Idempotency-Key header is required', 400);
    }
    if (!actorUserId) throw new CustomError('Invitation actor is required', 403);
    if (!Array.isArray(allowedKinds) || !allowedKinds.includes(user.kind)) {
      throw new CustomError('You may not invite this user kind', 403);
    }
    if (typeof credentialDelivery !== 'function') {
      throw new CustomError('Credential delivery is not configured', 500);
    }

    const invitedUser = {
      fullName: normalizeInvitedUserName(user.fullName),
      email: normalizeInvitedUserEmail(user.email),
      kind: user.kind,
      profile: normalizeInvitedUserProfile(user.kind, user.profile),
    };
    const roleSlug = roleSlugForInvitedUserKind(invitedUser.kind);
    if (!roleSlug) throw new CustomError('Unsupported invited user kind', 400);

    const requestHash = hashSchoolUserInvitationRequest({ schoolId, user: invitedUser });
    const existingRequest = await getInvitationRequest(actorUserId, idempotencyKey);
    if (existingRequest) {
      assertInvitationRequestMatches(existingRequest, requestHash);
      return toSchoolUserInvitationResult(existingRequest, true);
    }

    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = hashPassword(temporaryPassword);
    let created;

    try {
      created = await prisma.$transaction(async (tx) => {
        const school = await tx.school.findUnique({
          where: { id: schoolId },
          select: { id: true, status: true },
        });
        assertSchoolCanReceiveInvitations(school);

        const role = await tx.role.findUnique({
          where: { schoolId_slug: { schoolId, slug: roleSlug } },
          select: { id: true },
        });
        if (!role) {
          throw new CustomError(`The ${roleSlug} role is not configured for this school`, 409);
        }

        const duplicate = await tx.user.findFirst({
          where: { normalizedEmail: invitedUser.email },
          select: { id: true },
        });
        if (duplicate) {
          throw new CustomError('A user with this email already exists', 409);
        }
        await assertProfileIdentifiersAvailable(
          tx,
          schoolId,
          invitedUser.kind,
          invitedUser.profile,
        );

        const now = new Date();
        const userRecord = await tx.user.create({
          data: {
            schoolId,
            kind: invitedUser.kind,
            fullName: invitedUser.fullName,
            email: invitedUser.email,
            normalizedEmail: invitedUser.email,
            passwordHash,
            status: 'INVITED',
            mustChangePassword: true,
            invitedAt: now,
            roles: { create: { roleId: role.id } },
            ...profileCreateForUser({ schoolId, ...invitedUser }),
          },
          select: schoolUserSelect,
        });
        const publicUser = toSchoolUser(userRecord);

        const invitationRequest = await tx.schoolUserInvitationRequest.create({
          data: {
            actorUserId,
            schoolId,
            invitedUserId: userRecord.id,
            idempotencyKey,
            requestHash,
          },
          select: { id: true },
        });

        await tx.auditLog.create({
          data: {
            schoolId,
            actorUserId,
            action: 'CREATE',
            entityType: 'SchoolUserInvitation',
            entityId: userRecord.id,
            after: {
              id: publicUser.id,
              schoolId: publicUser.schoolId,
              fullName: publicUser.fullName,
              email: publicUser.email,
              kind: publicUser.kind,
              status: publicUser.status,
              mustChangePassword: publicUser.mustChangePassword,
              invitedAt: publicUser.invitedAt,
              roleSlug,
              profile: publicUser.profile,
            },
            metadata: { source: auditSource },
          },
        });

        return {
          invitationRequestId: invitationRequest.id,
          user: publicUser,
        };
      });
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;

      const replayRequest = await getInvitationRequest(actorUserId, idempotencyKey);
      if (replayRequest) {
        assertInvitationRequestMatches(replayRequest, requestHash);
        return toSchoolUserInvitationResult(replayRequest, true);
      }
      throw new CustomError(uniqueConstraintMessage(error), 409);
    }

    let deliveryState = 'PENDING';
    try {
      const deliveryResult = await credentialDelivery({
        deliveryId: created.invitationRequestId,
        email: invitedUser.email,
        fullName: invitedUser.fullName,
        kind: invitedUser.kind,
        temporaryPassword,
      });
      if (deliveryResult?.state === 'QUEUED' || deliveryResult?.state === 'FAILED') {
        deliveryState = deliveryResult.state;
      }
    } catch {
      deliveryState = 'FAILED';
    }

    await prisma.schoolUserInvitationRequest.update({
      where: { id: created.invitationRequestId },
      data: {
        deliveryState,
        deliveryAttemptedAt: new Date(),
      },
    });

    return {
      user: created.user,
      credentialDelivery: {
        channel: 'EMAIL',
        state: deliveryState,
      },
      idempotentReplay: false,
    };
  }
}
