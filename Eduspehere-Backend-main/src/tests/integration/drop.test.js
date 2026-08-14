import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import v1Routes from '@/routes/v1/index.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', v1Routes);

const claimedDevices = new Set();
app.locals.dropRateLimit = async ({ schoolId, deviceToken }) => {
  const key = `${schoolId}:${deviceToken}`;
  if (claimedDevices.has(key)) {
    throw new CustomError(
      'A Drop was already submitted from this device in the current window',
      429,
    );
  }
  claimedDevices.add(key);
  return { release: () => claimedDevices.delete(key) };
};

const systemAdmin = {
  email: process.env.SEED_SYSTEM_ADMIN_EMAIL || 'system.admin@edusphere.local',
  password: process.env.SEED_SYSTEM_ADMIN_PASSWORD,
};
const principalPassword = 'Principal-Drop-Test7!';
const studentPassword = 'Student-Drop-Test7!';

let systemAgent;
let principalAgent;
let school;
let disabledSchool;
let principalUser;
let studentOne;
let studentTwo;
let studentOneAgent;
let studentOneOtherBrowserAgent;
let studentTwoAgent;

const createSchool = async (name) => {
  const response = await systemAgent
    .post('/api/v1/onboarding/schools')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ school: { name } })
    .expect(201);
  return response.body.data.school;
};

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  assert.ok(systemAdmin.password, 'SEED_SYSTEM_ADMIN_PASSWORD is required');
  systemAgent = request.agent(app);
  await systemAgent.post('/api/v1/auth/login').send(systemAdmin).expect(200);
  school = await createSchool(`Drop School ${crypto.randomUUID()}`);
  disabledSchool = await createSchool(`Drop Disabled ${crypto.randomUUID()}`);

  await systemAgent
    .patch(`/api/v1/onboarding/schools/${school.id}/configuration`)
    .send({ features: [{ key: 'drop.enabled', enabled: true }] })
    .expect(200);

  const principalRole = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId: school.id, slug: 'principal' } },
  });
  const email = `principal.drop.${crypto.randomUUID()}@edusphere.local`;
  principalUser = await prisma.user.create({
    data: {
      schoolId: school.id,
      kind: 'PRINCIPAL',
      email,
      normalizedEmail: email,
      fullName: 'Drop Principal',
      passwordHash: hashPassword(principalPassword),
      status: 'ACTIVE',
      roles: { create: { roleId: principalRole.id } },
      adminProfile: { create: { schoolId: school.id, kind: 'PRINCIPAL' } },
    },
  });
  principalAgent = request.agent(app);
  await principalAgent
    .post('/api/v1/auth/login')
    .send({ email, password: principalPassword, schoolSlug: school.slug })
    .expect(200);

  const studentRole = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId: school.id, slug: 'student' } },
  });
  assert.ok(studentRole);
  const createStudent = (label) => {
    const studentEmail = `${label}.${crypto.randomUUID()}@drop.edusphere.local`;
    return prisma.user.create({
      data: {
        schoolId: school.id,
        kind: 'STUDENT',
        email: studentEmail,
        normalizedEmail: studentEmail,
        fullName: label,
        passwordHash: hashPassword(studentPassword),
        status: 'ACTIVE',
        roles: { create: { roleId: studentRole.id } },
        studentProfile: { create: { schoolId: school.id } },
      },
    });
  };
  [studentOne, studentTwo] = await Promise.all([
    createStudent('drop-student-one'),
    createStudent('drop-student-two'),
  ]);
  const loginStudent = async (student) => {
    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/login')
      .send({ email: student.email, password: studentPassword, schoolSlug: school.slug })
      .expect(200);
    return agent;
  };
  [studentOneAgent, studentOneOtherBrowserAgent, studentTwoAgent] = await Promise.all([
    loginStudent(studentOne),
    loginStudent(studentOne),
    loginStudent(studentTwo),
  ]);
});

after(async () => {
  await prisma.$disconnect();
});

test('public Drop is feature-gated and exposes only safe categories', async () => {
  await request(app).get(`/api/v1/public/drop/${disabledSchool.slug}/categories`).expect(404);
  const categories = await request(app)
    .get(`/api/v1/public/drop/${school.slug}/categories`)
    .expect(200);
  assert.ok(categories.body.data.categories.length >= 5);
  assert.deepEqual(Object.keys(categories.body.data.categories[0]).sort(), ['label', 'slug']);
});

test('anonymous submission is rate-limited ephemerally and never echoed publicly', async () => {
  const text = 'A student needs discreet support with a safety issue in the corridor.';
  const deviceToken = crypto.randomUUID();
  await request(app)
    .post(`/api/v1/public/drop/${school.slug}/submissions`)
    .send({ categorySlug: 'bullying-safety', text })
    .expect(400);

  const submitted = await request(app)
    .post(`/api/v1/public/drop/${school.slug}/submissions`)
    .set('X-Drop-Device-Token', deviceToken)
    .send({ categorySlug: 'bullying-safety', text })
    .expect(201);
  assert.equal(JSON.stringify(submitted.body).includes(text), false);
  assert.equal(submitted.body.data.status, 'REVIEWING');

  await request(app)
    .post(`/api/v1/public/drop/${school.slug}/submissions`)
    .set('X-Drop-Device-Token', deviceToken)
    .send({ categorySlug: 'ideas', text: 'A second anonymous message should be rate limited.' })
    .expect(429);

  const receipt = await request(app)
    .get(`/api/v1/public/drop/${school.slug}/receipts/${submitted.body.data.id}`)
    .expect(200);
  assert.equal(receipt.body.data.status, 'REVIEWING');
  assert.equal(JSON.stringify(receipt.body).includes(text), false);
  assert.equal(receipt.body.data.internalNotes, undefined);
  assert.equal(receipt.body.data.routedTo, undefined);

  await request(app)
    .get(`/api/v1/public/drop/${disabledSchool.slug}/receipts/${submitted.body.data.id}`)
    .expect(404);
});

test('authorized school administration is audited and public receipts never repeat source text', async () => {
  const list = await principalAgent
    .get('/api/v1/school/drop/submissions')
    .query({ status: 'REVIEWING' })
    .expect(200);
  assert.equal(list.body.data.items.length, 1);
  const submission = list.body.data.items[0];
  const readAudit = await prisma.auditLog.findFirst({
    where: {
      schoolId: school.id,
      actorUserId: principalUser.id,
      entityType: 'DropSubmissionList',
    },
    orderBy: { createdAt: 'desc' },
  });
  assert.ok(readAudit);
  assert.deepEqual(readAudit.after, {
    status: 'REVIEWING',
    categorySlug: null,
    page: 1,
    limit: 20,
    resultCount: 1,
  });
  assert.deepEqual(readAudit.metadata, {
    source: 'school-drop-read',
    sourceTextCaptured: false,
  });

  const detail = await principalAgent
    .get(`/api/v1/school/drop/submissions/${submission.id}`)
    .expect(200);
  assert.equal(detail.body.data.id, submission.id);
  assert.equal(detail.body.data.text, submission.text);
  const detailAudit = await prisma.auditLog.findFirst({
    where: {
      schoolId: school.id,
      actorUserId: principalUser.id,
      entityType: 'DropSubmission',
      entityId: submission.id,
      action: 'VIEW',
    },
    orderBy: { createdAt: 'desc' },
  });
  assert.deepEqual(detailAudit.metadata, {
    source: 'school-drop-detail-read',
    sourceTextCaptured: false,
  });
  assert.equal(JSON.stringify(detailAudit).includes(submission.text), false);

  await principalAgent
    .patch(`/api/v1/school/drop/submissions/${submission.id}`)
    .send({ status: 'ADDRESSED', addressedPublicNote: submission.text })
    .expect(400);

  const publicNote = 'The school reviewed this safety category and completed the necessary action.';
  await principalAgent
    .patch(`/api/v1/school/drop/submissions/${submission.id}`)
    .send({
      status: 'ADDRESSED',
      internalNotes: 'Handled by the designated safeguarding team.',
      addressedPublicNote: publicNote,
    })
    .expect(200);

  const publicReceipt = await request(app)
    .get(`/api/v1/public/drop/${school.slug}/receipts/${submission.id}`)
    .expect(200);
  assert.equal(publicReceipt.body.data.addressedPublicNote, publicNote);
  assert.equal(JSON.stringify(publicReceipt.body).includes(submission.text), false);
  assert.equal(JSON.stringify(publicReceipt.body).includes('safeguarding team'), false);

  const feed = await request(app).get(`/api/v1/public/drop/${school.slug}/receipts`).expect(200);
  assert.equal(feed.body.data.items[0].id, submission.id);
  assert.equal(JSON.stringify(feed.body).includes(submission.text), false);

  const audit = await prisma.auditLog.findFirst({
    where: { schoolId: school.id, entityType: 'DropSubmission', entityId: submission.id },
  });
  assert.ok(audit);
  assert.equal(JSON.stringify(audit).includes(submission.text), false);
});

test('signed-in Drop cooldown follows the student across browsers without blocking peers', async () => {
  const body = {
    categorySlug: 'ideas',
    text: 'A student-scoped anonymous suggestion for the school.',
  };
  const submitted = await studentOneAgent
    .post('/api/v1/student/drop/submissions')
    .send(body)
    .expect(201);
  assert.equal(submitted.body.data.studentId, undefined);
  assert.equal(submitted.body.data.userId, undefined);

  await studentOneOtherBrowserAgent
    .post('/api/v1/student/drop/submissions')
    .send({ ...body, text: 'The same student tries from another browser.' })
    .expect(429);

  await studentTwoAgent
    .post('/api/v1/student/drop/submissions')
    .send({ ...body, text: 'A different student may use the same browser.' })
    .expect(201);
});
