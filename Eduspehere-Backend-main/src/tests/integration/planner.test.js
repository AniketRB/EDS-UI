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

const password = 'Planner-Workflow7!';
let schoolA;
let schoolB;
let teacherA;
let teacherB;
let studentA1;
let studentA2;
let teacherAgent;
let teacherBAgent;
let studentA1Agent;
let studentA2Agent;
let classSection;
let event;

const createUser = async ({ schoolId, kind, label }) => {
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: kind === 'TEACHER' ? 'teacher' : 'student' } },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@planner.edusphere.local`;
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
      ...(kind === 'TEACHER'
        ? { teacherProfile: { create: { schoolId } } }
        : { studentProfile: { create: { schoolId } } }),
    },
    include: { teacherProfile: true, studentProfile: true },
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
  const platformAdmin = await prisma.user.findFirst({
    where: { kind: 'SYSTEM_ADMIN', schoolId: null },
  });
  assert.ok(platformAdmin);
  const suffix = `${Date.now()} ${crypto.randomUUID().slice(0, 8)}`;
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Planner School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Planner School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  [teacherA, teacherB, studentA1, studentA2] = await Promise.all([
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Planner Teacher A' }),
    createUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Planner Teacher B' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Planner Student A1' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Planner Student A2' }),
  ]);
  [teacherAgent, teacherBAgent, studentA1Agent, studentA2Agent] = await Promise.all([
    login(teacherA),
    login(teacherB),
    login(studentA1),
    login(studentA2),
  ]);

  const year = await prisma.academicYear.create({
    data: {
      schoolId: schoolA.id,
      name: `Planner Year ${suffix}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: { schoolId: schoolA.id, name: `Planner Grade ${suffix}`, gradeNumber: 8 },
  });
  const section = await prisma.section.create({
    data: { schoolId: schoolA.id, name: `Planner Section ${crypto.randomUUID().slice(0, 6)}` },
  });
  classSection = await prisma.classSection.create({
    data: {
      schoolId: schoolA.id,
      academicYearId: year.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Grade 8 Planner Class',
    },
  });
  await prisma.teacherAssignment.create({
    data: {
      teacherId: teacherA.teacherProfile.id,
      classSectionId: classSection.id,
      role: 'CLASS_TEACHER',
      isPrimary: true,
    },
  });
  await prisma.studentEnrollment.createMany({
    data: [
      {
        studentId: studentA1.studentProfile.id,
        academicYearId: year.id,
        classSectionId: classSection.id,
        rollNo: 'P-01',
        isCurrent: true,
      },
      {
        studentId: studentA2.studentProfile.id,
        academicYearId: year.id,
        classSectionId: classSection.id,
        rollNo: 'P-02',
        isCurrent: true,
      },
    ],
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('mapped teacher schedules one retry-safe event and snapshots affected students', async () => {
  await request(app).get('/api/v1/school/planner').expect(401);
  const idempotencyKey = crypto.randomUUID();
  const startsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  const payload = {
    event: {
      eventType: 'EXTRA_CLASS',
      title: 'Science revision class',
      description: `Private lesson detail ${crypto.randomUUID()}`,
      startsAt,
      classSectionId: classSection.id,
      notifiesStudents: true,
    },
  };
  const created = await teacherAgent
    .post('/api/v1/school/planner')
    .set('Idempotency-Key', idempotencyKey)
    .send(payload)
    .expect(201);
  event = created.body.data.event;
  assert.equal(created.body.data.notificationRecipientCount, 2);
  assert.equal(created.body.data.idempotentReplay, false);
  const groupedNotification = await prisma.notification.findFirstOrThrow({
    where: { sourceType: 'PLANNER_EVENT', sourceId: event.id },
    include: { recipients: true, classAudiences: true },
  });
  assert.equal(groupedNotification.audienceSize, 2);
  assert.equal(groupedNotification.recipients.length, 0);
  assert.deepEqual(
    groupedNotification.classAudiences.map(({ classSectionId }) => classSectionId),
    [classSection.id],
  );

  const replay = await teacherAgent
    .post('/api/v1/school/planner')
    .set('Idempotency-Key', idempotencyKey)
    .send(payload)
    .expect(201);
  assert.equal(replay.body.data.event.id, event.id);
  assert.equal(replay.body.data.idempotentReplay, true);
  assert.equal(await prisma.plannerEvent.count({ where: { idempotencyKey } }), 1);

  await teacherAgent
    .post('/api/v1/school/planner')
    .set('Idempotency-Key', idempotencyKey)
    .send({ ...payload, event: { ...payload.event, title: 'Conflicting retry' } })
    .expect(409);
  await teacherBAgent
    .post('/api/v1/school/planner')
    .set('Idempotency-Key', crypto.randomUUID())
    .send(payload)
    .expect(403);

  for (const studentAgent of [studentA1Agent, studentA2Agent]) {
    const inbox = await studentAgent
      .get('/api/v1/school/notifications')
      .query({ category: 'TEACHER_UPDATE' })
      .expect(200);
    assert.equal(
      inbox.body.data.items.some((item) => item.sourceId === event.id),
      true,
    );
  }
});

test('planner list is own-teacher scoped, ranged, and exposes no delete route', async () => {
  const from = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const to = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const own = await teacherAgent.get('/api/v1/school/planner').query({ from, to }).expect(200);
  assert.equal(
    own.body.data.items.some((item) => item.id === event.id),
    true,
  );
  const foreign = await teacherBAgent.get('/api/v1/school/planner').query({ from, to }).expect(200);
  assert.equal(foreign.body.data.pagination.total, 0);
  await teacherAgent.delete(`/api/v1/school/planner/${event.id}`).expect(404);
});

test('planner audit records lifecycle metadata without lesson descriptions', async () => {
  const audit = await prisma.auditLog.findFirst({
    where: { schoolId: schoolA.id, entityType: 'PlannerEvent', entityId: event.id },
  });
  assert.ok(audit);
  assert.equal(JSON.stringify(audit).includes('Private lesson detail'), false);
});
