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

const password = 'Announcement-Flow7!';
let platformAdmin;
let schoolA;
let schoolB;
let principal;
let teacher;
let studentA;
let studentA2;
let studentB;
let principalAgent;
let teacherAgent;
let studentAgent;
let studentA2Agent;
let studentBAgent;
let classSection;
let urgentAnnouncement;

const createUser = async ({ schoolId, kind, label }) => {
  const roleSlug = {
    PRINCIPAL: 'principal',
    TEACHER: 'teacher',
    STUDENT: 'student',
  }[kind];
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug } },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@announcements.edusphere.local`;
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
        : kind === 'TEACHER'
          ? { teacherProfile: { create: { schoolId } } }
          : { studentProfile: { create: { schoolId } } }),
    },
    include: { studentProfile: true },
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
      { school: { name: `Announcement School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Announcement School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  [principal, teacher, studentA, studentA2, studentB] = await Promise.all([
    createUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Announcement Principal' }),
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Announcement Teacher' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Announcement Student A' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Announcement Student A2' }),
    createUser({ schoolId: schoolB.id, kind: 'STUDENT', label: 'Announcement Student B' }),
  ]);
  [principalAgent, teacherAgent, studentAgent, studentA2Agent, studentBAgent] = await Promise.all([
    login(principal),
    login(teacher),
    login(studentA),
    login(studentA2),
    login(studentB),
  ]);

  const academicYear = await prisma.academicYear.create({
    data: {
      schoolId: schoolA.id,
      name: `Announcement Year ${suffix}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: { schoolId: schoolA.id, name: `Announcement Grade ${suffix}`, gradeNumber: 8 },
  });
  const section = await prisma.section.create({
    data: { schoolId: schoolA.id, name: `Announcement Section ${crypto.randomUUID().slice(0, 6)}` },
  });
  classSection = await prisma.classSection.create({
    data: {
      schoolId: schoolA.id,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Grade 8 Announcement Class',
    },
  });
  await prisma.studentEnrollment.create({
    data: {
      studentId: studentA.studentProfile.id,
      academicYearId: academicYear.id,
      classSectionId: classSection.id,
      isCurrent: true,
    },
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('urgent announcement publication is retry-safe and creates recipient-owned inbox rows', async () => {
  await request(app).get('/api/v1/school/announcements').expect(401);
  await teacherAgent.get('/api/v1/school/announcements').expect(403);
  const payload = {
    announcement: {
      target: 'STUDENTS_ONLY',
      priority: 'URGENT',
      title: 'Urgent school notice',
      body: 'Please read and acknowledge this important school notice.',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    },
  };
  await principalAgent.post('/api/v1/school/announcements').send(payload).expect(400);
  const key = crypto.randomUUID();
  const created = await principalAgent
    .post('/api/v1/school/announcements')
    .set('Idempotency-Key', key)
    .send(payload)
    .expect(201);
  urgentAnnouncement = created.body.data.announcement;
  assert.equal(urgentAnnouncement.requiresAck, true);
  assert.equal(urgentAnnouncement.recipientCount, 2);
  assert.equal(created.body.data.idempotentReplay, false);

  const replay = await principalAgent
    .post('/api/v1/school/announcements')
    .set('Idempotency-Key', key)
    .send(payload)
    .expect(201);
  assert.equal(replay.body.data.announcement.id, urgentAnnouncement.id);
  assert.equal(replay.body.data.idempotentReplay, true);
  await principalAgent
    .post('/api/v1/school/announcements')
    .set('Idempotency-Key', key)
    .send({
      announcement: {
        ...payload.announcement,
        title: 'A conflicting retry',
      },
    })
    .expect(409);

  for (const agent of [studentAgent, studentA2Agent]) {
    const inbox = await agent
      .get('/api/v1/school/notifications')
      .query({ category: 'SCHOOL_NOTICE', urgent: true })
      .expect(200);
    assert.equal(inbox.body.data.pagination.total, 1);
    assert.equal(inbox.body.data.items[0].sourceId, urgentAnnouncement.id);
    await agent
      .patch(`/api/v1/school/notifications/${inbox.body.data.items[0].recipientId}/acknowledge`)
      .expect(200);
  }
  const otherSchoolInbox = await studentBAgent
    .get('/api/v1/school/notifications')
    .query({ category: 'SCHOOL_NOTICE' })
    .expect(200);
  assert.equal(otherSchoolInbox.body.data.pagination.total, 0);
});

test('specific-class audiences remain explicit and no announcement delete exists', async () => {
  const classNotice = await principalAgent
    .post('/api/v1/school/announcements')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      announcement: {
        target: 'SPECIFIC_CLASS',
        priority: 'FYI',
        title: 'Class-specific notice',
        body: 'This notice is visible only to the selected class.',
        classSectionIds: [classSection.id],
      },
    })
    .expect(201);
  assert.equal(classNotice.body.data.announcement.recipientCount, 1);
  const groupedNotification = await prisma.notification.findFirstOrThrow({
    where: { sourceType: 'Announcement', sourceId: classNotice.body.data.announcement.id },
    include: { recipients: true, classAudiences: true },
  });
  assert.equal(groupedNotification.audienceSize, 1);
  assert.equal(groupedNotification.recipients.length, 0);
  assert.equal(groupedNotification.classAudiences[0].classSectionId, classSection.id);

  const enrolledInbox = await studentAgent
    .get('/api/v1/school/notifications')
    .query({ category: 'SCHOOL_NOTICE' })
    .expect(200);
  assert.equal(
    enrolledInbox.body.data.items.some(
      (item) => item.sourceId === classNotice.body.data.announcement.id,
    ),
    true,
  );
  const nonEnrolledInbox = await studentA2Agent
    .get('/api/v1/school/notifications')
    .query({ category: 'SCHOOL_NOTICE' })
    .expect(200);
  assert.equal(
    nonEnrolledInbox.body.data.items.some(
      (item) => item.sourceId === classNotice.body.data.announcement.id,
    ),
    false,
  );

  await principalAgent
    .delete(`/api/v1/school/announcements/${classNotice.body.data.announcement.id}`)
    .expect(404);
});

test('administrator list derives expiry and audits publication without copying message bodies', async () => {
  await prisma.announcement.update({
    where: { id: urgentAnnouncement.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  const expired = await principalAgent
    .get('/api/v1/school/announcements')
    .query({ state: 'EXPIRED' })
    .expect(200);
  assert.equal(
    expired.body.data.items.some((item) => item.id === urgentAnnouncement.id),
    true,
  );
  assert.equal(
    expired.body.data.items.find((item) => item.id === urgentAnnouncement.id).state,
    'EXPIRED',
  );

  const audits = await prisma.auditLog.findMany({
    where: { schoolId: schoolA.id, entityType: 'Announcement' },
  });
  assert.equal(audits.length, 2);
  const serialized = JSON.stringify(audits);
  assert.equal(serialized.includes('Please read and acknowledge'), false);
});
