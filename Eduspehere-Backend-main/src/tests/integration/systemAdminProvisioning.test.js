import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import { digestRefreshToken } from '@/domain/identity/refreshToken.js';
import authRoutes from '@/routes/v1/auth.routes.js';
import onboardingRoutes from '@/routes/v1/onboarding.routes.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
const credentialDeliveries = [];
let credentialDeliveryShouldFail = false;

app.locals.schoolUserCredentialDelivery = async (delivery) => {
  credentialDeliveries.push(delivery);
  if (credentialDeliveryShouldFail) throw new Error('Injected credential delivery failure');
  return { state: 'QUEUED' };
};
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/onboarding', onboardingRoutes);

const systemAdmin = {
  email: process.env.SEED_SYSTEM_ADMIN_EMAIL || 'system.admin@edusphere.local',
  password: process.env.SEED_SYSTEM_ADMIN_PASSWORD,
};

const cookieNamed = (response, name) =>
  response.headers['set-cookie']?.find((cookie) => cookie.startsWith(`${name}=`))?.split(';')[0];

const cookieValue = (cookie) => decodeURIComponent(cookie.slice(cookie.indexOf('=') + 1));

let agent;
let loginResponse;

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  assert.ok(systemAdmin.password, 'SEED_SYSTEM_ADMIN_PASSWORD is required');
  agent = request.agent(app);
  loginResponse = await agent.post('/api/v1/auth/login').send({
    email: systemAdmin.email.toUpperCase(),
    password: systemAdmin.password,
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('public registration is unavailable and unauthenticated provisioning is rejected', async () => {
  await request(app).post('/api/v1/auth/register').send({ kind: 'SYSTEM_ADMIN' }).expect(404);
  await request(app)
    .post('/api/v1/onboarding/schools')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ school: { name: 'Unauthorized School' } })
    .expect(401);
});

test('seeded SystemAdmin login uses secure response and server session', async () => {
  assert.equal(loginResponse.status, 200);
  assert.equal(loginResponse.body.success, true);
  assert.equal(loginResponse.body.data.payload.kind, 'SYSTEM_ADMIN');
  assert.equal(typeof loginResponse.body.data.accessToken, 'string');
  assert.equal(loginResponse.body.data.refreshToken, undefined);
  assert.match(cookieNamed(loginResponse, 'accessToken'), /^accessToken=/);
  assert.match(cookieNamed(loginResponse, 'refreshToken'), /^refreshToken=/);

  const sessions = await prisma.userSession.count({
    where: { userId: loginResponse.body.data.payload.userId, revokedAt: null },
  });
  assert.ok(sessions >= 1);
});

test('minimal school creation is idempotent and creates no invented academic year', async () => {
  const idempotencyKey = crypto.randomUUID();
  const name = `Integration School ${Date.now()}`;

  await agent.post('/api/v1/onboarding/schools').send({ school: { name } }).expect(400);

  const created = await agent
    .post('/api/v1/onboarding/schools')
    .set('Idempotency-Key', idempotencyKey)
    .send({ school: { name } })
    .expect(201);

  assert.equal(created.body.data.school.name, name);
  assert.match(created.body.data.school.slug, /^integration-school-/);
  assert.match(created.body.data.school.code, /^SCH-/);
  assert.ok(created.body.data.setupProgress.percent > 0);
  assert.ok(created.body.data.setupProgress.percent < 100);

  const schoolId = created.body.data.school.id;
  assert.equal(await prisma.academicYear.count({ where: { schoolId } }), 0);

  const replay = await agent
    .post('/api/v1/onboarding/schools')
    .set('Idempotency-Key', idempotencyKey)
    .send({ school: { name } })
    .expect(201);
  assert.equal(replay.body.data.school.id, schoolId);
  assert.equal(replay.body.data.idempotentReplay, true);

  await agent
    .post('/api/v1/onboarding/schools')
    .set('Idempotency-Key', idempotencyKey)
    .send({ school: { name: `${name} Changed` } })
    .expect(409);

  const list = await agent
    .get('/api/v1/onboarding/schools')
    .query({ search: name, page: 1, limit: 10 })
    .expect(200);
  assert.equal(
    list.body.data.items.some((school) => school.id === schoolId),
    true,
  );
  assert.equal(list.body.data.pagination.page, 1);

  const profile = await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}`)
    .send({ school: { board: 'CBSE', contactEmail: 'office@integration.school' } })
    .expect(200);
  assert.equal(profile.body.data.school.board, 'CBSE');

  const suspended = await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/status`)
    .send({ status: 'SUSPENDED' })
    .expect(200);
  assert.equal(suspended.body.data.school.status, 'SUSPENDED');

  const reactivated = await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/status`)
    .send({ status: 'ACTIVE' })
    .expect(200);
  assert.equal(reactivated.body.data.school.status, 'ACTIVE');

  const auditCount = await prisma.auditLog.count({ where: { schoolId } });
  assert.ok(auditCount >= 4);
});

test('an invited user must replace the temporary password without exposing credentials', async () => {
  const email = `password-change-${crypto.randomUUID()}@edusphere.local`;
  const temporaryPassword = 'Temporary-Password1!';
  const replacementPassword = 'Replacement-Password2!';
  const user = await prisma.user.create({
    data: {
      kind: 'SYSTEM_ADMIN',
      email,
      normalizedEmail: email,
      fullName: 'Password Change Test',
      passwordHash: hashPassword(temporaryPassword),
      status: 'INVITED',
      mustChangePassword: true,
      invitedAt: new Date(),
    },
  });
  const invitedAgent = request.agent(app);
  const login = await invitedAgent
    .post('/api/v1/auth/login')
    .send({ email, password: temporaryPassword })
    .expect(200);
  assert.equal(login.body.data.payload.mustChangePassword, true);

  await invitedAgent.get('/api/v1/onboarding/schools').expect(403);

  const changed = await invitedAgent
    .post('/api/v1/auth/change-password')
    .send({ currentPassword: temporaryPassword, newPassword: replacementPassword })
    .expect(200);
  assert.deepEqual(changed.body.data, { passwordChanged: true });
  assert.equal(JSON.stringify(changed.body).includes(temporaryPassword), false);
  assert.equal(JSON.stringify(changed.body).includes(replacementPassword), false);

  await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: temporaryPassword })
    .expect(401);
  const replacementLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: replacementPassword })
    .expect(200);
  assert.equal(replacementLogin.body.data.payload.mustChangePassword, false);

  const stored = await prisma.user.findUnique({ where: { id: user.id } });
  assert.equal(stored.status, 'ACTIVE');
  assert.equal(stored.mustChangePassword, false);
});

test('SystemAdmin can idempotently invite and safely list school administrators', async () => {
  const schoolName = `Invitation School ${Date.now()}`;
  const schoolResponse = await agent
    .post('/api/v1/onboarding/schools')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ school: { name: schoolName } })
    .expect(201);
  const schoolId = schoolResponse.body.data.school.id;
  const idempotencyKey = crypto.randomUUID();
  const email = `Principal.${Date.now()}@School.EDU`;
  const deliveryCountBefore = credentialDeliveries.length;

  await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/users`)
    .send({ user: { fullName: 'Priya Sharma', email, kind: 'PRINCIPAL' } })
    .expect(400);
  await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/users`)
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ user: { fullName: 'Teacher One', email: 'teacher@school.edu', kind: 'TEACHER' } })
    .expect(400);

  const invited = await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/users`)
    .set('Idempotency-Key', idempotencyKey)
    .send({ user: { fullName: '  Priya   Sharma  ', email, kind: 'PRINCIPAL' } })
    .expect(201);

  assert.equal(invited.body.data.user.fullName, 'Priya Sharma');
  assert.equal(invited.body.data.user.email, email.toLowerCase());
  assert.equal(invited.body.data.user.kind, 'PRINCIPAL');
  assert.equal(invited.body.data.user.status, 'INVITED');
  assert.equal(invited.body.data.user.mustChangePassword, true);
  assert.equal(invited.body.data.user.roles[0].slug, 'principal');
  assert.deepEqual(invited.body.data.credentialDelivery, { channel: 'EMAIL', state: 'QUEUED' });
  assert.equal(invited.body.data.idempotentReplay, false);
  assert.doesNotMatch(
    JSON.stringify(invited.body),
    /passwordHash|temporaryPassword|normalizedEmail/i,
  );
  assert.equal(credentialDeliveries.length, deliveryCountBefore + 1);

  const capturedDelivery = credentialDeliveries.at(-1);
  assert.equal(capturedDelivery.email, email.toLowerCase());
  assert.match(capturedDelivery.temporaryPassword, /[A-Z]/);
  assert.match(capturedDelivery.temporaryPassword, /[a-z]/);
  assert.match(capturedDelivery.temporaryPassword, /[0-9]/);
  assert.match(capturedDelivery.temporaryPassword, /[!@#$%^&*_-]/);

  const storedUser = await prisma.user.findUnique({
    where: { id: invited.body.data.user.id },
    include: { roles: { include: { role: true } }, adminProfile: true },
  });
  assert.equal(storedUser.normalizedEmail, email.toLowerCase());
  assert.equal(storedUser.status, 'INVITED');
  assert.equal(storedUser.mustChangePassword, true);
  assert.ok(storedUser.invitedAt);
  assert.equal(storedUser.roles[0].role.slug, 'principal');
  assert.equal(storedUser.adminProfile.kind, 'PRINCIPAL');
  assert.equal(
    bcrypt.compareSync(capturedDelivery.temporaryPassword, storedUser.passwordHash),
    true,
  );

  const replay = await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/users`)
    .set('Idempotency-Key', idempotencyKey)
    .send({ user: { fullName: 'Priya Sharma', email: email.toLowerCase(), kind: 'PRINCIPAL' } })
    .expect(201);
  assert.equal(replay.body.data.user.id, storedUser.id);
  assert.equal(replay.body.data.idempotentReplay, true);
  assert.equal(replay.body.data.credentialDelivery.state, 'QUEUED');
  assert.equal(credentialDeliveries.length, deliveryCountBefore + 1);

  await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/users`)
    .set('Idempotency-Key', idempotencyKey)
    .send({
      user: {
        fullName: 'Different User',
        email: 'different@school.edu',
        kind: 'SCHOOL_ADMIN',
      },
    })
    .expect(409);
  await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/users`)
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ user: { fullName: 'Duplicate User', email, kind: 'PRINCIPAL' } })
    .expect(409);

  const list = await agent
    .get(`/api/v1/onboarding/schools/${schoolId}/users`)
    .query({
      page: 1,
      limit: 10,
      search: 'PRIYA',
      kind: 'PRINCIPAL',
      status: 'INVITED',
    })
    .expect(200);
  assert.equal(list.body.data.items.length, 1);
  assert.equal(list.body.data.items[0].id, storedUser.id);
  assert.equal(list.body.data.pagination.total, 1);
  assert.doesNotMatch(JSON.stringify(list.body), /passwordHash|temporaryPassword|normalizedEmail/i);

  const audit = await prisma.auditLog.findFirst({
    where: {
      schoolId,
      actorUserId: loginResponse.body.data.payload.userId,
      entityType: 'SchoolUserInvitation',
      entityId: storedUser.id,
    },
  });
  assert.ok(audit);
});

test('credential delivery failure is persisted without rolling back the invitation', async () => {
  const schoolResponse = await agent
    .post('/api/v1/onboarding/schools')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ school: { name: `Delivery Failure School ${Date.now()}` } })
    .expect(201);
  credentialDeliveryShouldFail = true;

  try {
    const response = await agent
      .post(`/api/v1/onboarding/schools/${schoolResponse.body.data.school.id}/users`)
      .set('Idempotency-Key', crypto.randomUUID())
      .send({
        user: {
          fullName: 'School Admin Failure',
          email: `admin.failure.${Date.now()}@school.edu`,
          kind: 'SCHOOL_ADMIN',
        },
      })
      .expect(201);

    assert.equal(response.body.data.user.status, 'INVITED');
    assert.equal(response.body.data.credentialDelivery.state, 'FAILED');
    const invitationRequest = await prisma.schoolUserInvitationRequest.findUnique({
      where: { invitedUserId: response.body.data.user.id },
    });
    assert.equal(invitationRequest.deliveryState, 'FAILED');
    assert.ok(invitationRequest.deliveryAttemptedAt);
  } finally {
    credentialDeliveryShouldFail = false;
  }
});

test('refresh rotation rejects replay and logout revokes the rotated session', async () => {
  const originalRefreshCookie = cookieNamed(loginResponse, 'refreshToken');
  const refreshed = await request(app)
    .post('/api/v1/auth/refresh-token')
    .set('Cookie', originalRefreshCookie)
    .send({})
    .expect(200);

  assert.equal(refreshed.body.data.refreshToken, undefined);
  const rotatedRefreshCookie = cookieNamed(refreshed, 'refreshToken');
  const rotatedAccessCookie = cookieNamed(refreshed, 'accessToken');
  assert.ok(rotatedRefreshCookie);
  assert.ok(rotatedAccessCookie);
  assert.notEqual(rotatedRefreshCookie, originalRefreshCookie);

  const session = await prisma.userSession.findUnique({
    where: { id: refreshed.body.data.payload.sessionId },
  });
  assert.notEqual(digestRefreshToken(cookieValue(originalRefreshCookie)), session.refreshHash);
  assert.equal(digestRefreshToken(cookieValue(rotatedRefreshCookie)), session.refreshHash);

  await request(app)
    .post('/api/v1/auth/refresh-token')
    .set('Cookie', originalRefreshCookie)
    .send({})
    .expect(401);

  await request(app)
    .post('/api/v1/auth/logout')
    .set('Cookie', [rotatedAccessCookie, rotatedRefreshCookie])
    .send({})
    .expect(200);

  await request(app)
    .post('/api/v1/auth/refresh-token')
    .set('Cookie', rotatedRefreshCookie)
    .send({})
    .expect(401);
});
