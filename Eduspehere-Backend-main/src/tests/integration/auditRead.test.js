import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import authRoutes from '@/routes/v1/auth.routes.js';
import onboardingRoutes from '@/routes/v1/onboarding.routes.js';
import schoolRoutes from '@/routes/v1/school.routes.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';
import { TOKEN_TYPES } from '@/utils/constants/app.constant.js';
import { generateJwtToken, hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/school', schoolRoutes);
app.use('/api/v1/onboarding', onboardingRoutes);

const actorPassword = 'Audit-Read-Password1!';

let platformAdmin;
let schoolA;
let schoolB;
let principal;
let schoolAdmin;
let principalAgent;
let schoolAdminAgent;
let schoolAdminLogin;
let principalSensitiveAuditId;
let schoolAdminAuditId;
let otherSchoolAuditId;
let crossTenantActorAuditId;

const createTenantActor = async ({ schoolId, kind, label }) => {
  const roleSlug = kind === 'PRINCIPAL' ? 'principal' : 'school-admin';
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug } },
  });
  assert.ok(role);
  const emailLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const normalizedEmail = `${emailLabel}.${crypto.randomUUID()}@audit-read.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      email: normalizedEmail,
      normalizedEmail,
      passwordHash: hashPassword(actorPassword),
      status: 'ACTIVE',
      mustChangePassword: false,
      roles: { create: { roleId: role.id } },
      adminProfile: { create: { schoolId, kind } },
    },
  });
};

const loginTenant = async (user) => {
  const agent = request.agent(app);
  const response = await agent.post('/api/v1/auth/login').send({
    email: user.email,
    password: actorPassword,
    schoolId: user.schoolId,
  });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return { agent, response };
};

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  platformAdmin = await prisma.user.findFirst({
    where: { kind: 'SYSTEM_ADMIN', schoolId: null },
  });
  assert.ok(platformAdmin, 'The isolated database must be seeded with a SystemAdmin');

  const suffix = `${Date.now()} ${crypto.randomUUID().slice(0, 8)}`;
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Audit Read A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Audit Read B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  principal = await createTenantActor({
    schoolId: schoolA.id,
    kind: 'PRINCIPAL',
    label: 'Audit Principal',
  });
  schoolAdmin = await createTenantActor({
    schoolId: schoolA.id,
    kind: 'SCHOOL_ADMIN',
    label: 'Audit School Admin',
  });
  ({ agent: principalAgent } = await loginTenant(principal));
  ({ agent: schoolAdminAgent, response: schoolAdminLogin } = await loginTenant(schoolAdmin));

  const principalSensitive = await prisma.auditLog.create({
    data: {
      schoolId: schoolA.id,
      actorUserId: principal.id,
      action: 'UPDATE',
      entityType: 'SecurityFixture',
      entityId: crypto.randomUUID(),
      before: { status: 'OLD' },
      after: {
        status: 'SAFE',
        passwordHash: 'credential-hash-never-visible',
        temporaryPassword: 'Temporary-Password1!',
        secretValue: 'generic-secret-never-visible',
        requestBody: { email: 'request-body-never-visible' },
        ipAddress: '192.0.2.99',
        deviceId: 'device-never-visible',
        sessionId: 'session-never-visible',
      },
      metadata: {
        source: 'audit-read-integration',
        request: { body: 'metadata-body-never-visible' },
        ipHash: 'ip-hash-never-visible',
      },
      createdAt: new Date('2026-07-11T10:00:00.000Z'),
    },
  });
  principalSensitiveAuditId = principalSensitive.id;

  const adminAudit = await prisma.auditLog.create({
    data: {
      schoolId: schoolA.id,
      actorUserId: schoolAdmin.id,
      action: 'UPDATE',
      entityType: 'SecurityFixture',
      entityId: crypto.randomUUID(),
      after: { status: 'ADMIN_SAFE', accessToken: 'admin-token-never-visible' },
      metadata: { source: 'audit-read-admin-fixture', sessionId: 'admin-session-never-visible' },
      createdAt: new Date('2026-07-10T10:00:00.000Z'),
    },
  });
  schoolAdminAuditId = adminAudit.id;

  await prisma.auditLog.createMany({
    data: [
      {
        schoolId: schoolA.id,
        actorUserId: principal.id,
        action: 'UPDATE',
        entityType: 'ConfigValue',
        entityId: crypto.randomUUID(),
        after: { key: 'smtp.password', value: 'secret-config-never-visible' },
        metadata: { source: 'audit-read-secret-config' },
        createdAt: new Date('2026-07-09T10:00:00.000Z'),
      },
      {
        schoolId: schoolA.id,
        actorUserId: principal.id,
        action: 'UPDATE',
        entityType: 'DropSubmission',
        entityId: crypto.randomUUID(),
        before: { text: 'anonymous-source-never-visible', status: 'REVIEWING' },
        after: {
          text: 'anonymous-source-never-visible',
          internalNotes: 'internal-drop-note-never-visible',
          addressedPublicNote: 'public note intentionally omitted from audit read',
          status: 'ADDRESSED',
          addressedAt: '2026-07-09T11:00:00.000Z',
        },
        metadata: { source: 'audit-read-drop-fixture', deviceId: 'drop-device-never-visible' },
        createdAt: new Date('2026-07-09T11:00:00.000Z'),
      },
      {
        schoolId: schoolA.id,
        actorUserId: principal.id,
        action: 'UPDATE',
        entityType: 'UserCredential',
        entityId: principal.id,
        after: { passwordHash: 'user-credential-hash-never-visible' },
        metadata: { source: 'audit-read-user-credential' },
        createdAt: new Date('2026-07-08T10:00:00.000Z'),
      },
    ],
  });

  const otherSchoolAudit = await prisma.auditLog.create({
    data: {
      schoolId: schoolB.id,
      actorUserId: platformAdmin.id,
      action: 'UPDATE',
      entityType: 'SecurityFixture',
      entityId: crypto.randomUUID(),
      after: { status: 'OTHER_SCHOOL' },
      metadata: { source: 'audit-read-other-school' },
      createdAt: new Date('2026-07-12T10:00:00.000Z'),
    },
  });
  otherSchoolAuditId = otherSchoolAudit.id;
  const crossTenantActorAudit = await prisma.auditLog.create({
    data: {
      schoolId: schoolB.id,
      actorUserId: schoolAdmin.id,
      action: 'VIEW',
      entityType: 'CrossTenantActorFixture',
      entityId: crypto.randomUUID(),
      after: { status: 'SAFE' },
      metadata: { source: 'audit-read-cross-tenant-actor' },
      createdAt: new Date('2026-07-12T11:00:00.000Z'),
    },
  });
  crossTenantActorAuditId = crossTenantActorAudit.id;
});

after(async () => {
  await prisma.$disconnect();
});

test('principal sees ordered school audit with strict filters and fully redacted details', async () => {
  await request(app).get('/api/v1/school/audit').expect(401);

  const response = await principalAgent
    .get('/api/v1/school/audit')
    .query({ page: 1, limit: 100 })
    .expect(200);
  assert.equal(response.body.data.visibility, 'SCHOOL');
  assert.equal(
    response.body.data.items.every((item) => item.schoolId === schoolA.id),
    true,
  );
  assert.equal(
    response.body.data.items.some((item) => item.id === otherSchoolAuditId),
    false,
  );
  for (let index = 1; index < response.body.data.items.length; index += 1) {
    const previous = response.body.data.items[index - 1];
    const current = response.body.data.items[index];
    assert.equal(new Date(previous.createdAt) >= new Date(current.createdAt), true);
  }

  const principalFixture = response.body.data.items.find(
    (item) => item.id === principalSensitiveAuditId,
  );
  assert.ok(principalFixture);
  const detail = await principalAgent
    .get(`/api/v1/school/audit/${principalSensitiveAuditId}`)
    .expect(200);
  assert.equal(detail.body.data.visibility, 'SCHOOL');
  assert.deepEqual(detail.body.data.item, principalFixture);
  await principalAgent.get(`/api/v1/school/audit/${otherSchoolAuditId}`).expect(404);
  assert.deepEqual(principalFixture.after, { status: 'SAFE' });
  assert.deepEqual(principalFixture.metadata, { source: 'audit-read-integration' });
  const configFixture = response.body.data.items.find((item) => item.entityType === 'ConfigValue');
  assert.deepEqual(configFixture.after, { key: 'smtp.password' });
  const dropFixture = response.body.data.items.find((item) => item.entityType === 'DropSubmission');
  assert.deepEqual(dropFixture.before, { status: 'REVIEWING' });
  assert.deepEqual(dropFixture.after, {
    status: 'ADDRESSED',
    addressedAt: '2026-07-09T11:00:00.000Z',
  });
  const credentialFixture = response.body.data.items.find(
    (item) => item.entityType === 'UserCredential',
  );
  assert.equal(credentialFixture.after, null);

  const serialized = JSON.stringify(response.body);
  for (const forbiddenValue of [
    'credential-hash-never-visible',
    'Temporary-Password1!',
    'generic-secret-never-visible',
    'request-body-never-visible',
    'metadata-body-never-visible',
    '192.0.2.99',
    'device-never-visible',
    'session-never-visible',
    'secret-config-never-visible',
    'anonymous-source-never-visible',
    'internal-drop-note-never-visible',
    'user-credential-hash-never-visible',
  ]) {
    assert.equal(serialized.includes(forbiddenValue), false);
  }

  const filtered = await principalAgent
    .get('/api/v1/school/audit')
    .query({
      action: 'UPDATE',
      entityType: 'securityfixture',
      from: '2026-07-10T00:00:00.000Z',
      to: '2026-07-11T23:59:59.999Z',
      page: 1,
      limit: 10,
    })
    .expect(200);
  assert.deepEqual(
    filtered.body.data.items.map((item) => item.id),
    [principalSensitiveAuditId, schoolAdminAuditId],
  );
  assert.equal(filtered.body.data.pagination.total, 2);

  await principalAgent.get('/api/v1/school/audit').query({ schoolId: schoolB.id }).expect(400);
  await principalAgent
    .get('/api/v1/school/audit')
    .query({ actorUserId: schoolAdmin.id })
    .expect(400);
  await principalAgent
    .get('/api/v1/school/audit')
    .query({ from: '2026-07-12T00:00:00.000Z', to: '2026-07-01T00:00:00.000Z' })
    .expect(400);
});

test('school admin receives only own rows and cannot infer school-wide counts with forged claims', async () => {
  const ownCount = await prisma.auditLog.count({
    where: { schoolId: schoolA.id, actorUserId: schoolAdmin.id },
  });
  const response = await schoolAdminAgent
    .get('/api/v1/school/audit')
    .query({ page: 1, limit: 100 })
    .expect(200);
  assert.equal(response.body.data.visibility, 'OWN');
  assert.equal(response.body.data.pagination.total, ownCount);
  assert.equal(response.body.data.items.length, ownCount);
  assert.equal(
    response.body.data.items.every((item) => item.actor.id === schoolAdmin.id),
    true,
  );
  assert.equal(
    response.body.data.items.some((item) => item.id === principalSensitiveAuditId),
    false,
  );
  const ownDetail = await schoolAdminAgent
    .get(`/api/v1/school/audit/${schoolAdminAuditId}`)
    .expect(200);
  assert.equal(ownDetail.body.data.visibility, 'OWN');
  assert.equal(ownDetail.body.data.item.id, schoolAdminAuditId);
  await schoolAdminAgent.get(`/api/v1/school/audit/${principalSensitiveAuditId}`).expect(404);

  const hiddenFilter = await schoolAdminAgent
    .get('/api/v1/school/audit')
    .query({ entityType: 'ConfigValue' })
    .expect(200);
  assert.equal(hiddenFilter.body.data.pagination.total, 0);
  assert.deepEqual(hiddenFilter.body.data.items, []);

  const forgedToken = generateJwtToken(
    {
      ...schoolAdminLogin.body.data.payload,
      schoolId: schoolB.id,
      permissions: [...schoolAdminLogin.body.data.payload.permissions, 'audit:view-school'],
    },
    TOKEN_TYPES.ACCESS,
  );
  const forgedResponse = await request(app)
    .get('/api/v1/school/audit')
    .set('Authorization', `Bearer ${forgedToken}`)
    .query({ page: 1, limit: 100 })
    .expect(200);
  assert.equal(forgedResponse.body.data.visibility, 'OWN');
  assert.equal(forgedResponse.body.data.pagination.total, ownCount);
  assert.equal(
    forgedResponse.body.data.items.every(
      (item) => item.schoolId === schoolA.id && item.actor.id === schoolAdmin.id,
    ),
    true,
  );
});

test('SystemAdmin reads only the selected school through the guarded onboarding route', async () => {
  const sessionId = crypto.randomUUID();
  await prisma.userSession.create({
    data: {
      id: sessionId,
      userId: platformAdmin.id,
      refreshHash: crypto.createHash('sha256').update(crypto.randomUUID()).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  const platformToken = generateJwtToken(
    {
      id: platformAdmin.id,
      userId: platformAdmin.id,
      sessionId,
      kind: 'SYSTEM_ADMIN',
      schoolId: null,
    },
    TOKEN_TYPES.ACCESS,
  );

  const schoolAResponse = await request(app)
    .get(`/api/v1/onboarding/schools/${schoolA.id}/audit`)
    .set('Authorization', `Bearer ${platformToken}`)
    .query({ page: 1, limit: 100 })
    .expect(200);
  assert.equal(schoolAResponse.body.data.visibility, 'SCHOOL');
  assert.equal(
    schoolAResponse.body.data.items.every((item) => item.schoolId === schoolA.id),
    true,
  );
  assert.equal(
    schoolAResponse.body.data.items.some((item) => item.id === otherSchoolAuditId),
    false,
  );

  const schoolBResponse = await request(app)
    .get(`/api/v1/onboarding/schools/${schoolB.id}/audit`)
    .set('Authorization', `Bearer ${platformToken}`)
    .query({ entityType: 'SecurityFixture' })
    .expect(200);
  assert.equal(schoolBResponse.body.data.pagination.total, 1);
  assert.equal(schoolBResponse.body.data.items[0].id, otherSchoolAuditId);

  const crossTenantActorResponse = await request(app)
    .get(`/api/v1/onboarding/schools/${schoolB.id}/audit`)
    .set('Authorization', `Bearer ${platformToken}`)
    .query({ entityType: 'CrossTenantActorFixture' })
    .expect(200);
  assert.equal(crossTenantActorResponse.body.data.items[0].id, crossTenantActorAuditId);
  assert.equal(crossTenantActorResponse.body.data.items[0].actor, null);

  await request(app)
    .get(`/api/v1/onboarding/schools/${crypto.randomUUID()}/audit`)
    .set('Authorization', `Bearer ${platformToken}`)
    .expect(404);

  await principalAgent
    .get(`/api/v1/onboarding/schools/${schoolB.id}/audit`)
    .query({ page: 1, limit: 20 })
    .expect(403);
});
