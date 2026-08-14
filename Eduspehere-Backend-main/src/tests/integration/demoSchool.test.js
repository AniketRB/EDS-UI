import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import {
  DEMO_DATASET_SUMMARY,
  DEMO_DATASET_VERSION,
  DEMO_RESET_CONFIRMATION,
  buildDemoSchoolProfile,
} from '@/domain/demo/demoSchoolDataset.js';
import v1Routes from '@/routes/v1/index.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
const credentialDeliveries = [];

app.locals.schoolUserCredentialDelivery = async (delivery) => {
  credentialDeliveries.push(delivery);
  return { state: 'QUEUED' };
};
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', v1Routes);

const systemAdmin = {
  email: `demo-school-admin-${crypto.randomUUID()}@edusphere.local`,
  password: 'Demo-School-Admin9!',
};

let systemAdminId;
let systemAdminAgent;

const login = (agent, body) => agent.post('/api/v1/auth/login').send(body);

const schoolCounts = async (schoolId) => {
  const [users, principals, teachers, students, currentClasses, enrollments, quizzes, notices] =
    await Promise.all([
      prisma.user.count({ where: { schoolId } }),
      prisma.user.count({ where: { schoolId, kind: 'PRINCIPAL' } }),
      prisma.user.count({ where: { schoolId, kind: 'TEACHER' } }),
      prisma.user.count({ where: { schoolId, kind: 'STUDENT' } }),
      prisma.classSection.count({
        where: { schoolId, isActive: true, academicYear: { isCurrent: true } },
      }),
      prisma.studentEnrollment.count({
        where: { isCurrent: true, classSection: { schoolId } },
      }),
      prisma.quiz.count({ where: { schoolId } }),
      prisma.teacherNotice.count({ where: { schoolId } }),
    ]);
  const [attempts, snapshots] = await Promise.all([
    prisma.quizAttempt.count({ where: { quiz: { schoolId } } }),
    prisma.growthScoreSnapshot.count({ where: { cycle: { schoolId } } }),
  ]);
  return {
    users,
    principals,
    teachers,
    students,
    currentClasses,
    enrollments,
    quizzes,
    notices,
    attempts,
    snapshots,
  };
};

before(async () => {
  assert.match(
    process.env.DATABASE_URL ?? '',
    /127\.0\.0\.1:55432/,
    'Integration tests require the isolated local database',
  );
  const actor = await prisma.user.create({
    data: {
      kind: 'SYSTEM_ADMIN',
      email: systemAdmin.email,
      normalizedEmail: systemAdmin.email,
      passwordHash: hashPassword(systemAdmin.password),
      fullName: 'Demo School Integration SystemAdmin',
      status: 'ACTIVE',
    },
    select: { id: true },
  });
  systemAdminId = actor.id;
  systemAdminAgent = request.agent(app);
  await login(systemAdminAgent, systemAdmin).expect(200);
});

after(async () => {
  await prisma.$disconnect();
});

test('demo-school endpoints require an authenticated SystemAdmin', async () => {
  await request(app)
    .post('/api/v1/onboarding/demo-schools')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({})
    .expect(401);
});

test('SystemAdmin creates, replays, guards, and resets an isolated managed demo tenant', async () => {
  const demoSchoolCountBefore = await prisma.school.count({ where: { isDemo: true } });
  const systemAdminCountBefore = await prisma.user.count({
    where: { schoolId: null, kind: 'SYSTEM_ADMIN' },
  });
  const systemAdminSessionIdsBefore = (
    await prisma.userSession.findMany({
      where: { userId: systemAdminId, revokedAt: null },
      select: { id: true },
    })
  ).map(({ id }) => id);
  const createKey = crypto.randomUUID();

  const created = await systemAdminAgent
    .post('/api/v1/onboarding/demo-schools')
    .set('Idempotency-Key', createKey)
    .send({})
    .expect(201);

  assert.equal(created.headers['cache-control'], 'no-store');
  assert.equal(created.body.data.school.isDemo, true);
  assert.equal(created.body.data.school.demoDatasetVersion, DEMO_DATASET_VERSION);
  assert.ok(created.body.data.school.demoProvisionedAt);
  assert.equal(created.body.data.datasetVersion, DEMO_DATASET_VERSION);
  assert.deepEqual(created.body.data.dataset, DEMO_DATASET_SUMMARY);
  assert.equal(created.body.data.operation, 'CREATE');
  assert.equal(created.body.data.idempotentReplay, false);
  assert.deepEqual(created.body.data.credentialDelivery, {
    channel: 'EMAIL',
    state: 'QUEUED',
    recipient: 'SYSTEM_ADMIN_EMAIL',
  });
  assert.match(created.body.data.principalAccount.email, /^principal@.+\.demo\.edusphere\.local$/);
  assert.equal(created.body.data.principalAccount.kind, undefined);
  assert.equal(created.body.data.principalAccount.mustChangePassword, true);
  assert.doesNotMatch(
    JSON.stringify(created.body),
    /passwordHash|temporaryPassword|normalizedEmail/i,
  );

  const schoolId = created.body.data.school.id;
  const schoolSlug = created.body.data.school.slug;
  const principalIdBeforeReset = created.body.data.principalAccount.id;
  assert.equal(credentialDeliveries.length, 1);
  assert.equal(credentialDeliveries[0].recipientEmail, systemAdmin.email);
  assert.equal(credentialDeliveries[0].email, created.body.data.principalAccount.email);
  assert.match(credentialDeliveries[0].temporaryPassword, /[A-Z]/);
  assert.match(credentialDeliveries[0].temporaryPassword, /[a-z]/);
  assert.match(credentialDeliveries[0].temporaryPassword, /[0-9]/);
  assert.equal(
    JSON.stringify(created.body).includes(credentialDeliveries[0].temporaryPassword),
    false,
  );

  const principal = await prisma.user.findUnique({ where: { id: principalIdBeforeReset } });
  assert.equal(
    bcrypt.compareSync(credentialDeliveries[0].temporaryPassword, principal.passwordHash),
    true,
  );
  assert.deepEqual(await schoolCounts(schoolId), {
    users: 85,
    principals: 1,
    teachers: DEMO_DATASET_SUMMARY.teachers,
    students: DEMO_DATASET_SUMMARY.students,
    currentClasses: DEMO_DATASET_SUMMARY.currentClasses,
    enrollments: DEMO_DATASET_SUMMARY.students,
    quizzes: DEMO_DATASET_SUMMARY.quizzes,
    notices: DEMO_DATASET_SUMMARY.teacherNotices,
    attempts: DEMO_DATASET_SUMMARY.quizAttempts,
    snapshots: DEMO_DATASET_SUMMARY.growthSnapshots,
  });

  const replay = await systemAdminAgent
    .post('/api/v1/onboarding/demo-schools')
    .set('Idempotency-Key', createKey)
    .send({})
    .expect(201);
  assert.equal(replay.body.data.school.id, schoolId);
  assert.equal(replay.body.data.idempotentReplay, true);
  assert.equal(credentialDeliveries.length, 1);
  assert.equal(await prisma.school.count({ where: { isDemo: true } }), demoSchoolCountBefore + 1);

  await systemAdminAgent
    .post(`/api/v1/onboarding/demo-schools/${schoolId}/reset`)
    .set('Idempotency-Key', createKey)
    .send({ confirmation: DEMO_RESET_CONFIRMATION })
    .expect(409);

  const teacher = await prisma.user.findFirstOrThrow({
    where: { schoolId, kind: 'TEACHER' },
    select: { id: true, email: true },
  });
  const teacherPassword = 'Demo-Teacher9!';
  await prisma.user.update({
    where: { id: teacher.id },
    data: { passwordHash: hashPassword(teacherPassword), mustChangePassword: false },
  });
  const teacherAgent = request.agent(app);
  await login(teacherAgent, {
    email: teacher.email,
    password: teacherPassword,
    schoolSlug,
  }).expect(200);
  await teacherAgent
    .post('/api/v1/onboarding/demo-schools')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({})
    .expect(403);

  const realSchoolName = `Non-demo reset guard ${crypto.randomUUID()}`;
  const realSchool = await systemAdminAgent
    .post('/api/v1/onboarding/schools')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ school: { name: realSchoolName } })
    .expect(201);
  const realSchoolId = realSchool.body.data.school.id;
  await systemAdminAgent
    .post(`/api/v1/onboarding/demo-schools/${realSchoolId}/reset`)
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ confirmation: DEMO_RESET_CONFIRMATION })
    .expect(409);
  assert.equal((await prisma.school.findUnique({ where: { id: realSchoolId } })).isDemo, false);

  await prisma.school.update({ where: { id: schoolId }, data: { profile: {} } });
  const guardedCounts = await schoolCounts(schoolId);
  await systemAdminAgent
    .post(`/api/v1/onboarding/demo-schools/${schoolId}/reset`)
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ confirmation: DEMO_RESET_CONFIRMATION })
    .expect(409);
  assert.deepEqual(await schoolCounts(schoolId), guardedCounts);
  await prisma.school.update({
    where: { id: schoolId },
    data: { profile: buildDemoSchoolProfile() },
  });

  await prisma.user.update({
    where: { id: teacher.id },
    data: { fullName: 'Modified tenant data that reset must replace' },
  });
  const resetKey = crypto.randomUUID();
  const reset = await systemAdminAgent
    .post(`/api/v1/onboarding/demo-schools/${schoolId}/reset`)
    .set('Idempotency-Key', resetKey)
    .send({ confirmation: DEMO_RESET_CONFIRMATION })
    .expect(200);

  assert.equal(reset.headers['cache-control'], 'no-store');
  assert.equal(reset.body.data.school.id, schoolId);
  assert.equal(reset.body.data.school.slug, schoolSlug);
  assert.equal(reset.body.data.school.isDemo, true);
  assert.equal(reset.body.data.school.demoDatasetVersion, DEMO_DATASET_VERSION);
  assert.equal(reset.body.data.operation, 'RESET');
  assert.equal(reset.body.data.idempotentReplay, false);
  assert.notEqual(reset.body.data.principalAccount.id, principalIdBeforeReset);
  assert.equal(credentialDeliveries.length, 2);
  assert.equal(
    JSON.stringify(reset.body).includes(credentialDeliveries[1].temporaryPassword),
    false,
  );
  assert.equal(await prisma.user.count({ where: { id: teacher.id } }), 0);
  assert.deepEqual(await schoolCounts(schoolId), {
    users: 85,
    principals: 1,
    teachers: DEMO_DATASET_SUMMARY.teachers,
    students: DEMO_DATASET_SUMMARY.students,
    currentClasses: DEMO_DATASET_SUMMARY.currentClasses,
    enrollments: DEMO_DATASET_SUMMARY.students,
    quizzes: DEMO_DATASET_SUMMARY.quizzes,
    notices: DEMO_DATASET_SUMMARY.teacherNotices,
    attempts: DEMO_DATASET_SUMMARY.quizAttempts,
    snapshots: DEMO_DATASET_SUMMARY.growthSnapshots,
  });

  const resetReplay = await systemAdminAgent
    .post(`/api/v1/onboarding/demo-schools/${schoolId}/reset`)
    .set('Idempotency-Key', resetKey)
    .send({ confirmation: DEMO_RESET_CONFIRMATION })
    .expect(200);
  assert.equal(resetReplay.body.data.idempotentReplay, true);
  assert.equal(resetReplay.body.data.principalAccount.id, reset.body.data.principalAccount.id);
  assert.equal(credentialDeliveries.length, 2);
  assert.equal(await prisma.demoSchoolOperation.count({ where: { schoolId } }), 2);

  assert.equal(
    await prisma.user.count({ where: { schoolId: null, kind: 'SYSTEM_ADMIN' } }),
    systemAdminCountBefore,
  );
  assert.equal(await prisma.school.count({ where: { id: realSchoolId } }), 1);
  const systemAdminSessionsAfter = await prisma.userSession.findMany({
    where: { userId: systemAdminId, revokedAt: null },
    select: { id: true },
  });
  assert.equal(
    systemAdminSessionIdsBefore.every((id) =>
      systemAdminSessionsAfter.some((session) => session.id === id),
    ),
    true,
  );
});
