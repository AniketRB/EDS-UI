import {
  DEMO_DATASET_SUMMARY,
  DEMO_DATASET_VERSION,
  DEMO_RESET_CONFIRMATION,
  buildDemoSchoolProfile,
  hasDemoResetSafetyMarkers,
  hashDemoSchoolOperation,
} from '@/domain/demo/demoSchoolDataset.js';
import { createSchoolIdentifiers } from '@/domain/tenant/schoolProvisioning.js';
import {
  generateTemporaryPassword,
  normalizeInvitedUserEmail,
} from '@/domain/identity/schoolUserInvitation.js';
import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { seedDemoSchoolDataset } from '@/services/v1/demoSchoolDataset.service.js';
import { createTenantDefaults, OnboardingService } from '@/services/v1/onboarding.service.js';
import { queueSchoolUserCredentialDelivery } from '@/services/v1/schoolUserCredentialDelivery.service.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const CREATE_ACTION = 'CREATE';
const RESET_ACTION = 'RESET';

const operationSelect = {
  id: true,
  actorUserId: true,
  schoolId: true,
  action: true,
  datasetVersion: true,
  idempotencyKey: true,
  requestHash: true,
  deliveryState: true,
  deliveryAttemptedAt: true,
  createdAt: true,
};

const normalizeIdempotencyKey = (value) => String(value ?? '').trim();

const assertIdempotencyKey = (rawValue) => {
  const value = normalizeIdempotencyKey(rawValue);
  if (!value || value.length > 160) {
    throw new CustomError('A valid Idempotency-Key header is required', 400);
  }
  return value;
};

const getPlatformActor = async (actor) => {
  const actorUserId = actor?.id ?? actor?.userId;
  if (!actorUserId || (actor?.kind ?? actor?.userType) !== 'SYSTEM_ADMIN') {
    throw new CustomError('SystemAdmin access is required', 403);
  }
  const canonical = await prisma.user.findFirst({
    where: {
      id: actorUserId,
      schoolId: null,
      kind: 'SYSTEM_ADMIN',
      status: 'ACTIVE',
    },
    select: { id: true, email: true },
  });
  if (!canonical) throw new CustomError('Active SystemAdmin access is required', 403);
  if (!canonical.email) {
    throw new CustomError('SystemAdmin email is required for safe credential delivery', 409);
  }
  return { id: canonical.id, email: normalizeInvitedUserEmail(canonical.email) };
};

const findOperation = (client, actorUserId, idempotencyKey) =>
  client.demoSchoolOperation.findUnique({
    where: { actorUserId_idempotencyKey: { actorUserId, idempotencyKey } },
    select: operationSelect,
  });

const assertOperationMatches = (operation, { action, requestHash }) => {
  if (
    operation.action !== action ||
    operation.datasetVersion !== DEMO_DATASET_VERSION ||
    operation.requestHash !== requestHash
  ) {
    throw new CustomError('Idempotency-Key was already used for another demo operation', 409);
  }
};

const demoSchoolData = ({ id, name, code, slug, contactEmail, now, createdAt = now }) => ({
  ...(id ? { id } : {}),
  name,
  code,
  slug,
  board: 'EduSphere Demo Board',
  type: 'Managed Demo School',
  category: 'Synthetic evaluation tenant',
  contactEmail,
  region: 'Demo Region',
  address: 'Synthetic campus data — not a real school',
  primaryColor: '#2563EB',
  secondaryColor: '#10B981',
  defaultLanguage: 'English',
  publicWallEnabled: true,
  isDemo: true,
  demoDatasetVersion: DEMO_DATASET_VERSION,
  demoProvisionedAt: now,
  status: 'TRIAL',
  timezone: 'Asia/Kolkata',
  profile: buildDemoSchoolProfile(),
  createdAt,
});

const createAudit = (tx, { schoolId, actorUserId, action }) =>
  tx.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action: action === CREATE_ACTION ? 'CREATE' : 'UPDATE',
      entityType: 'DemoSchoolDataset',
      entityId: schoolId,
      after: {
        isDemo: true,
        datasetVersion: DEMO_DATASET_VERSION,
        operation: action,
        summary: DEMO_DATASET_SUMMARY,
        credentialChannel: 'EMAIL',
      },
      metadata: { source: 'system-admin-managed-demo-school' },
    },
  });

const toResult = async (operation, actor, idempotentReplay) => {
  const [schoolDetail, principal] = await Promise.all([
    OnboardingService.getSchoolTenant(operation.schoolId, actor),
    prisma.user.findFirst({
      where: {
        schoolId: operation.schoolId,
        kind: 'PRINCIPAL',
        metadata: { path: ['demoDatasetVersion'], equals: DEMO_DATASET_VERSION },
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        status: true,
        mustChangePassword: true,
      },
    }),
  ]);
  if (!principal) throw new CustomError('Demo Principal account is unavailable', 409);
  return {
    ...schoolDetail,
    operation: operation.action,
    datasetVersion: DEMO_DATASET_VERSION,
    dataset: { ...DEMO_DATASET_SUMMARY },
    principalAccount: principal,
    credentialDelivery: {
      channel: 'EMAIL',
      state: operation.deliveryState,
      recipient: 'SYSTEM_ADMIN_EMAIL',
    },
    idempotentReplay,
  };
};

const deliverPrincipalCredential = async ({
  operationId,
  principal,
  recipientEmail,
  temporaryPassword,
  credentialDelivery,
}) => {
  let deliveryState = 'PENDING';
  try {
    const delivery = await credentialDelivery({
      deliveryId: operationId,
      email: principal.email,
      recipientEmail,
      fullName: principal.fullName,
      kind: 'PRINCIPAL',
      temporaryPassword,
    });
    if (['QUEUED', 'FAILED'].includes(delivery?.state)) deliveryState = delivery.state;
  } catch {
    deliveryState = 'FAILED';
  }
  return prisma.demoSchoolOperation.update({
    where: { id: operationId },
    data: { deliveryState, deliveryAttemptedAt: new Date() },
    select: operationSelect,
  });
};

const uniqueSchoolIdentifierConflict = (error) => {
  if (error?.code !== 'P2002') return false;
  const target = JSON.stringify(error?.meta?.target ?? '').toLowerCase();
  return target.includes('code') || target.includes('slug');
};

const clearDemoTenant = async (tx, schoolId) => {
  await tx.teacherNotice.deleteMany({ where: { schoolId } });
  await tx.quiz.deleteMany({ where: { schoolId } });
  await tx.resource.deleteMany({ where: { schoolId } });
  await tx.dropSubmission.deleteMany({ where: { schoolId } });
  await tx.dropCategory.deleteMany({ where: { schoolId } });
  await tx.observationTag.deleteMany({ where: { schoolId } });
  await tx.loginAttempt.deleteMany({ where: { schoolId } });
  await tx.auditLog.deleteMany({ where: { schoolId } });
  await tx.schoolUserInvitationRequest.deleteMany({ where: { schoolId } });
  await tx.schoolProvisioningRequest.deleteMany({ where: { schoolId } });
  await tx.school.delete({ where: { id: schoolId } });
};

export class DemoSchoolService {
  static async create(
    actor,
    rawIdempotencyKey,
    credentialDelivery = queueSchoolUserCredentialDelivery,
  ) {
    if (typeof credentialDelivery !== 'function') {
      throw new CustomError('Credential delivery is not configured', 500);
    }
    const platformActor = await getPlatformActor(actor);
    const idempotencyKey = assertIdempotencyKey(rawIdempotencyKey);
    const action = CREATE_ACTION;
    const requestHash = hashDemoSchoolOperation({ action });
    const existing = await findOperation(prisma, platformActor.id, idempotencyKey);
    if (existing) {
      assertOperationMatches(existing, { action, requestHash });
      return toResult(existing, actor, true);
    }

    const temporaryPassword = generateTemporaryPassword();
    const principalPasswordHash = hashPassword(temporaryPassword);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const identifiers = createSchoolIdentifiers('EduSphere Demo School');
      const now = new Date();
      const name = `EduSphere Demo School ${identifiers.code.slice(-6)}`;
      try {
        const created = await prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`demo-operation:${platformActor.id}:${idempotencyKey}`}, 0))`;
          const replay = await findOperation(tx, platformActor.id, idempotencyKey);
          if (replay) {
            assertOperationMatches(replay, { action, requestHash });
            return { operation: replay, principal: null, replay: true };
          }
          const school = await tx.school.create({
            data: demoSchoolData({
              name,
              code: identifiers.code,
              slug: identifiers.slug,
              contactEmail: platformActor.email,
              now,
            }),
            select: { id: true, slug: true },
          });
          await createTenantDefaults(tx, school.id);
          const dataset = await seedDemoSchoolDataset(tx, {
            schoolId: school.id,
            schoolSlug: school.slug,
            principalEmail: `principal@${school.slug}.demo.edusphere.local`,
            principalPasswordHash,
            now,
          });
          const operation = await tx.demoSchoolOperation.create({
            data: {
              actorUserId: platformActor.id,
              schoolId: school.id,
              action,
              datasetVersion: DEMO_DATASET_VERSION,
              idempotencyKey,
              requestHash,
            },
            select: operationSelect,
          });
          await createAudit(tx, { schoolId: school.id, actorUserId: platformActor.id, action });
          return { operation, principal: dataset.principal, replay: false };
        });
        if (created.replay) return toResult(created.operation, actor, true);
        const delivered = await deliverPrincipalCredential({
          operationId: created.operation.id,
          principal: created.principal,
          recipientEmail: platformActor.email,
          temporaryPassword,
          credentialDelivery,
        });
        return toResult(delivered, actor, false);
      } catch (error) {
        const replay = await findOperation(prisma, platformActor.id, idempotencyKey);
        if (replay) {
          assertOperationMatches(replay, { action, requestHash });
          return toResult(replay, actor, true);
        }
        if (uniqueSchoolIdentifierConflict(error) && attempt < 2) continue;
        throw error;
      }
    }
    throw new CustomError('Unable to allocate unique demo school identifiers', 409);
  }

  static async reset(
    schoolId,
    input,
    actor,
    rawIdempotencyKey,
    credentialDelivery = queueSchoolUserCredentialDelivery,
  ) {
    if (input?.confirmation !== DEMO_RESET_CONFIRMATION) {
      throw new CustomError('Explicit demo reset confirmation is required', 400);
    }
    if (typeof credentialDelivery !== 'function') {
      throw new CustomError('Credential delivery is not configured', 500);
    }
    const platformActor = await getPlatformActor(actor);
    const idempotencyKey = assertIdempotencyKey(rawIdempotencyKey);
    const action = RESET_ACTION;
    const requestHash = hashDemoSchoolOperation({ action, schoolId });
    const existing = await findOperation(prisma, platformActor.id, idempotencyKey);
    if (existing) {
      assertOperationMatches(existing, { action, requestHash });
      return toResult(existing, actor, true);
    }

    const temporaryPassword = generateTemporaryPassword();
    const principalPasswordHash = hashPassword(temporaryPassword);
    const reset = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`demo-operation:${platformActor.id}:${idempotencyKey}`}, 0))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`demo-reset:${schoolId}`}, 0))`;
      const replay = await findOperation(tx, platformActor.id, idempotencyKey);
      if (replay) {
        assertOperationMatches(replay, { action, requestHash });
        return { operation: replay, principal: null, replay: true };
      }
      await tx.$queryRaw`SELECT "id" FROM "schools" WHERE "id" = ${schoolId}::uuid FOR UPDATE`;
      const school = await tx.school.findUnique({
        where: { id: schoolId },
        select: {
          id: true,
          name: true,
          code: true,
          slug: true,
          isDemo: true,
          demoDatasetVersion: true,
          profile: true,
          createdAt: true,
        },
      });
      if (!school) throw new CustomError('School not found', 404);
      if (!hasDemoResetSafetyMarkers(school)) {
        throw new CustomError('Demo reset safety markers are incomplete', 409);
      }
      const now = new Date();
      await clearDemoTenant(tx, schoolId);
      await tx.school.create({
        data: demoSchoolData({
          id: school.id,
          name: school.name,
          code: school.code,
          slug: school.slug,
          contactEmail: platformActor.email,
          now,
          createdAt: school.createdAt,
        }),
      });
      await createTenantDefaults(tx, schoolId);
      const dataset = await seedDemoSchoolDataset(tx, {
        schoolId,
        schoolSlug: school.slug,
        principalEmail: `principal@${school.slug}.demo.edusphere.local`,
        principalPasswordHash,
        now,
      });
      const operation = await tx.demoSchoolOperation.create({
        data: {
          actorUserId: platformActor.id,
          schoolId,
          action,
          datasetVersion: DEMO_DATASET_VERSION,
          idempotencyKey,
          requestHash,
        },
        select: operationSelect,
      });
      await createAudit(tx, { schoolId, actorUserId: platformActor.id, action });
      return { operation, principal: dataset.principal, replay: false };
    });
    if (reset.replay) return toResult(reset.operation, actor, true);
    const delivered = await deliverPrincipalCredential({
      operationId: reset.operation.id,
      principal: reset.principal,
      recipientEmail: platformActor.email,
      temporaryPassword,
      credentialDelivery,
    });
    return toResult(delivered, actor, false);
  }
}
