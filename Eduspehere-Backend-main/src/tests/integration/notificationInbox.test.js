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

const password = 'Notification-Inbox7!';
let platformAdmin;
let schoolA;
let schoolB;
let studentA;
let studentB;
let teacherA;
let studentAgent;
let teacherAgent;
let urgentRecipient;
let academicRecipient;
let teacherRecipient;
let otherSchoolRecipient;
let groupedNotification;

const createTenantUser = async ({ schoolId, kind, label }) => {
  const role = await prisma.role.findUnique({
    where: {
      schoolId_slug: {
        schoolId,
        slug: kind === 'STUDENT' ? 'student' : 'teacher',
      },
    },
  });
  assert.ok(role);
  const normalizedEmail = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@notifications.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      email: normalizedEmail,
      normalizedEmail,
      passwordHash: hashPassword(password),
      status: 'ACTIVE',
      roles: { create: { roleId: role.id } },
      ...(kind === 'STUDENT'
        ? { studentProfile: { create: { schoolId } } }
        : { teacherProfile: { create: { schoolId } } }),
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

const createNotification = async ({
  schoolId,
  category,
  title,
  body,
  urgent,
  requiresAcknowledgement = false,
  recipient,
}) =>
  prisma.notification.create({
    data: {
      schoolId,
      category,
      title,
      body,
      urgent,
      requiresAcknowledgement,
      sourceType: 'IntegrationFixture',
      sourceId: crypto.randomUUID(),
      recipients: { create: recipient },
    },
    include: { recipients: true },
  });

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
      { school: { name: `Notification School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Notification School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  studentA = await createTenantUser({
    schoolId: schoolA.id,
    kind: 'STUDENT',
    label: 'Notification Student A',
  });
  studentB = await createTenantUser({
    schoolId: schoolB.id,
    kind: 'STUDENT',
    label: 'Notification Student B',
  });
  teacherA = await createTenantUser({
    schoolId: schoolA.id,
    kind: 'TEACHER',
    label: 'Notification Teacher A',
  });
  studentAgent = await login(studentA);
  teacherAgent = await login(teacherA);

  const urgent = await createNotification({
    schoolId: schoolA.id,
    category: 'SCHOOL_NOTICE',
    title: 'Urgent school notice',
    body: 'Please acknowledge this school notice.',
    urgent: true,
    requiresAcknowledgement: true,
    recipient: { studentId: studentA.studentProfile.id },
  });
  urgentRecipient = urgent.recipients[0];
  const academic = await createNotification({
    schoolId: schoolA.id,
    category: 'ACADEMIC',
    title: 'Academic update',
    body: 'A new academic update is available.',
    urgent: false,
    recipient: { studentId: studentA.studentProfile.id, readAt: new Date() },
  });
  academicRecipient = academic.recipients[0];
  groupedNotification = await prisma.notification.create({
    data: {
      schoolId: schoolA.id,
      category: 'ACADEMIC',
      title: 'School-wide grouped update',
      body: 'This broadcast is stored once for all students.',
      sourceType: 'GroupedIntegrationFixture',
      sourceId: crypto.randomUUID(),
      allStudents: true,
      audienceSize: 1,
    },
  });
  const teacherNotice = await createNotification({
    schoolId: schoolA.id,
    category: 'TEACHER_UPDATE',
    title: 'Teacher update',
    body: 'A private teacher update.',
    urgent: false,
    recipient: { userId: teacherA.id },
  });
  teacherRecipient = teacherNotice.recipients[0];
  const otherSchool = await createNotification({
    schoolId: schoolB.id,
    category: 'SYSTEM',
    title: 'Other school only',
    body: 'This must never cross the tenant boundary.',
    urgent: true,
    recipient: { studentId: studentB.studentProfile.id },
  });
  otherSchoolRecipient = otherSchool.recipients[0];
});

after(async () => {
  await prisma.$disconnect();
});

test('notification inbox is authenticated, recipient-owned, tenant-scoped, and safely projected', async () => {
  await request(app).get('/api/v1/school/notifications').expect(401);

  const response = await studentAgent.get('/api/v1/school/notifications').expect(200);
  assert.equal(response.body.data.pagination.total, 3);
  const grouped = response.body.data.items.find(({ id }) => id === groupedNotification.id);
  assert.ok(grouped?.recipientId);
  assert.deepEqual(
    new Set(
      response.body.data.items
        .filter(({ id }) => id !== groupedNotification.id)
        .map((item) => item.recipientId),
    ),
    new Set([urgentRecipient.id, academicRecipient.id]),
  );
  assert.equal(
    await prisma.notificationRecipient.count({
      where: { notificationId: groupedNotification.id, studentId: studentA.studentProfile.id },
    }),
    1,
  );
  const serialized = JSON.stringify(response.body);
  assert.equal(serialized.includes('Other school only'), false);
  assert.equal(serialized.includes('A private teacher update.'), false);
  assert.doesNotMatch(serialized, /reminderCount|studentId|userId|schoolId/i);

  const filtered = await studentAgent
    .get('/api/v1/school/notifications')
    .query({ category: 'SCHOOL_NOTICE', readState: 'UNREAD', urgent: true })
    .expect(200);
  assert.equal(filtered.body.data.pagination.total, 1);
  assert.equal(filtered.body.data.items[0].recipientId, urgentRecipient.id);
});

test('read and acknowledgement transitions are idempotent and cannot target another recipient', async () => {
  await studentAgent.patch(`/api/v1/school/notifications/${teacherRecipient.id}/read`).expect(404);
  await studentAgent
    .patch(`/api/v1/school/notifications/${otherSchoolRecipient.id}/read`)
    .expect(404);

  await studentAgent.patch(`/api/v1/school/notifications/${urgentRecipient.id}/read`).expect(200);
  await studentAgent.patch(`/api/v1/school/notifications/${urgentRecipient.id}/read`).expect(200);
  await studentAgent
    .patch(`/api/v1/school/notifications/${urgentRecipient.id}/acknowledge`)
    .expect(200);
  await studentAgent
    .patch(`/api/v1/school/notifications/${urgentRecipient.id}/acknowledge`)
    .expect(200);

  const stored = await prisma.notificationRecipient.findUnique({
    where: { id: urgentRecipient.id },
  });
  assert.ok(stored.readAt);
  assert.ok(stored.acknowledgedAt);

  const unread = await studentAgent
    .get('/api/v1/school/notifications')
    .query({ readState: 'UNREAD' })
    .expect(200);
  assert.equal(unread.body.data.pagination.total, 1);
  assert.equal(unread.body.data.items[0].id, groupedNotification.id);
});

test('staff has an independent inbox, mark-all is scoped, and no delete API exists', async () => {
  const list = await teacherAgent.get('/api/v1/school/notifications').expect(200);
  assert.equal(list.body.data.pagination.total, 1);
  assert.equal(list.body.data.items[0].recipientId, teacherRecipient.id);

  const marked = await teacherAgent.patch('/api/v1/school/notifications/read-all').expect(200);
  assert.equal(marked.body.data.updatedCount, 1);
  await teacherAgent.delete(`/api/v1/school/notifications/${teacherRecipient.id}`).expect(404);

  const notificationCount = await prisma.notification.count({
    where: { id: { in: [list.body.data.items[0].id] } },
  });
  assert.equal(notificationCount, 1);
});
