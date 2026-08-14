import crypto from 'node:crypto';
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
import { schoolUserSelect, toSchoolUser } from '@/services/v1/schoolUserInvitation.service.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const MAX_IDEMPOTENCY_KEY_LENGTH = 160;
const SUPPORTED_BULK_KINDS = new Set(['TEACHER', 'STUDENT']);

const normalizeIdempotencyKey = (value) => String(value ?? '').trim();

const invitationRequestInclude = {
  invitedUser: { select: schoolUserSelect },
};

const profileCreateForUser = ({ schoolId, kind, profile }) =>
  kind === 'TEACHER'
    ? { teacherProfile: { create: { schoolId, ...(profile ?? {}) } } }
    : { studentProfile: { create: { schoolId, ...(profile ?? {}) } } };

const duplicateValue = (values) => {
  const seen = new Set();
  for (const value of values.filter(Boolean)) {
    if (seen.has(value)) return value;
    seen.add(value);
  }
  return null;
};

const assertNoDuplicateRows = (kind, users) => {
  const duplicateEmail = duplicateValue(users.map((user) => user.email));
  if (duplicateEmail) {
    throw new CustomError(`The CSV contains the email ${duplicateEmail} more than once`, 409);
  }

  if (kind === 'TEACHER') {
    const duplicateEmployeeNo = duplicateValue(users.map((user) => user.profile?.employeeNo));
    if (duplicateEmployeeNo) {
      throw new CustomError(
        `The CSV contains employee number ${duplicateEmployeeNo} more than once`,
        409,
      );
    }
    return;
  }

  const duplicateAdmissionNo = duplicateValue(users.map((user) => user.profile?.admissionNo));
  if (duplicateAdmissionNo) {
    throw new CustomError(
      `The CSV contains admission number ${duplicateAdmissionNo} more than once`,
      409,
    );
  }
  const duplicateRollNo = duplicateValue(users.map((user) => user.profile?.rollNo));
  if (duplicateRollNo) {
    throw new CustomError(`The CSV contains roll number ${duplicateRollNo} more than once`, 409);
  }
};

const normalizeBulkUsers = (kind, users) => {
  const normalized = users.map((user) => ({
    kind,
    fullName: normalizeInvitedUserName(user.fullName),
    email: normalizeInvitedUserEmail(user.email),
    profile: normalizeInvitedUserProfile(kind, user.profile),
  }));
  assertNoDuplicateRows(kind, normalized);
  return normalized;
};

const idempotencyPrefix = (idempotencyKey) =>
  `bulk:${crypto.createHash('sha256').update(idempotencyKey).digest('hex').slice(0, 48)}:`;

const rowIdempotencyKeys = (idempotencyKey, count) => {
  const prefix = idempotencyPrefix(idempotencyKey);
  return Array.from(
    { length: count },
    (_, index) => `${prefix}${String(index + 1).padStart(3, '0')}`,
  );
};

const validateIdempotencyKey = (rawIdempotencyKey) => {
  const idempotencyKey = normalizeIdempotencyKey(rawIdempotencyKey);
  if (!idempotencyKey || idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
    throw new CustomError('A valid Idempotency-Key header is required', 400);
  }
  return idempotencyKey;
};

const toReplayResult = (requests) => {
  const users = requests.map((request) => toSchoolUser(request.invitedUser));
  const deliveryStates = requests.map((request) => request.deliveryState);
  return {
    users,
    summary: {
      requested: users.length,
      created: 0,
      queued: deliveryStates.filter((state) => state === 'QUEUED').length,
      failed: deliveryStates.filter((state) => state === 'FAILED').length,
      pending: deliveryStates.filter((state) => state === 'PENDING').length,
    },
    idempotentReplay: true,
  };
};

const getExistingBatch = async ({ actorUserId, prefix }) =>
  prisma.schoolUserInvitationRequest.findMany({
    where: { actorUserId, idempotencyKey: { startsWith: prefix } },
    include: invitationRequestInclude,
    orderBy: { idempotencyKey: 'asc' },
  });

const replayIfPresent = async ({ actorUserId, schoolId, prefix, keys, users }) => {
  const existing = await getExistingBatch({ actorUserId, prefix });
  if (!existing.length) return null;
  if (existing.length !== users.length) {
    throw new CustomError('Idempotency-Key was already used for a different bulk import', 409);
  }

  for (let index = 0; index < existing.length; index += 1) {
    const request = existing[index];
    const requestHash = hashSchoolUserInvitationRequest({ schoolId, user: users[index] });
    if (
      request.schoolId !== schoolId ||
      request.idempotencyKey !== keys[index] ||
      request.requestHash !== requestHash
    ) {
      throw new CustomError('Idempotency-Key was already used for a different bulk import', 409);
    }
  }
  return toReplayResult(existing);
};

const assertExistingIdentifiersAvailable = async (tx, schoolId, kind, users) => {
  const emails = users.map((user) => user.email);
  const existingEmail = await tx.user.findFirst({
    where: { normalizedEmail: { in: emails } },
    select: { normalizedEmail: true },
  });
  if (existingEmail) {
    throw new CustomError(`A user with email ${existingEmail.normalizedEmail} already exists`, 409);
  }

  if (kind === 'TEACHER') {
    const employeeNos = users.map((user) => user.profile?.employeeNo).filter(Boolean);
    const existingTeacher = employeeNos.length
      ? await tx.teacherProfile.findFirst({
          where: { schoolId, employeeNo: { in: employeeNos } },
          select: { employeeNo: true },
        })
      : null;
    if (existingTeacher) {
      throw new CustomError(
        `A teacher with employee number ${existingTeacher.employeeNo} already exists in this school`,
        409,
      );
    }
    return;
  }

  const admissionNos = users.map((user) => user.profile?.admissionNo).filter(Boolean);
  const rollNos = users.map((user) => user.profile?.rollNo).filter(Boolean);
  const [existingAdmission, existingRoll] = await Promise.all([
    admissionNos.length
      ? tx.studentProfile.findFirst({
          where: { schoolId, admissionNo: { in: admissionNos } },
          select: { admissionNo: true },
        })
      : null,
    rollNos.length
      ? tx.studentProfile.findFirst({
          where: { schoolId, rollNo: { in: rollNos } },
          select: { rollNo: true },
        })
      : null,
  ]);
  if (existingAdmission) {
    throw new CustomError(
      `A student with admission number ${existingAdmission.admissionNo} already exists in this school`,
      409,
    );
  }
  if (existingRoll) {
    throw new CustomError(
      `A student with roll number ${existingRoll.rollNo} already exists in this school`,
      409,
    );
  }
};

const normalizeDeliveryState = (result) =>
  result?.state === 'QUEUED' || result?.state === 'FAILED' ? result.state : 'PENDING';

const deliverCredentials = async ({ created, credentialDelivery }) =>
  Promise.all(
    created.map(async (entry) => {
      let deliveryState = 'PENDING';
      try {
        deliveryState = normalizeDeliveryState(
          await credentialDelivery({
            deliveryId: entry.invitationRequestId,
            email: entry.invitedUser.email,
            fullName: entry.invitedUser.fullName,
            kind: entry.invitedUser.kind,
            temporaryPassword: entry.temporaryPassword,
          }),
        );
      } catch {
        deliveryState = 'FAILED';
      }
      await prisma.schoolUserInvitationRequest.update({
        where: { id: entry.invitationRequestId },
        data: { deliveryState, deliveryAttemptedAt: new Date() },
      });
      return deliveryState;
    }),
  );

const createBatch = async ({
  schoolId,
  actorUserId,
  kind,
  users,
  keys,
  preparedCredentials,
  auditSource,
}) =>
  prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`school-user-import:${schoolId}`}, 0))`;
      const school = await tx.school.findUnique({
        where: { id: schoolId },
        select: { id: true, status: true },
      });
      if (!school) throw new CustomError('School not found', 404);
      if (!['ACTIVE', 'TRIAL'].includes(school.status)) {
        throw new CustomError(
          'Users cannot be imported while the school is suspended or archived',
          409,
        );
      }

      const roleSlug = roleSlugForInvitedUserKind(kind);
      const role = await tx.role.findUnique({
        where: { schoolId_slug: { schoolId, slug: roleSlug } },
        select: { id: true },
      });
      if (!role)
        throw new CustomError(`The ${roleSlug} role is not configured for this school`, 409);
      await assertExistingIdentifiersAvailable(tx, schoolId, kind, users);

      const now = new Date();
      const created = [];
      for (let index = 0; index < users.length; index += 1) {
        const invitedUser = users[index];
        const userRecord = await tx.user.create({
          data: {
            schoolId,
            kind,
            fullName: invitedUser.fullName,
            email: invitedUser.email,
            normalizedEmail: invitedUser.email,
            passwordHash: preparedCredentials[index].passwordHash,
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
            idempotencyKey: keys[index],
            requestHash: hashSchoolUserInvitationRequest({ schoolId, user: invitedUser }),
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
              fullName: publicUser.fullName,
              email: publicUser.email,
              kind: publicUser.kind,
              status: publicUser.status,
              roleSlug,
              profile: publicUser.profile,
            },
            metadata: { source: auditSource, mode: 'CSV_BULK', row: index + 2 },
          },
        });
        created.push({
          invitationRequestId: invitationRequest.id,
          invitedUser,
          publicUser,
          temporaryPassword: preparedCredentials[index].temporaryPassword,
        });
      }

      await tx.auditLog.create({
        data: {
          schoolId,
          actorUserId,
          action: 'CREATE',
          entityType: 'SchoolUserBulkImport',
          after: { kind, createdCount: created.length },
          metadata: { source: auditSource, mode: 'CSV_BULK' },
        },
      });
      return created;
    },
    { timeout: 30_000 },
  );

export class SchoolUserBulkInvitationService {
  static async inviteSchoolUsers({
    schoolId,
    kind,
    users: rawUsers,
    actorUserId,
    allowedKinds,
    idempotencyKey: rawIdempotencyKey,
    credentialDelivery,
    auditSource = 'school-tenant-user-bulk-import',
  }) {
    if (!actorUserId) throw new CustomError('Invitation actor is required', 403);
    if (!SUPPORTED_BULK_KINDS.has(kind)) throw new CustomError('Unsupported bulk user kind', 400);
    if (!Array.isArray(allowedKinds) || !allowedKinds.includes(kind)) {
      throw new CustomError('You may not invite this user kind', 403);
    }
    if (typeof credentialDelivery !== 'function') {
      throw new CustomError('Credential delivery is not configured', 500);
    }

    const idempotencyKey = validateIdempotencyKey(rawIdempotencyKey);
    const users = normalizeBulkUsers(kind, rawUsers);
    const prefix = idempotencyPrefix(idempotencyKey);
    const keys = rowIdempotencyKeys(idempotencyKey, users.length);
    const replay = await replayIfPresent({ actorUserId, schoolId, prefix, keys, users });
    if (replay) return replay;

    const preparedCredentials = users.map(() => {
      const temporaryPassword = generateTemporaryPassword();
      return { temporaryPassword, passwordHash: hashPassword(temporaryPassword) };
    });

    let created;
    try {
      created = await createBatch({
        schoolId,
        actorUserId,
        kind,
        users,
        keys,
        preparedCredentials,
        auditSource,
      });
    } catch (error) {
      if (error?.code !== 'P2002') throw error;
      const concurrentReplay = await replayIfPresent({
        actorUserId,
        schoolId,
        prefix,
        keys,
        users,
      });
      if (concurrentReplay) return concurrentReplay;
      throw new CustomError(
        'The import conflicts with an existing school email or profile identifier; no rows were created',
        409,
      );
    }

    const deliveryStates = await deliverCredentials({ created, credentialDelivery });
    return {
      users: created.map((entry) => entry.publicUser),
      summary: {
        requested: users.length,
        created: users.length,
        queued: deliveryStates.filter((state) => state === 'QUEUED').length,
        failed: deliveryStates.filter((state) => state === 'FAILED').length,
        pending: deliveryStates.filter((state) => state === 'PENDING').length,
      },
      idempotentReplay: false,
    };
  }
}
