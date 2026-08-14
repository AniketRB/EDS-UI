import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import v1Routes from '@/routes/v1/index.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', v1Routes);

const password = 'Work-Update-Privacy7!';
let platformAdmin;
let schoolA;
let schoolB;
let teacherA;
let teacherA2;
let principalA;
let principalB;
let teacherAgent;
let teacherA2Agent;
let principalAgent;
let principalBAgent;
let privateUpdate;
let sharedUpdate;

const createTenantUser = async ({ schoolId, kind, label }) => {
  const roleSlug = kind === 'PRINCIPAL' ? 'principal' : 'teacher';
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug } },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@work-updates.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      email,
      normalizedEmail: email,
      passwordHash: hashPassword(password),
      status: 'ACTIVE',
      roles: { create: { roleId: role.id } },
      ...(kind === 'PRINCIPAL'
        ? { adminProfile: { create: { schoolId, kind } } }
        : { teacherProfile: { create: { schoolId } } }),
    },
  });
};

const login = async (user) => {
  const agent = request.agent(app);
  const response = await agent.post('/api/v1/auth/login').send({
    email: user.email,
    password,
    schoolId: user.schoolId,
  });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return agent;
};

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  platformAdmin = await prisma.user.findFirst({ where: { kind: 'SYSTEM_ADMIN', schoolId: null } });
  assert.ok(platformAdmin);
  const suffix = `${Date.now()} ${crypto.randomUUID().slice(0, 8)}`;
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Work Update School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Work Update School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  [teacherA, teacherA2, principalA, principalB] = await Promise.all([
    createTenantUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Private Teacher A' }),
    createTenantUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Other Teacher A' }),
    createTenantUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Work Principal A' }),
    createTenantUser({ schoolId: schoolB.id, kind: 'PRINCIPAL', label: 'Work Principal B' }),
  ]);
  [teacherAgent, teacherA2Agent, principalAgent, principalBAgent] = await Promise.all([
    login(teacherA),
    login(teacherA2),
    login(principalA),
    login(principalB),
  ]);
});

after(async () => {
  await prisma.$disconnect();
});

test('teacher work updates are private by default and administrators see shared rows only', async () => {
  await request(app).get('/api/v1/school/work-updates').expect(401);
  const privateText = `Private planning detail ${crypto.randomUUID()}`;
  const sharedText = `Shared weekly update ${crypto.randomUUID()}`;
  privateUpdate = (
    await teacherAgent
      .post('/api/v1/school/work-updates')
      .send({ workUpdate: { text: privateText } })
      .expect(201)
  ).body.data;
  sharedUpdate = (
    await teacherAgent
      .post('/api/v1/school/work-updates')
      .send({ workUpdate: { text: sharedText, sharedWithAdmin: true } })
      .expect(201)
  ).body.data;
  assert.equal(privateUpdate.private, true);
  assert.equal(privateUpdate.sharedWithAdmin, false);
  assert.equal(sharedUpdate.private, false);

  const own = await teacherAgent.get('/api/v1/school/work-updates').expect(200);
  assert.equal(own.body.data.visibility, 'OWN');
  assert.equal(own.body.data.pagination.total, 2);
  assert.equal(JSON.stringify(own.body).includes(privateText), true);

  const admin = await principalAgent.get('/api/v1/school/work-updates').expect(200);
  assert.equal(admin.body.data.visibility, 'SHARED_ONLY');
  assert.equal(admin.body.data.pagination.total, 1);
  assert.equal(admin.body.data.items[0].id, sharedUpdate.id);
  assert.equal(JSON.stringify(admin.body).includes(privateText), false);
  assert.equal(JSON.stringify(admin.body).includes('pagination'), true);

  const otherSchool = await principalBAgent.get('/api/v1/school/work-updates').expect(200);
  assert.equal(otherSchool.body.data.pagination.total, 0);
  assert.equal(JSON.stringify(otherSchool.body).includes(sharedText), false);
});

test('teacher ownership is enforced and explicit sharing changes only the shared projection', async () => {
  await principalAgent
    .post('/api/v1/school/work-updates')
    .send({ workUpdate: { text: 'An administrator cannot create a teacher work log.' } })
    .expect(403);
  await teacherA2Agent
    .patch(`/api/v1/school/work-updates/${privateUpdate.id}`)
    .send({ workUpdate: { sharedWithAdmin: true } })
    .expect(404);

  const updated = await teacherAgent
    .patch(`/api/v1/school/work-updates/${privateUpdate.id}`)
    .send({ workUpdate: { sharedWithAdmin: true, completed: false } })
    .expect(200);
  assert.equal(updated.body.data.private, false);
  assert.equal(updated.body.data.sharedWithAdmin, true);
  assert.equal(updated.body.data.completed, false);

  const admin = await principalAgent
    .get('/api/v1/school/work-updates')
    .query({ teacherName: 'Private Teacher', from: '2026-01-01T00:00:00.000Z' })
    .expect(200);
  assert.equal(admin.body.data.pagination.total, 2);
  await principalAgent.get('/api/v1/school/work-updates').query({ completed: false }).expect(400);
  await principalAgent.delete(`/api/v1/school/work-updates/${privateUpdate.id}`).expect(404);
});

test('work update audits never copy private or shared text', async () => {
  const audits = await prisma.auditLog.findMany({
    where: { schoolId: schoolA.id, entityType: 'WorkUpdate' },
  });
  assert.equal(audits.length, 3);
  const serialized = JSON.stringify(audits);
  assert.equal(serialized.includes(privateUpdate.text), false);
  assert.equal(serialized.includes(sharedUpdate.text), false);
  assert.doesNotMatch(serialized, /password|token|requestBody/i);
});
