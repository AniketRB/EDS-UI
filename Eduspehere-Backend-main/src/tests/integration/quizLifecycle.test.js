import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import v1Routes from '@/routes/v1/index.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';
import { GeminiAIService } from '@/services/common/GeminiAI.service.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', v1Routes);

const password = 'Secure-Quiz-Lifecycle7!';
let platformAdmin;
let schoolA;
let schoolB;
let teacherA;
let teacherB;
let studentA;
let studentA2;
let studentB;
let teacherAgent;
let teacherBAgent;
let studentAgent;
let studentA2Agent;
let studentBAgent;
let classSectionA;
let classSubjectA;
let mediaAssetA;
let mediaAssetB;

const createTenantUser = async ({ schoolId, kind, label }) => {
  const role = await prisma.role.findUnique({
    where: {
      schoolId_slug: {
        schoolId,
        slug: kind === 'TEACHER' ? 'teacher' : 'student',
      },
    },
  });
  assert.ok(role);
  const normalizedEmail = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@quiz.edusphere.local`;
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

const createAcademicScope = async ({ schoolId, teacher, students, suffix }) => {
  const academicYear = await prisma.academicYear.create({
    data: {
      schoolId,
      name: `2026-27 ${suffix}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: {
      schoolId,
      name: `Grade 9 ${suffix}`,
      gradeNumber: Number.parseInt(suffix.slice(-2), 16) + 20,
    },
  });
  const section = await prisma.section.create({
    data: { schoolId, name: `A-${suffix}`.slice(0, 40) },
  });
  const classSection = await prisma.classSection.create({
    data: {
      schoolId,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: `Grade 9 A ${suffix}`.slice(0, 80),
      capacity: 40,
    },
  });
  const subject = await prisma.subject.create({
    data: {
      schoolId,
      name: `Science ${suffix}`,
      code: `SCI-${suffix}`.slice(0, 40),
    },
  });
  const classSubject = await prisma.classSubject.create({
    data: { classSectionId: classSection.id, subjectId: subject.id },
  });
  await prisma.subjectTeacherMapping.create({
    data: {
      teacherId: teacher.teacherProfile.id,
      classSubjectId: classSubject.id,
      isPrimary: true,
    },
  });
  await prisma.studentEnrollment.createMany({
    data: students.map((student, index) => ({
      studentId: student.studentProfile.id,
      academicYearId: academicYear.id,
      classSectionId: classSection.id,
      rollNo: `${index + 1}`,
      isCurrent: true,
    })),
  });
  return { academicYear, classSection, classSubject };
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

  const suffix = crypto.randomUUID().slice(0, 8);
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Quiz School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Quiz School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  [teacherA, teacherB, studentA, studentA2, studentB] = await Promise.all([
    createTenantUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Quiz Teacher A' }),
    createTenantUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Quiz Teacher B' }),
    createTenantUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Quiz Student A' }),
    createTenantUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Quiz Student A2' }),
    createTenantUser({ schoolId: schoolB.id, kind: 'STUDENT', label: 'Quiz Student B' }),
  ]);
  const scopeA = await createAcademicScope({
    schoolId: schoolA.id,
    teacher: teacherA,
    students: [studentA, studentA2],
    suffix: suffix.slice(0, 2),
  });
  await createAcademicScope({
    schoolId: schoolB.id,
    teacher: teacherB,
    students: [studentB],
    suffix: suffix.slice(2, 4),
  });
  await prisma.featureFlag.updateMany({
    where: { schoolId: { in: [schoolA.id, schoolB.id] }, key: 'quiz.enabled' },
    data: { enabled: true },
  });
  classSectionA = scopeA.classSection;
  classSubjectA = scopeA.classSubject;
  [mediaAssetA, mediaAssetB] = await Promise.all([
    prisma.mediaAsset.create({
      data: {
        schoolId: schoolA.id,
        checksum: crypto.createHash('sha256').update(`quiz-a-${suffix}`).digest('hex'),
        url: `https://cdn.edusphere.local/quiz-a-${suffix}.webp`,
        mimeType: 'image/webp',
        byteSize: 100,
        width: 640,
        height: 480,
        libraryItems: {
          create: {
            schoolId: schoolA.id,
            userId: teacherA.id,
            label: 'Science diagram',
          },
        },
      },
    }),
    prisma.mediaAsset.create({
      data: {
        schoolId: schoolB.id,
        checksum: crypto.createHash('sha256').update(`quiz-b-${suffix}`).digest('hex'),
        url: `https://cdn.edusphere.local/quiz-b-${suffix}.webp`,
        mimeType: 'image/webp',
        byteSize: 100,
        width: 640,
        height: 480,
        libraryItems: {
          create: {
            schoolId: schoolB.id,
            userId: teacherB.id,
            label: 'Foreign diagram',
          },
        },
      },
    }),
  ]);

  [teacherAgent, teacherBAgent, studentAgent, studentA2Agent, studentBAgent] = await Promise.all([
    login(teacherA),
    login(teacherB),
    login(studentA),
    login(studentA2),
    login(studentB),
  ]);
});

after(async () => {
  await prisma.$disconnect();
});

test('secure quiz lifecycle is tenant-scoped, key-locked, auto-scored, and idempotent', async () => {
  const deadline = new Date(Date.now() + 60 * 60 * 1000);
  const quizInput = {
    classSectionId: classSectionA.id,
    classSubjectId: classSubjectA.id,
    title: 'Science integrity check',
    description: 'A strict auto-scored quiz.',
    instructions: 'Choose one answer for every question.',
    deadline: deadline.toISOString(),
    answerKeyUnlockAt: deadline.toISOString(),
    questions: [
      {
        type: 'MULTIPLE_CHOICE',
        text: 'Which planet is known as the red planet?',
        imageAssetId: mediaAssetA.id,
        explanation: 'Iron oxides make Mars appear red.',
        points: 2,
        options: [
          { text: 'Mars', imageAssetId: mediaAssetA.id, isCorrect: true },
          { text: 'Venus', isCorrect: false },
          { text: 'Jupiter', isCorrect: false },
        ],
      },
      {
        type: 'TRUE_FALSE',
        text: 'Sound travels faster than light.',
        explanation: 'Light travels much faster than sound.',
        points: 1,
        options: [
          { text: 'True', isCorrect: false },
          { text: 'False', isCorrect: true },
        ],
      },
    ],
  };

  await teacherBAgent.post('/api/v1/school/quizzes/teacher').send({ quiz: quizInput }).expect(404);
  await teacherAgent
    .post('/api/v1/school/quizzes/teacher')
    .send({
      quiz: {
        ...quizInput,
        questions: [
          {
            ...quizInput.questions[0],
            imageAssetId: mediaAssetB.id,
          },
        ],
      },
    })
    .expect(400);

  const created = await teacherAgent
    .post('/api/v1/school/quizzes/teacher')
    .send({ quiz: quizInput })
    .expect(201);
  const quiz = created.body.data;
  assert.equal(quiz.status, 'DRAFT');
  assert.equal(quiz.totalMarks, 3);

  const draftList = await teacherAgent
    .get('/api/v1/school/quizzes/teacher')
    .query({ status: 'DRAFT' })
    .expect(200);
  assert.equal(draftList.body.data.items[0].id, quiz.id);
  assert.equal(draftList.body.data.items[0].lifecycleState, 'DRAFT');
  assert.equal(draftList.body.data.items[0].questionCount, 2);

  const beforePublish = await studentAgent.get('/api/v1/school/quizzes/student').expect(200);
  assert.equal(beforePublish.body.data.items.length, 0);

  const published = await teacherAgent
    .patch(`/api/v1/school/quizzes/teacher/${quiz.id}/publish`)
    .expect(200);
  assert.equal(published.body.data.status, 'PUBLISHED');
  const groupedNotification = await prisma.notification.findFirstOrThrow({
    where: { sourceType: 'QUIZ_PUBLISHED', sourceId: quiz.id },
    include: { recipients: true, classAudiences: true },
  });
  assert.equal(groupedNotification.audienceSize, 2);
  assert.equal(groupedNotification.recipients.length, 0);
  assert.equal(groupedNotification.classAudiences[0].classSectionId, classSectionA.id);
  const publishReplay = await teacherAgent
    .patch(`/api/v1/school/quizzes/teacher/${quiz.id}/publish`)
    .expect(200);
  assert.equal(publishReplay.body.data.idempotentReplay, true);

  const extendedDeadline = new Date(deadline.getTime() + 30 * 60 * 1000);
  const activeUpdate = await teacherAgent
    .patch(`/api/v1/school/quizzes/teacher/${quiz.id}`)
    .send({
      update: {
        mode: 'ACTIVE_CONFIGURATION',
        expectedUpdatedAt: published.body.data.updatedAt,
        configuration: {
          title: 'Science integrity check — extended',
          description: quizInput.description,
          instructions: quizInput.instructions,
          deadline: extendedDeadline.toISOString(),
          answerKeyUnlockAt: extendedDeadline.toISOString(),
        },
      },
    })
    .expect(200);
  assert.equal(activeUpdate.body.data.title, 'Science integrity check — extended');
  await teacherAgent
    .patch(`/api/v1/school/quizzes/teacher/${quiz.id}`)
    .send({
      update: {
        mode: 'FULL',
        expectedUpdatedAt: activeUpdate.body.data.updatedAt,
        quiz: quizInput,
      },
    })
    .expect(409);

  const activeTeacherList = await teacherAgent
    .get('/api/v1/school/quizzes/teacher')
    .query({ status: 'ACTIVE', classSectionId: classSectionA.id })
    .expect(200);
  assert.equal(activeTeacherList.body.data.items[0].id, quiz.id);
  assert.equal(activeTeacherList.body.data.items[0].totalStudents, 2);
  assert.equal(activeTeacherList.body.data.items[0].attemptRate, 0);
  const foreignTeacherList = await teacherBAgent.get('/api/v1/school/quizzes/teacher').expect(200);
  assert.equal(
    foreignTeacherList.body.data.items.some((item) => item.id === quiz.id),
    false,
  );

  const ownList = await studentAgent
    .get('/api/v1/school/quizzes/student')
    .query({ status: 'PENDING' })
    .expect(200);
  assert.equal(ownList.body.data.items.length, 1);
  assert.equal(ownList.body.data.items[0].state, 'PENDING');
  assert.equal(JSON.stringify(ownList.body).includes('isCorrect'), false);
  const foreignList = await studentBAgent.get('/api/v1/school/quizzes/student').expect(200);
  assert.equal(
    foreignList.body.data.items.some((item) => item.id === quiz.id),
    false,
  );

  const started = await studentAgent
    .post(`/api/v1/school/quizzes/student/${quiz.id}/start`)
    .expect(200);
  assert.equal(started.body.data.state, 'IN_PROGRESS');
  assert.equal(started.body.data.quiz.questions[0].imageAsset.id, mediaAssetA.id);
  assert.equal(started.body.data.quiz.questions[0].options[0].imageAsset.id, mediaAssetA.id);
  assert.equal(JSON.stringify(started.body).includes('isCorrect'), false);
  assert.equal(JSON.stringify(started.body).includes('explanation'), false);
  const startReplay = await studentAgent
    .post(`/api/v1/school/quizzes/student/${quiz.id}/start`)
    .expect(200);
  assert.equal(startReplay.body.data.attempt.id, started.body.data.attempt.id);

  const [firstQuestion, secondQuestion] = quiz.questions;
  const correctFirst = firstQuestion.options.find((option) => option.isCorrect);
  const wrongSecond = secondQuestion.options.find((option) => !option.isCorrect);
  const saved = await studentAgent
    .patch(`/api/v1/school/quizzes/student/${quiz.id}/questions/${firstQuestion.id}/answer`)
    .send({ answer: { selectedOptionId: correctFirst.id } })
    .expect(200);
  assert.equal(saved.body.data.questionId, firstQuestion.id);
  assert.equal(saved.body.data.idempotentReplay, false);
  assert.equal(JSON.stringify(saved.body).includes('isCorrect'), false);
  const savedReplay = await studentAgent
    .patch(`/api/v1/school/quizzes/student/${quiz.id}/questions/${firstQuestion.id}/answer`)
    .send({ answer: { selectedOptionId: correctFirst.id } })
    .expect(200);
  assert.equal(savedReplay.body.data.idempotentReplay, true);
  await studentAgent
    .patch(`/api/v1/school/quizzes/student/${quiz.id}/questions/${firstQuestion.id}/answer`)
    .send({ answer: { selectedOptionId: wrongSecond.id } })
    .expect(400);
  const resumedAfterSave = await studentAgent
    .post(`/api/v1/school/quizzes/student/${quiz.id}/start`)
    .expect(200);
  assert.deepEqual(resumedAfterSave.body.data.savedAnswers, [
    {
      questionId: firstQuestion.id,
      selectedOptionId: correctFirst.id,
      savedAt: saved.body.data.savedAt,
    },
  ]);
  const storedDraftAnswer = await prisma.quizAnswer.findFirst({
    where: { attemptId: started.body.data.attempt.id, questionId: firstQuestion.id },
  });
  assert.equal(storedDraftAnswer.isCorrect, null);
  assert.equal(storedDraftAnswer.score, null);
  const answers = [
    { questionId: firstQuestion.id, selectedOptionId: correctFirst.id },
    { questionId: secondQuestion.id, selectedOptionId: wrongSecond.id },
  ];
  const [submitted, replay] = await Promise.all([
    studentAgent
      .post(`/api/v1/school/quizzes/student/${quiz.id}/submit`)
      .send({ answers })
      .expect(200),
    studentAgent
      .post(`/api/v1/school/quizzes/student/${quiz.id}/submit`)
      .send({ answers: [...answers].reverse() })
      .expect(200),
  ]);
  assert.equal(submitted.body.data.score, 2);
  assert.equal(submitted.body.data.maxScore, 3);
  assert.equal(submitted.body.data.answerKey.unlocked, false);
  assert.equal(JSON.stringify(submitted.body).includes('isCorrect'), false);
  assert.equal(JSON.stringify(submitted.body).includes('correctOptionId'), false);
  assert.equal(
    submitted.body.data.quiz.questions.some((question) => Object.hasOwn(question, 'explanation')),
    false,
  );

  assert.deepEqual(
    [submitted.body.data.idempotentReplay, replay.body.data.idempotentReplay].sort(),
    [false, true],
  );
  assert.equal(replay.body.data.score, 2);
  await studentAgent
    .patch(`/api/v1/school/quizzes/student/${quiz.id}/questions/${firstQuestion.id}/answer`)
    .send({ answer: { selectedOptionId: correctFirst.id } })
    .expect(409);

  const attemptCount = await prisma.quizAttempt.count({
    where: { quizId: quiz.id, studentId: studentA.studentProfile.id },
  });
  assert.equal(attemptCount, 1);
  const activityEvents = await prisma.activityEvent.findMany({
    where: { sourceType: 'QUIZ_ATTEMPT', sourceId: started.body.data.attempt.id },
  });
  assert.deepEqual(activityEvents.map((event) => event.type).sort(), [
    'QUIZ_ATTEMPTED',
    'QUIZ_SCORE',
  ]);

  await studentBAgent.get(`/api/v1/school/quizzes/student/${quiz.id}/result`).expect(404);
  await teacherBAgent.get(`/api/v1/school/quizzes/teacher/${quiz.id}/analytics`).expect(404);

  const analytics = await teacherAgent
    .get(`/api/v1/school/quizzes/teacher/${quiz.id}/analytics`)
    .expect(200);
  assert.equal(analytics.body.data.totalStudents, 2);
  assert.equal(analytics.body.data.attemptedCount, 1);
  assert.equal(analytics.body.data.inProgressCount, 0);
  assert.equal(analytics.body.data.notStartedCount, 1);
  assert.equal(analytics.body.data.attemptRate, 50);
  assert.equal(analytics.body.data.quiz.description, 'A strict auto-scored quiz.');
  assert.equal(analytics.body.data.quiz.instructions, 'Choose one answer for every question.');
  assert.equal(analytics.body.data.quiz.questionCount, 2);
  assert.equal(analytics.body.data.quiz.lifecycleState, 'ACTIVE');
  assert.equal(analytics.body.data.participantTable.length, 2);
  assert.deepEqual(
    analytics.body.data.participantTable.map((student) => student.status),
    ['SUBMITTED', 'NOT_STARTED'],
  );
  assert.equal(analytics.body.data.scoreTable.length, 1);
  assert.equal(analytics.body.data.scoreTable[0].studentUserId, studentA.id);
  assert.equal(analytics.body.data.scoreTable[0].percentage, 66.67);
  assert.equal(analytics.body.data.questionAnalytics.length, 2);
  assert.equal(analytics.body.data.questionAnalytics[0].imageAsset.id, mediaAssetA.id);
  assert.equal(analytics.body.data.questionAnalytics[0].options[0].imageAsset.id, mediaAssetA.id);
  assert.equal(analytics.body.data.questionAnalytics[0].errorRate, 0);
  assert.equal(analytics.body.data.questionAnalytics[1].errorRate, 100);
  assert.deepEqual(
    analytics.body.data.nonAttempters.map((student) => student.studentId),
    [studentA2.studentProfile.id],
  );

  const [reminder, reminderReplay] = await Promise.all([
    teacherAgent.post(`/api/v1/school/quizzes/teacher/${quiz.id}/reminders`).expect(200),
    teacherAgent.post(`/api/v1/school/quizzes/teacher/${quiz.id}/reminders`).expect(200),
  ]);
  assert.equal(reminder.body.data.recipientCount, 1);
  assert.equal(reminderReplay.body.data.notificationId, reminder.body.data.notificationId);
  assert.deepEqual(
    [reminder.body.data.idempotentReplay, reminderReplay.body.data.idempotentReplay].sort(),
    [false, true],
  );
  assert.equal(
    await prisma.notification.count({
      where: { schoolId: schoolA.id, sourceType: 'QUIZ_REMINDER', sourceId: quiz.id },
    }),
    1,
  );
  const studentA2Inbox = await studentA2Agent.get('/api/v1/school/notifications').expect(200);
  assert.equal(studentA2Inbox.body.data.items[0].sourceType, 'QUIZ_REMINDER');

  const pastDeadline = new Date(Date.now() - 2 * 60 * 1000);
  const unlockedAt = new Date(Date.now() - 60 * 1000);
  await prisma.quiz.update({
    where: { id: quiz.id },
    data: { deadline: pastDeadline, answerKeyUnlockAt: unlockedAt },
  });
  const unlocked = await studentAgent
    .get(`/api/v1/school/quizzes/student/${quiz.id}/result`)
    .expect(200);
  assert.equal(unlocked.body.data.answerKey.unlocked, true);
  assert.equal(unlocked.body.data.quiz.questions[0].correctOptionId, correctFirst.id);
  assert.equal(unlocked.body.data.quiz.questions[0].isCorrect, true);
  assert.equal(unlocked.body.data.quiz.questions[0].imageAsset.id, mediaAssetA.id);
  assert.equal(
    unlocked.body.data.quiz.questions[0].explanation,
    quizInput.questions[0].explanation,
  );

  const missed = await studentA2Agent
    .get('/api/v1/school/quizzes/student')
    .query({ status: 'MISSED' })
    .expect(200);
  assert.equal(missed.body.data.items[0].id, quiz.id);
  await studentA2Agent.post(`/api/v1/school/quizzes/student/${quiz.id}/start`).expect(409);
  await teacherAgent.post(`/api/v1/school/quizzes/teacher/${quiz.id}/reminders`).expect(409);

  const archived = await teacherAgent
    .patch(`/api/v1/school/quizzes/teacher/${quiz.id}/archive`)
    .expect(200);
  assert.equal(archived.body.data.status, 'ARCHIVED');
  await teacherAgent.delete(`/api/v1/school/quizzes/teacher/${quiz.id}`).expect(404);
  const hiddenAfterArchive = await studentAgent.get('/api/v1/school/quizzes/student').expect(200);
  assert.equal(
    hiddenAfterArchive.body.data.items.some((item) => item.id === quiz.id),
    false,
  );
});

test('published quizzes remain scheduled and inaccessible until their availability time', async () => {
  const availableFrom = new Date(Date.now() + 60 * 60 * 1000);
  const deadline = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const created = await teacherAgent
    .post('/api/v1/school/quizzes/teacher')
    .send({
      quiz: {
        classSectionId: classSectionA.id,
        classSubjectId: classSubjectA.id,
        title: 'Tomorrow science check',
        availableFrom: availableFrom.toISOString(),
        deadline: deadline.toISOString(),
        answerKeyUnlockAt: deadline.toISOString(),
        questions: [
          {
            type: 'TRUE_FALSE',
            text: 'The Earth revolves around the Sun.',
            points: 1,
            options: [
              { text: 'True', isCorrect: true },
              { text: 'False', isCorrect: false },
            ],
          },
        ],
      },
    })
    .expect(201);

  const quiz = created.body.data;
  assert.equal(quiz.availableFrom, availableFrom.toISOString());
  const edited = await teacherAgent
    .patch(`/api/v1/school/quizzes/teacher/${quiz.id}`)
    .send({
      update: {
        mode: 'FULL',
        expectedUpdatedAt: quiz.updatedAt,
        quiz: {
          classSectionId: classSectionA.id,
          classSubjectId: classSubjectA.id,
          title: 'Edited scheduled science check',
          availableFrom: availableFrom.toISOString(),
          deadline: deadline.toISOString(),
          answerKeyUnlockAt: deadline.toISOString(),
          questions: [
            {
              type: 'TRUE_FALSE',
              text: 'The Earth completes one orbit around the Sun each year.',
              points: 2,
              options: [
                { text: 'True', isCorrect: true },
                { text: 'False', isCorrect: false },
              ],
            },
          ],
        },
      },
    })
    .expect(200);
  assert.equal(edited.body.data.title, 'Edited scheduled science check');
  assert.equal(edited.body.data.totalMarks, 2);
  await teacherAgent
    .patch(`/api/v1/school/quizzes/teacher/${quiz.id}`)
    .send({
      update: {
        mode: 'FULL',
        expectedUpdatedAt: quiz.updatedAt,
        quiz: {
          classSectionId: classSectionA.id,
          classSubjectId: classSubjectA.id,
          title: 'Stale edit',
          availableFrom: availableFrom.toISOString(),
          deadline: deadline.toISOString(),
          answerKeyUnlockAt: deadline.toISOString(),
          questions: [
            {
              type: 'TRUE_FALSE',
              text: 'This stale update must not win.',
              points: 1,
              options: [
                { text: 'True', isCorrect: true },
                { text: 'False', isCorrect: false },
              ],
            },
          ],
        },
      },
    })
    .expect(409);
  const scheduledPublished = await teacherAgent
    .patch(`/api/v1/school/quizzes/teacher/${quiz.id}/publish`)
    .expect(200);

  const scheduled = await teacherAgent
    .get('/api/v1/school/quizzes/teacher')
    .query({ status: 'SCHEDULED' })
    .expect(200);
  assert.equal(
    scheduled.body.data.items.some((item) => item.id === quiz.id),
    true,
  );
  assert.equal(
    scheduled.body.data.items.find((item) => item.id === quiz.id).lifecycleState,
    'SCHEDULED',
  );

  const studentList = await studentAgent.get('/api/v1/school/quizzes/student').expect(200);
  assert.equal(
    studentList.body.data.items.some((item) => item.id === quiz.id),
    false,
  );
  await studentAgent.post(`/api/v1/school/quizzes/student/${quiz.id}/start`).expect(404);
  await teacherAgent.post(`/api/v1/school/quizzes/teacher/${quiz.id}/reminders`).expect(409);
  const duplicated = await teacherAgent
    .post(`/api/v1/school/quizzes/teacher/${quiz.id}/duplicate`)
    .send({ expectedUpdatedAt: scheduledPublished.body.data.updatedAt })
    .expect(201);
  assert.equal(duplicated.body.data.status, 'DRAFT');
  assert.equal(duplicated.body.data.questions[0].id === edited.body.data.questions[0].id, false);
  await teacherAgent.patch(`/api/v1/school/quizzes/teacher/${quiz.id}/archive`).expect(200);
});

test('the first quiz score above 80% earns one permanent milestone for student and teacher visibility', async () => {
  const deadline = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const created = await teacherAgent
    .post('/api/v1/school/quizzes/teacher')
    .send({
      quiz: {
        classSectionId: classSectionA.id,
        classSubjectId: classSubjectA.id,
        title: 'First high-score milestone',
        deadline,
        answerKeyUnlockAt: deadline,
        questions: [
          {
            type: 'TRUE_FALSE',
            text: 'Water freezes at zero degrees Celsius.',
            points: 1,
            options: [
              { text: 'True', isCorrect: true },
              { text: 'False', isCorrect: false },
            ],
          },
        ],
      },
    })
    .expect(201);
  const quiz = created.body.data;
  await teacherAgent.patch(`/api/v1/school/quizzes/teacher/${quiz.id}/publish`).expect(200);
  await studentAgent.post(`/api/v1/school/quizzes/student/${quiz.id}/start`).expect(200);
  const question = quiz.questions[0];
  const correctOption = question.options.find((option) => option.isCorrect);
  const payload = {
    answers: [{ questionId: question.id, selectedOptionId: correctOption.id }],
  };
  const [submitted, replay] = await Promise.all([
    studentAgent.post(`/api/v1/school/quizzes/student/${quiz.id}/submit`).send(payload).expect(200),
    studentAgent.post(`/api/v1/school/quizzes/student/${quiz.id}/submit`).send(payload).expect(200),
  ]);
  assert.deepEqual(
    [submitted.body.data.idempotentReplay, replay.body.data.idempotentReplay].sort(),
    [false, true],
  );

  const badges = await prisma.badgeAward.findMany({
    where: { studentId: studentA.studentProfile.id, type: 'FIRST_QUIZ_ABOVE_80' },
  });
  assert.equal(badges.length, 1);
  assert.equal(badges[0].visibility, 'SCHOOL');
  assert.equal(badges[0].permanent, true);
  assert.equal(
    await prisma.activityEvent.count({
      where: {
        studentId: studentA.studentProfile.id,
        type: 'BADGE_EARNED',
        sourceType: 'QUIZ_MILESTONE',
        sourceId: badges[0].id,
      },
    }),
    1,
  );
  const notification = await prisma.notification.findFirst({
    where: {
      schoolId: schoolA.id,
      sourceType: 'QUIZ_MILESTONE',
      sourceId: badges[0].id,
    },
    include: { recipients: true },
  });
  assert.ok(notification);
  assert.deepEqual(
    notification.recipients.map((recipient) => recipient.studentId ?? recipient.userId).sort(),
    [studentA.studentProfile.id, teacherA.id].sort(),
  );
});

test('AI question generation uses the mapped subject and returns an editable draft', async () => {
  const originalGenerate = GeminiAIService.generateSingleQuestion;
  let captured;
  GeminiAIService.generateSingleQuestion = async (input) => {
    captured = input;
    return {
      questionText: 'Which process allows plants to store light energy?',
      questionType: 'SINGLE_CHOICE',
      points: 3,
      questionOptions: [
        { optionText: 'Photosynthesis', isCorrect: true },
        { optionText: 'Respiration', isCorrect: false },
        { optionText: 'Transpiration', isCorrect: false },
        { optionText: 'Germination', isCorrect: false },
      ],
    };
  };
  try {
    await teacherBAgent
      .post('/api/v1/school/quizzes/teacher/generate-question')
      .send({
        generation: {
          classSectionId: classSectionA.id,
          classSubjectId: classSubjectA.id,
          type: 'MULTIPLE_CHOICE',
          prompt: 'Assess how plants store light energy.',
          difficulty: 'medium',
          points: 3,
        },
      })
      .expect(404);

    const response = await teacherAgent
      .post('/api/v1/school/quizzes/teacher/generate-question')
      .send({
        generation: {
          classSectionId: classSectionA.id,
          classSubjectId: classSubjectA.id,
          type: 'MULTIPLE_CHOICE',
          prompt: 'Assess how plants store light energy.',
          difficulty: 'medium',
          points: 3,
        },
      })
      .expect(200);

    assert.match(captured.subjectName, /^Science /);
    assert.equal(captured.questionType, 'SINGLE_CHOICE');
    assert.equal(response.body.data.type, 'MULTIPLE_CHOICE');
    assert.equal(response.body.data.imageAssetId, null);
    assert.equal(response.body.data.options.length, 4);
    assert.equal(response.body.data.options[0].isCorrect, true);
  } finally {
    GeminiAIService.generateSingleQuestion = originalGenerate;
  }
});

test('disabled Quiz feature blocks both teacher and student routes at the server boundary', async () => {
  await prisma.featureFlag.update({
    where: { schoolId_key: { schoolId: schoolA.id, key: 'quiz.enabled' } },
    data: { enabled: false },
  });

  try {
    await teacherAgent.get('/api/v1/school/quizzes/teacher').expect(404);
    await studentAgent.get('/api/v1/school/quizzes/student').expect(404);
  } finally {
    await prisma.featureFlag.update({
      where: { schoolId_key: { schoolId: schoolA.id, key: 'quiz.enabled' } },
      data: { enabled: true },
    });
  }
});
