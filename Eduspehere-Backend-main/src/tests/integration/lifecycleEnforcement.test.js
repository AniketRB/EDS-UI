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
app.use('/api/v1/onboarding', onboardingRoutes);
app.use('/api/v1/school', schoolRoutes);

const actorPassword = 'Lifecycle-Password1!';
const replacementPassword = 'Lifecycle-Replacement2!';

let platformAdmin;
let platformToken;
let activationResponse;
let schoolA;
let schoolB;
let schoolC;
let principalA;
let principalB;
let archivedSchoolPrincipal;
let invitedUser;
let inactiveUser;
let lockedUser;
let archivedUser;
let principalAAgent;
let principalALogin;
let principalBAgent;
let principalBLogin;

const createSchool = async (name) =>
  (
    await OnboardingService.createSchoolTenant(
      { school: { name } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

const createTenantActor = async ({
  schoolId,
  label,
  status = 'ACTIVE',
  mustChangePassword = false,
}) => {
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: 'principal' } },
  });
  assert.ok(role);
  const emailLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const normalizedEmail = `${emailLabel}.${crypto.randomUUID()}@lifecycle.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId,
      kind: 'PRINCIPAL',
      fullName: label,
      email: normalizedEmail,
      normalizedEmail,
      passwordHash: hashPassword(actorPassword),
      status,
      mustChangePassword,
      invitedAt: status === 'INVITED' ? new Date() : null,
      roles: { create: { roleId: role.id } },
      adminProfile: { create: { schoolId, kind: 'PRINCIPAL' } },
    },
  });
};

const loginTenant = async (user, password = actorPassword) => {
  const agent = request.agent(app);
  const response = await agent.post('/api/v1/auth/login').send({
    email: user.email,
    password,
    schoolId: user.schoolId,
  });
  return { agent, response };
};

const updateSchoolStatus = (schoolId, status) =>
  request(app)
    .patch(`/api/v1/onboarding/schools/${schoolId}/status`)
    .set('Authorization', `Bearer ${platformToken}`)
    .send({ status });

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
  schoolA = await createSchool(`Lifecycle A ${suffix}`);
  schoolB = await createSchool(`Lifecycle B ${suffix}`);
  schoolC = await createSchool(`Lifecycle C ${suffix}`);

  principalA = await createTenantActor({ schoolId: schoolA.id, label: 'Lifecycle Principal A' });
  principalB = await createTenantActor({ schoolId: schoolB.id, label: 'Lifecycle Principal B' });
  archivedSchoolPrincipal = await createTenantActor({
    schoolId: schoolC.id,
    label: 'Archived School Principal',
  });
  invitedUser = await createTenantActor({
    schoolId: schoolB.id,
    label: 'First Login Invitation',
    status: 'INVITED',
    mustChangePassword: true,
  });
  inactiveUser = await createTenantActor({
    schoolId: schoolB.id,
    label: 'Inactive Lifecycle User',
    status: 'INACTIVE',
  });
  lockedUser = await createTenantActor({
    schoolId: schoolB.id,
    label: 'Locked Lifecycle User',
    status: 'LOCKED',
  });
  archivedUser = await createTenantActor({
    schoolId: schoolB.id,
    label: 'Archived Lifecycle User',
    status: 'ARCHIVED',
  });

  const platformSessionId = crypto.randomUUID();
  await prisma.userSession.create({
    data: {
      id: platformSessionId,
      userId: platformAdmin.id,
      refreshHash: crypto.createHash('sha256').update(crypto.randomUUID()).digest('hex'),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  platformToken = generateJwtToken(
    {
      id: platformAdmin.id,
      userId: platformAdmin.id,
      sessionId: platformSessionId,
      kind: 'SYSTEM_ADMIN',
      status: 'ACTIVE',
      schoolId: null,
    },
    TOKEN_TYPES.ACCESS,
  );

  activationResponse = await updateSchoolStatus(schoolA.id, 'ACTIVE');
  ({ agent: principalAAgent, response: principalALogin } = await loginTenant(principalA));
  ({ agent: principalBAgent, response: principalBLogin } = await loginTenant(principalB));
  assert.equal(principalALogin.status, 200, JSON.stringify(principalALogin.body));
  assert.equal(principalBLogin.status, 200, JSON.stringify(principalBLogin.body));
});

after(async () => {
  await prisma.$disconnect();
});

test('SystemAdmin suspension is strict, audited, tenant-scoped, and revokes existing sessions', async () => {
  assert.equal(activationResponse.status, 200, JSON.stringify(activationResponse.body));
  assert.equal(activationResponse.body.data.school.status, 'ACTIVE');
  await principalAAgent.get('/api/v1/school/context').expect(200);
  await principalBAgent.get('/api/v1/school/context').expect(200);

  await updateSchoolStatus(schoolA.id, 'ACTIVE').expect(409);
  await updateSchoolStatus(schoolA.id, 'TRIAL').expect(400);

  const suspended = await updateSchoolStatus(schoolA.id, 'SUSPENDED').expect(200);
  assert.equal(suspended.body.data.school.status, 'SUSPENDED');
  await updateSchoolStatus(schoolA.id, 'SUSPENDED').expect(409);

  const principalASessions = await prisma.userSession.findMany({
    where: { userId: principalA.id },
  });
  assert.equal(principalASessions.length > 0, true);
  assert.equal(
    principalASessions.every((session) => session.revokedAt !== null),
    true,
  );
  const principalBSession = await prisma.userSession.findUnique({
    where: { id: principalBLogin.body.data.payload.sessionId },
  });
  assert.equal(principalBSession.revokedAt, null);

  const suspendedAccess = await principalAAgent.get('/api/v1/school/context').expect(401);
  assert.equal(suspendedAccess.body.message, 'Token session is expired or revoked');
  await principalAAgent.post('/api/v1/auth/refresh-token').send({}).expect(401);
  const suspendedLogin = await request(app).post('/api/v1/auth/login').send({
    email: principalA.email,
    password: actorPassword,
    schoolSlug: schoolA.slug,
  });
  assert.equal(suspendedLogin.status, 403);
  assert.equal(suspendedLogin.body.message, 'School access is unavailable');

  await principalBAgent.get('/api/v1/school/context').expect(200);
  await principalBAgent.post('/api/v1/auth/refresh-token').send({}).expect(200);
  const schoolBRecord = await prisma.school.findUnique({ where: { id: schoolB.id } });
  assert.equal(schoolBRecord.status, 'TRIAL');

  const reactivated = await updateSchoolStatus(schoolA.id, 'ACTIVE').expect(200);
  assert.equal(reactivated.body.data.school.status, 'ACTIVE');
  await principalAAgent.get('/api/v1/school/context').expect(401);
  const replacementLogin = await loginTenant(principalA);
  assert.equal(
    replacementLogin.response.status,
    200,
    JSON.stringify(replacementLogin.response.body),
  );
  await replacementLogin.agent.get('/api/v1/school/context').expect(200);

  const statusAudits = await prisma.auditLog.findMany({
    where: { schoolId: schoolA.id, entityType: 'SchoolStatus' },
    orderBy: { createdAt: 'asc' },
  });
  assert.equal(statusAudits.length, 3);
  assert.deepEqual(
    statusAudits.map((audit) => [audit.before.status, audit.after.status]),
    [
      ['TRIAL', 'ACTIVE'],
      ['ACTIVE', 'SUSPENDED'],
      ['SUSPENDED', 'ACTIVE'],
    ],
  );
  assert.equal(statusAudits[1].metadata.source, 'system-admin-school-status');
  assert.equal(statusAudits[1].metadata.revokedSessionCount >= 1, true);
});

test('archived schools reject login, refresh, and protected access from canonical database state', async () => {
  const archivedSchoolLogin = await loginTenant(archivedSchoolPrincipal);
  assert.equal(
    archivedSchoolLogin.response.status,
    200,
    JSON.stringify(archivedSchoolLogin.response.body),
  );
  await archivedSchoolLogin.agent.get('/api/v1/school/context').expect(200);

  await prisma.school.update({
    where: { id: schoolC.id },
    data: { status: 'ARCHIVED' },
  });
  const archivedAccess = await archivedSchoolLogin.agent.get('/api/v1/school/context').expect(403);
  assert.equal(archivedAccess.body.message, 'School access is unavailable');
  const archivedRefresh = await archivedSchoolLogin.agent
    .post('/api/v1/auth/refresh-token')
    .send({})
    .expect(403);
  assert.equal(archivedRefresh.body.message, 'School access is unavailable');
  const archivedLogin = await request(app).post('/api/v1/auth/login').send({
    email: archivedSchoolPrincipal.email,
    password: actorPassword,
    schoolId: schoolC.id,
  });
  assert.equal(archivedLogin.status, 403);
  assert.equal(archivedLogin.body.message, 'School access is unavailable');

  const forgedToken = generateJwtToken(
    {
      ...archivedSchoolLogin.response.body.data.payload,
      status: 'ACTIVE',
      schoolStatus: 'ACTIVE',
    },
    TOKEN_TYPES.ACCESS,
  );
  const forgedAccess = await request(app)
    .get('/api/v1/school/context')
    .set('Authorization', `Bearer ${forgedToken}`)
    .expect(403);
  assert.equal(forgedAccess.body.message, 'School access is unavailable');
  await updateSchoolStatus(schoolC.id, 'ACTIVE').expect(409);
});

test('first-login invitation activates only after password replacement and inactive states stay blocked', async () => {
  const invitedLogin = await loginTenant(invitedUser);
  assert.equal(invitedLogin.response.status, 200, JSON.stringify(invitedLogin.response.body));
  assert.equal(invitedLogin.response.body.data.payload.status, 'INVITED');
  assert.equal(invitedLogin.response.body.data.payload.schoolStatus, 'TRIAL');
  assert.equal(invitedLogin.response.body.data.payload.mustChangePassword, true);
  await invitedLogin.agent.get('/api/v1/school/context').expect(403);
  await invitedLogin.agent
    .post('/api/v1/auth/change-password')
    .send({ currentPassword: actorPassword, newPassword: replacementPassword })
    .expect(200);
  const activatedInvitation = await invitedLogin.agent.get('/api/v1/school/context').expect(200);
  assert.equal(activatedInvitation.body.data.user.status, 'ACTIVE');
  assert.equal(activatedInvitation.body.data.user.mustChangePassword, false);

  for (const user of [inactiveUser, lockedUser, archivedUser]) {
    const blocked = await request(app).post('/api/v1/auth/login').send({
      email: user.email,
      password: actorPassword,
      schoolId: schoolB.id,
    });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.message, 'User account is not active');
  }

  await prisma.user.update({
    where: { id: principalB.id },
    data: { status: 'INACTIVE' },
  });
  const staleAccess = await principalBAgent.get('/api/v1/school/context').expect(403);
  assert.equal(staleAccess.body.message, 'User account is not active');
  const staleRefresh = await principalBAgent
    .post('/api/v1/auth/refresh-token')
    .send({})
    .expect(403);
  assert.equal(staleRefresh.body.message, 'User account is not active');

  const forgedActiveToken = generateJwtToken(
    {
      ...principalBLogin.body.data.payload,
      status: 'ACTIVE',
      schoolStatus: 'ACTIVE',
    },
    TOKEN_TYPES.ACCESS,
  );
  const forgedActiveAccess = await request(app)
    .get('/api/v1/school/context')
    .set('Authorization', `Bearer ${forgedActiveToken}`)
    .expect(403);
  assert.equal(forgedActiveAccess.body.message, 'User account is not active');
});
