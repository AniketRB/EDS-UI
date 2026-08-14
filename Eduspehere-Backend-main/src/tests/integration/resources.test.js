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

const password = 'Resource-Workflow7!';
let platformAdmin;
let schoolA;
let schoolB;
let teacherA;
let teacherB;
let studentA1;
let studentA2;
let studentB;
let teacherAgent;
let teacherBAgent;
let studentA1Agent;
let studentA2Agent;
let studentBAgent;
let classSection;
let classSubject;
let note;
let homework;
let homeworkSubmission;
let teacherAttachmentAssetId;

const createUser = async ({ schoolId, kind, label }) => {
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: kind === 'TEACHER' ? 'teacher' : 'student' } },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@resources.edusphere.local`;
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

const createVaultDocument = async (user) => {
  const checksum = crypto.randomBytes(32).toString('hex');
  const asset = await prisma.mediaAsset.create({
    data: {
      schoolId: user.schoolId,
      checksum,
      url: `https://media.edusphere.local/${checksum}.pdf`,
      kind: 'DOCUMENT',
      originalName: 'support.pdf',
      mimeType: 'application/pdf',
      byteSize: 128,
    },
  });
  await prisma.mediaLibraryItem.create({
    data: { schoolId: user.schoolId, userId: user.id, assetId: asset.id, label: 'support.pdf' },
  });
  return asset.id;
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
      { school: { name: `Resource School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Resource School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  [teacherA, teacherB, studentA1, studentA2, studentB] = await Promise.all([
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Resource Teacher A' }),
    createUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Resource Teacher B' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Resource Student A1' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Resource Student A2' }),
    createUser({ schoolId: schoolB.id, kind: 'STUDENT', label: 'Resource Student B' }),
  ]);
  teacherAttachmentAssetId = await createVaultDocument(teacherA);
  [teacherAgent, teacherBAgent, studentA1Agent, studentA2Agent, studentBAgent] = await Promise.all([
    login(teacherA),
    login(teacherB),
    login(studentA1),
    login(studentA2),
    login(studentB),
  ]);

  const year = await prisma.academicYear.create({
    data: {
      schoolId: schoolA.id,
      name: `Resource Year ${suffix}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: { schoolId: schoolA.id, name: `Resource Grade ${suffix}`, gradeNumber: 7 },
  });
  const section = await prisma.section.create({
    data: { schoolId: schoolA.id, name: `Resource Section ${crypto.randomUUID().slice(0, 6)}` },
  });
  classSection = await prisma.classSection.create({
    data: {
      schoolId: schoolA.id,
      academicYearId: year.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Grade 7 Resource Class',
    },
  });
  const subject = await prisma.subject.create({
    data: { schoolId: schoolA.id, name: `Resource Science ${suffix}`, code: `SCI-${suffix}` },
  });
  classSubject = await prisma.classSubject.create({
    data: { classSectionId: classSection.id, subjectId: subject.id },
  });
  await prisma.subjectTeacherMapping.create({
    data: {
      teacherId: teacherA.teacherProfile.id,
      classSubjectId: classSubject.id,
      isPrimary: true,
    },
  });
  await prisma.studentEnrollment.createMany({
    data: [
      {
        studentId: studentA1.studentProfile.id,
        academicYearId: year.id,
        classSectionId: classSection.id,
        rollNo: 'R-01',
        isCurrent: true,
      },
      {
        studentId: studentA2.studentProfile.id,
        academicYearId: year.id,
        classSectionId: classSection.id,
        rollNo: 'R-02',
        isCurrent: true,
      },
    ],
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('teacher context exposes only active mapped classes, subjects, and safe student selectors', async () => {
  const context = await teacherAgent.get('/api/v1/school/teaching-context').expect(200);
  assert.equal(context.body.data.classes.length, 1);
  assert.equal(context.body.data.classes[0].id, classSection.id);
  assert.equal(context.body.data.classes[0].subjects[0].id, classSubject.id);
  assert.equal(context.body.data.classes[0].studentCount, 2);

  const students = await teacherAgent
    .get(`/api/v1/school/teaching-context/classes/${classSection.id}/students`)
    .expect(200);
  assert.equal(students.body.data.pagination.total, 2);
  assert.equal(
    students.body.data.items.every((student) => !('email' in student) && !('schoolId' in student)),
    true,
  );
  const searched = await teacherAgent
    .get(`/api/v1/school/teaching-context/classes/${classSection.id}/students`)
    .query({ search: 'Student A1' })
    .expect(200);
  assert.equal(searched.body.data.pagination.total, 1);

  const foreignContext = await teacherBAgent.get('/api/v1/school/teaching-context').expect(200);
  assert.equal(foreignContext.body.data.classes.length, 0);
  await teacherBAgent
    .get(`/api/v1/school/teaching-context/classes/${classSection.id}/students`)
    .expect(404);
  await studentA1Agent.get('/api/v1/school/teaching-context').expect(403);
});

test('mapped teacher snapshots a same-tenant audience and students see only assigned resources', async () => {
  await request(app).get('/api/v1/school/resources').expect(401);
  const noteBody = `Private class note ${crypto.randomUUID()}`;
  note = (
    await teacherAgent
      .post('/api/v1/school/resources')
      .send({
        resource: {
          type: 'NOTE',
          targetType: 'WHOLE_CLASS',
          classSectionId: classSection.id,
          classSubjectId: classSubject.id,
          title: 'Science revision note',
          body: noteBody,
        },
      })
      .expect(201)
  ).body.data;
  assert.equal(note._count.audiences, 2);
  const groupedNotification = await prisma.notification.findFirstOrThrow({
    where: { sourceType: 'RESOURCE_ASSIGNED', sourceId: note.id },
    include: { recipients: true, classAudiences: true },
  });
  assert.equal(groupedNotification.audienceSize, 2);
  assert.equal(groupedNotification.recipients.length, 0);
  assert.equal(groupedNotification.classAudiences[0].classSectionId, classSection.id);

  await teacherBAgent
    .post('/api/v1/school/resources')
    .send({
      resource: {
        type: 'NOTE',
        targetType: 'WHOLE_CLASS',
        classSectionId: classSection.id,
        title: 'Cross-tenant attempt',
        body: 'This teacher is not assigned in the target school.',
      },
    })
    .expect(403);

  const individual = await teacherAgent
    .post('/api/v1/school/resources')
    .send({
      resource: {
        type: 'NOTE',
        targetType: 'INDIVIDUAL_STUDENTS',
        classSectionId: classSection.id,
        studentUserIds: [studentA1.id],
        title: 'Individual support link',
        attachmentAssetId: teacherAttachmentAssetId,
      },
    })
    .expect(201);
  assert.equal(individual.body.data._count.audiences, 1);

  const firstFeed = await studentA1Agent.get('/api/v1/school/resources').expect(200);
  assert.equal(firstFeed.body.data.pagination.total, 2);
  assert.equal(JSON.stringify(firstFeed.body).includes(noteBody), true);
  const secondFeed = await studentA2Agent.get('/api/v1/school/resources').expect(200);
  assert.equal(secondFeed.body.data.pagination.total, 1);
  assert.equal(
    secondFeed.body.data.items.some((item) => item.id === individual.body.data.id),
    false,
  );
  const foreignFeed = await studentBAgent.get('/api/v1/school/resources').expect(200);
  assert.equal(foreignFeed.body.data.pagination.total, 0);
});

test('acknowledgement is idempotent and the one reminder targets unread students only after 48 hours', async () => {
  await studentA1Agent.post(`/api/v1/school/resources/${note.id}/acknowledge`).expect(200);
  await studentA1Agent.post(`/api/v1/school/resources/${note.id}/acknowledge`).expect(200);
  const events = await prisma.activityEvent.count({
    where: {
      studentId: studentA1.studentProfile.id,
      type: 'RESOURCE_ACKNOWLEDGED',
      sourceId: note.id,
    },
  });
  assert.equal(events, 1);

  await teacherAgent.post(`/api/v1/school/resources/${note.id}/reminder`).expect(409);
  await prisma.resource.update({
    where: { id: note.id },
    data: { createdAt: new Date(Date.now() - 49 * 60 * 60 * 1000) },
  });
  const reminded = await teacherAgent
    .post(`/api/v1/school/resources/${note.id}/reminder`)
    .expect(200);
  assert.equal(reminded.body.data.recipientCount, 1);
  assert.equal(reminded.body.data.idempotentReplay, false);
  const replay = await teacherAgent
    .post(`/api/v1/school/resources/${note.id}/reminder`)
    .expect(200);
  assert.equal(replay.body.data.notificationId, reminded.body.data.notificationId);
  assert.equal(replay.body.data.idempotentReplay, true);

  const firstInbox = await studentA1Agent
    .get('/api/v1/school/notifications')
    .query({ category: 'ACADEMIC' })
    .expect(200);
  assert.equal(
    firstInbox.body.data.items.some(
      (item) => item.sourceId === note.id && item.sourceType === 'RESOURCE_REMINDER',
    ),
    false,
  );
  const secondInbox = await studentA2Agent
    .get('/api/v1/school/notifications')
    .query({ category: 'ACADEMIC' })
    .expect(200);
  assert.equal(
    secondInbox.body.data.items.some(
      (item) => item.sourceId === note.id && item.sourceType === 'RESOURCE_REMINDER',
    ),
    true,
  );
});

test('learning activity responses are owner-scoped, idempotent, and permanently archived', async () => {
  homework = (
    await teacherAgent
      .post('/api/v1/school/resources')
      .send({
        resource: {
          type: 'REFLECTION',
          targetType: 'WHOLE_CLASS',
          classSectionId: classSection.id,
          classSubjectId: classSubject.id,
          title: 'Science learning reflection',
          body: 'Reflect on questions one through five.',
          deadline: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        },
      })
      .expect(201)
  ).body.data;
  const submitted = await studentA1Agent
    .post(`/api/v1/school/resources/${homework.id}/homework-submission`)
    .send({ submission: { response: 'My answers for questions one through five.' } })
    .expect(201);
  homeworkSubmission = submitted.body.data.submission;
  assert.equal(submitted.body.data.idempotentReplay, false);
  const replay = await studentA1Agent
    .post(`/api/v1/school/resources/${homework.id}/homework-submission`)
    .send({ submission: { response: 'A retry must not overwrite the original.' } })
    .expect(201);
  assert.equal(replay.body.data.submission.id, homeworkSubmission.id);
  assert.equal(replay.body.data.idempotentReplay, true);

  const tracker = await teacherAgent
    .get(`/api/v1/school/resources/${homework.id}/homework-submissions`)
    .expect(200);
  assert.equal(tracker.body.data.pagination.total, 2);
  assert.equal(
    tracker.body.data.items.find(({ student }) => student.userId === studentA1.id).submission.id,
    homeworkSubmission.id,
  );
  assert.equal(
    tracker.body.data.items.find(({ student }) => student.userId === studentA2.id).status,
    'PENDING',
  );
  const pending = await teacherAgent
    .get(`/api/v1/school/resources/${homework.id}/homework-submissions`)
    .query({ status: 'PENDING' })
    .expect(200);
  assert.equal(pending.body.data.pagination.total, 1);
  await teacherBAgent
    .get(`/api/v1/school/resources/${homework.id}/homework-submissions`)
    .expect(404);

  await teacherBAgent
    .patch(
      `/api/v1/school/resources/${homework.id}/homework-submissions/${homeworkSubmission.id}/review`,
    )
    .send({ review: { feedback: 'Cross-tenant review attempt.' } })
    .expect(404);
  const reviewed = await teacherAgent
    .patch(
      `/api/v1/school/resources/${homework.id}/homework-submissions/${homeworkSubmission.id}/review`,
    )
    .send({ review: { feedback: 'Reviewed with constructive feedback.' } })
    .expect(200);
  assert.equal(reviewed.body.data.status, 'REVIEWED');
  const reviewedTracker = await teacherAgent
    .get(`/api/v1/school/resources/${homework.id}/homework-submissions`)
    .query({ status: 'REVIEWED' })
    .expect(200);
  assert.equal(reviewedTracker.body.data.pagination.total, 1);

  await teacherAgent.patch(`/api/v1/school/resources/${homework.id}/archive`).expect(200);
  await teacherAgent.patch(`/api/v1/school/resources/${homework.id}/archive`).expect(200);
  await teacherAgent.delete(`/api/v1/school/resources/${homework.id}`).expect(404);
  const history = await studentA1Agent
    .get('/api/v1/school/resources')
    .query({ state: 'ARCHIVED' })
    .expect(200);
  assert.equal(
    history.body.data.items.some((item) => item.id === homework.id),
    true,
  );
});

test('resource audits contain lifecycle metadata but never lesson or submission text', async () => {
  const audits = await prisma.auditLog.findMany({
    where: {
      schoolId: schoolA.id,
      entityType: { in: ['Resource', 'ResourceReminder', 'HomeworkSubmission'] },
    },
  });
  const serialized = JSON.stringify(audits);
  assert.equal(serialized.includes('Private class note'), false);
  assert.equal(serialized.includes('My answers for questions'), false);
  assert.equal(serialized.includes('constructive feedback'), false);
});
