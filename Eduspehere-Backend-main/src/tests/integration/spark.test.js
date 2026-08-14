import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import cookieParser from 'cookie-parser';
import { formatInTimeZone } from 'date-fns-tz';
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

const DAY_MS = 24 * 60 * 60 * 1000;
const password = 'Spark-Workflow7!';
const responseText = `I would listen first and invite each person to share one idea ${crypto.randomUUID()}`;
let schoolA;
let schoolB;
let principalA;
let classTeacherA;
let subjectTeacherA;
let teacherB;
let studentA;
let studentB;
let principalAgent;
let classTeacherAgent;
let subjectTeacherAgent;
let teacherBAgent;
let studentAAgent;
let studentBAgent;
let academicYear;
let classSection;
let prompt;
let responseA;
let responseB;
let selection;
let today;
let weekStart;

const isoDate = (date) => date.toISOString().slice(0, 10);
const dateValue = (value) => new Date(`${value}T00:00:00.000Z`);
const addDays = (value, days) => isoDate(new Date(dateValue(value).getTime() + days * DAY_MS));
const mondayFor = (value) => {
  const date = dateValue(value);
  const day = date.getUTCDay();
  return addDays(value, day === 0 ? -6 : 1 - day);
};

const roleSlug = (kind) =>
  ({ PRINCIPAL: 'principal', TEACHER: 'teacher', STUDENT: 'student' })[kind];

const createUser = async ({ schoolId, kind, label }) => {
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug(kind) } },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@spark.edusphere.local`;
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
      { school: { name: `Spark School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Spark School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  await prisma.featureFlag.updateMany({
    where: {
      schoolId: { in: [schoolA.id, schoolB.id] },
      key: { in: ['spark.enabled', 'spark.perClass'] },
    },
    data: { enabled: true },
  });

  [principalA, classTeacherA, subjectTeacherA, teacherB, studentA, studentB] = await Promise.all([
    createUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Spark Principal A' }),
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Spark Class Teacher A' }),
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Spark Subject Teacher A' }),
    createUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Spark Teacher B' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Spark Student A' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Spark Student B' }),
  ]);
  [
    principalAgent,
    classTeacherAgent,
    subjectTeacherAgent,
    teacherBAgent,
    studentAAgent,
    studentBAgent,
  ] = await Promise.all([
    login(principalA),
    login(classTeacherA),
    login(subjectTeacherA),
    login(teacherB),
    login(studentA),
    login(studentB),
  ]);

  academicYear = await prisma.academicYear.create({
    data: {
      schoolId: schoolA.id,
      name: `Spark Year ${crypto.randomUUID().slice(0, 8)}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: {
      schoolId: schoolA.id,
      name: `Spark Grade ${crypto.randomUUID().slice(0, 8)}`,
      gradeNumber: 9,
    },
  });
  const section = await prisma.section.create({
    data: { schoolId: schoolA.id, name: `Spark ${crypto.randomUUID().slice(0, 8)}` },
  });
  classSection = await prisma.classSection.create({
    data: {
      schoolId: schoolA.id,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Spark Grade 9 A',
    },
  });
  await prisma.studentEnrollment.createMany({
    data: [
      {
        studentId: studentA.studentProfile.id,
        academicYearId: academicYear.id,
        classSectionId: classSection.id,
        rollNo: 'SP-01',
        isCurrent: true,
      },
      {
        studentId: studentB.studentProfile.id,
        academicYearId: academicYear.id,
        classSectionId: classSection.id,
        rollNo: 'SP-02',
        isCurrent: true,
      },
    ],
  });
  await prisma.teacherAssignment.createMany({
    data: [
      {
        teacherId: classTeacherA.teacherProfile.id,
        classSectionId: classSection.id,
        role: 'CLASS_TEACHER',
        isPrimary: true,
      },
      {
        teacherId: subjectTeacherA.teacherProfile.id,
        classSectionId: classSection.id,
        role: 'SUBJECT_TEACHER',
      },
    ],
  });
  today = formatInTimeZone(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  weekStart = mondayFor(today);
});

after(async () => {
  await prisma.$disconnect();
});

test('Class Teacher schedules the canonical 8am-to-midnight prompt with retry protection', async () => {
  await request(app).post('/api/v1/school/spark/prompts').expect(401);
  const idempotencyKey = crypto.randomUUID();
  const payload = {
    prompt: {
      audience: {
        scope: 'CLASSES',
        classSectionIds: [classSection.id],
      },
      type: 'TEXT',
      promptText: 'What small action could make your classroom more welcoming today?',
      promptDate: today,
    },
  };
  const created = await classTeacherAgent
    .post('/api/v1/school/spark/prompts')
    .set('Idempotency-Key', idempotencyKey)
    .send(payload)
    .expect(201);
  prompt = created.body.data.prompt;
  assert.equal(formatInTimeZone(prompt.launchAt, 'Asia/Kolkata', 'HH:mm'), '08:00');
  assert.equal(formatInTimeZone(prompt.deadlineAt, 'Asia/Kolkata', 'HH:mm'), '00:00');
  assert.equal(created.body.data.idempotentReplay, false);
  const groupedNotification = await prisma.notification.findFirstOrThrow({
    where: { sourceType: 'SPARK_SCHEDULED', sourceId: prompt.id },
    include: { recipients: true, classAudiences: true },
  });
  assert.equal(groupedNotification.audienceSize, 2);
  assert.equal(groupedNotification.recipients.length, 0);
  assert.equal(groupedNotification.classAudiences[0].classSectionId, classSection.id);
  const replay = await classTeacherAgent
    .post('/api/v1/school/spark/prompts')
    .set('Idempotency-Key', idempotencyKey)
    .send(payload)
    .expect(201);
  assert.equal(replay.body.data.prompt.id, prompt.id);
  assert.equal(replay.body.data.idempotentReplay, true);
  await classTeacherAgent
    .post('/api/v1/school/spark/prompts')
    .set('Idempotency-Key', idempotencyKey)
    .send({ prompt: { ...payload.prompt, promptText: 'A conflicting prompt cannot reuse a key.' } })
    .expect(409);
  await subjectTeacherAgent
    .post('/api/v1/school/spark/prompts')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      prompt: {
        audience: {
          scope: 'CLASSES',
          classSectionIds: [classSection.id],
        },
        type: 'TEXT',
        promptText: 'A Subject Teacher can author for an associated class.',
        promptDate: addDays(today, 1),
      },
    })
    .expect(201);

  await principalAgent
    .post('/api/v1/school/spark/prompts')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      prompt: {
        audience: { scope: 'GLOBAL' },
        type: 'TEXT',
        promptText: 'What is one practical way to support someone in your school today?',
        promptDate: today,
      },
    })
    .expect(201);
  const listed = await classTeacherAgent
    .get('/api/v1/school/spark/prompts')
    .query({ from: today, to: today })
    .expect(200);
  assert.equal(listed.body.data.pagination.total, 2);

  await prisma.sparkPrompt.update({
    where: { id: prompt.id },
    data: {
      launchAt: new Date(Date.now() - 60 * 1000),
      deadlineAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  await prisma.sparkStreak.create({
    data: {
      studentId: studentA.studentProfile.id,
      currentStreak: 19,
      bestStreak: 19,
      lastParticipationDate: dateValue(addDays(today, -1)),
    },
  });
});

test('students submit one participation-only response and earn a one-time Gold streak badge', async () => {
  const before = await studentAAgent.get('/api/v1/school/spark/today').expect(200);
  assert.equal(before.body.data.prompt.id, prompt.id);
  assert.equal(before.body.data.prompt.availability, 'LIVE');
  assert.equal('status' in before.body.data.prompt, false);
  assert.equal('creator' in before.body.data.prompt, false);
  assert.equal('_count' in before.body.data.prompt, false);
  assert.equal('createdAt' in before.body.data.prompt, false);
  assert.equal(before.body.data.ownResponse, null);
  assert.deepEqual(before.body.data.participationCalendar.dates, []);
  await studentAAgent
    .post(`/api/v1/school/spark/prompts/${prompt.id}/responses`)
    .send({ response: { text: responseText, correct: true } })
    .expect(400);

  const submitted = await studentAAgent
    .post(`/api/v1/school/spark/prompts/${prompt.id}/responses`)
    .send({ response: { text: responseText } })
    .expect(201);
  responseA = submitted.body.data.response;
  assert.equal(responseA.displayStatus, 'SUBMITTED');
  assert.equal(submitted.body.data.streak.currentStreak, 20);
  assert.equal('id' in submitted.body.data.streak, false);
  assert.equal('studentId' in submitted.body.data.streak, false);
  assert.equal('updatedAt' in submitted.body.data.streak, false);
  assert.equal(submitted.body.data.goldBadgeEarnedNow, true);
  assert.equal(submitted.body.data.idempotentReplay, false);
  assert.equal('correct' in responseA, false);
  assert.equal('points' in responseA, false);

  const replay = await studentAAgent
    .post(`/api/v1/school/spark/prompts/${prompt.id}/responses`)
    .send({ response: { text: responseText } })
    .expect(201);
  assert.equal(replay.body.data.response.id, responseA.id);
  assert.equal(replay.body.data.idempotentReplay, true);
  await studentAAgent
    .post(`/api/v1/school/spark/prompts/${prompt.id}/responses`)
    .send({ response: { text: 'A second answer must never overwrite the first.' } })
    .expect(409);

  await prisma.sparkStreak.create({
    data: {
      studentId: studentB.studentProfile.id,
      currentStreak: 4,
      bestStreak: 4,
      lastParticipationDate: dateValue(addDays(today, -1)),
    },
  });
  responseB = (
    await studentBAgent
      .post(`/api/v1/school/spark/prompts/${prompt.id}/responses`)
      .send({ response: { text: 'I would make a practical checklist and invite ideas.' } })
      .expect(201)
  ).body.data.response;
  const todayView = await studentAAgent.get('/api/v1/school/spark/today').expect(200);
  assert.deepEqual(todayView.body.data.classResponseRate, {
    responded: 2,
    total: 2,
    percentage: 100,
  });
  assert.equal(todayView.body.data.participationCalendar.to, today);
  assert.deepEqual(todayView.body.data.participationCalendar.dates, [today]);
  assert.equal(todayView.body.data.streak.goldBadgeEarned, true);
  assert.equal(
    await prisma.badgeAward.count({
      where: { studentId: studentA.studentProfile.id, type: 'SPARK_GOLD_STREAK' },
    }),
    1,
  );
  assert.equal(
    await prisma.activityEvent.count({
      where: { sourceType: 'SPARK_RESPONSE', sourceId: responseA.id },
    }),
    1,
  );
  assert.equal(
    await prisma.notification.count({
      where: { schoolId: schoolA.id, sourceType: 'SPARK_GOLD_BADGE' },
    }),
    1,
  );
  const privateBadge = await prisma.badgeAward.findFirst({
    where: { studentId: studentB.studentProfile.id, type: 'SPARK_PRIVATE_STREAK' },
  });
  assert.ok(privateBadge);
  assert.equal(privateBadge.visibility, 'PRIVATE');
  assert.equal(privateBadge.permanent, true);
  assert.equal(
    await prisma.notification.count({
      where: {
        schoolId: schoolA.id,
        sourceType: 'SPARK_PRIVATE_STREAK',
        sourceId: privateBadge.id,
      },
    }),
    1,
  );

  const activity = await principalAgent
    .get(`/api/v1/school/spark/prompts/${prompt.id}/activity`)
    .expect(200);
  assert.deepEqual(activity.body.data.summary, {
    eligible: 2,
    responded: 2,
    notResponded: 0,
    responseRate: 100,
    statuses: {
      PENDING: 2,
      APPROVED: 0,
      SKIPPED: 0,
      SELECTED_FOR_WALL: 0,
      ARCHIVED: 0,
    },
  });
  assert.equal(activity.body.data.scope.visibility, 'FULL_AUDIENCE');
  assert.equal(activity.body.data.respondents.length, 2);
  assert.equal(activity.body.data.respondents[0].classSection.id, classSection.id);
  assert.equal(activity.body.data.respondents[0].response.text.length > 0, true);
  assert.equal(activity.body.data.pagination.total, 2);
  assert.equal(activity.body.data.pagination.limit, 20);
  const pagedActivity = await principalAgent
    .get(`/api/v1/school/spark/prompts/${prompt.id}/activity?page=2&limit=1`)
    .expect(200);
  assert.equal(pagedActivity.body.data.respondents.length, 1);
  assert.deepEqual(pagedActivity.body.data.pagination, {
    page: 2,
    limit: 1,
    total: 2,
    totalPages: 2,
    hasNext: false,
    hasPrevious: true,
  });
  await studentAAgent.get(`/api/v1/school/spark/prompts/${prompt.id}/activity`).expect(403);
});

test('Subject Teacher nomination and Class Teacher moderation stay relationship scoped', async () => {
  const subjectQueue = await subjectTeacherAgent.get('/api/v1/school/spark/moderation').expect(200);
  const subjectItem = subjectQueue.body.data.items.find((item) => item.id === responseA.id);
  assert.deepEqual(subjectItem.allowedActions, ['NOMINATE']);
  await subjectTeacherAgent
    .patch(`/api/v1/school/spark/responses/${responseA.id}/moderate`)
    .send({ moderation: { action: 'APPROVE' } })
    .expect(403);
  await subjectTeacherAgent
    .patch(`/api/v1/school/spark/responses/${responseA.id}/moderate`)
    .send({ moderation: { action: 'NOMINATE' } })
    .expect(200);
  await teacherBAgent
    .patch(`/api/v1/school/spark/responses/${responseA.id}/moderate`)
    .send({ moderation: { action: 'NOMINATE' } })
    .expect(404);

  const classQueue = await classTeacherAgent.get('/api/v1/school/spark/moderation').expect(200);
  assert.deepEqual(
    classQueue.body.data.items.find((item) => item.id === responseA.id).allowedActions,
    ['APPROVE', 'SKIP', 'NOMINATE'],
  );
  for (const response of [responseA, responseB]) {
    const approved = await classTeacherAgent
      .patch(`/api/v1/school/spark/responses/${response.id}/moderate`)
      .send({ moderation: { action: 'APPROVE' } })
      .expect(200);
    assert.equal(approved.body.data.response.status, 'APPROVED');
  }
  const replay = await classTeacherAgent
    .patch(`/api/v1/school/spark/responses/${responseA.id}/moderate`)
    .send({ moderation: { action: 'APPROVE' } })
    .expect(200);
  assert.equal(replay.body.data.idempotentReplay, true);
});

test('weekly selection is blind until lock and fallback picks longest approved responses once', async () => {
  await subjectTeacherAgent
    .get('/api/v1/school/spark/wall-selection')
    .query({ classSectionId: classSection.id, weekStart })
    .expect(403);
  const blind = await classTeacherAgent
    .get('/api/v1/school/spark/wall-selection')
    .query({ classSectionId: classSection.id, weekStart })
    .expect(200);
  assert.equal(blind.body.data.namesHidden, true);
  assert.equal(blind.body.data.candidates.length, 2);
  const serializedBlind = JSON.stringify(blind.body.data);
  assert.equal(serializedBlind.includes('Spark Student A'), false);
  assert.equal(serializedBlind.includes('Spark Student B'), false);
  assert.equal(serializedBlind.includes(responseA.id), false);
  assert.equal(serializedBlind.includes(responseB.id), false);
  const tokens = blind.body.data.candidates.map((candidate) => candidate.selectionToken);

  const saved = await classTeacherAgent
    .put('/api/v1/school/spark/wall-selection')
    .send({
      selection: {
        classSectionId: classSection.id,
        weekStart,
        selectionTokens: tokens,
      },
    })
    .expect(200);
  selection = saved.body.data;
  assert.equal('responseIds' in selection, false);
  assert.deepEqual(selection.selectionTokens, tokens);
  const locked = await classTeacherAgent
    .post(`/api/v1/school/spark/wall-selection/${selection.id}/lock`)
    .expect(200);
  assert.equal(locked.body.data.selection.namesRevealed, true);
  assert.equal(locked.body.data.selection.responses.length, 2);
  assert.equal(
    locked.body.data.selection.responses.some(
      (response) => response.student.fullName === 'Spark Student A',
    ),
    true,
  );
  const lockReplay = await classTeacherAgent
    .post(`/api/v1/school/spark/wall-selection/${selection.id}/lock`)
    .expect(200);
  assert.equal(lockReplay.body.data.idempotentReplay, true);
  const own = await studentAAgent.get('/api/v1/school/spark/today').expect(200);
  assert.equal(own.body.data.ownResponse.displayStatus, 'FEATURED');

  const oldDate = addDays(weekStart, -7);
  const oldPrompt = await prisma.sparkPrompt.create({
    data: {
      schoolId: schoolA.id,
      classSectionId: classSection.id,
      createdByUserId: classTeacherA.id,
      promptText: 'An older prompt for deterministic fallback selection.',
      promptDate: dateValue(oldDate),
      launchAt: new Date(Date.now() - 5 * DAY_MS),
      deadlineAt: new Date(Date.now() - 49 * 60 * 60 * 1000),
      status: 'CLOSED',
    },
  });
  const oldResponses = await Promise.all([
    prisma.sparkResponse.create({
      data: {
        promptId: oldPrompt.id,
        studentId: studentA.studentProfile.id,
        classSectionId: classSection.id,
        responseText: 'A short valid answer.',
        status: 'APPROVED',
      },
    }),
    prisma.sparkResponse.create({
      data: {
        promptId: oldPrompt.id,
        studentId: studentB.studentProfile.id,
        classSectionId: classSection.id,
        responseText:
          'A much longer valid answer that should be selected first by the documented fallback.',
        status: 'APPROVED',
      },
    }),
  ]);
  const fallback = await principalAgent.post('/api/v1/school/spark/fallback-scan').expect(200);
  assert.equal(fallback.body.data.createdCount, 1);
  const autoSelection = await prisma.sparkWallSelection.findUnique({
    where: {
      classSectionId_weekStart: {
        classSectionId: classSection.id,
        weekStart: dateValue(oldDate),
      },
    },
  });
  assert.equal(autoSelection.autoFeatured, true);
  assert.equal(autoSelection.namesRevealed, true);
  assert.equal(autoSelection.responseIds[0], oldResponses[1].id);
  const replayFallback = await principalAgent
    .post('/api/v1/school/spark/fallback-scan')
    .expect(200);
  assert.equal(replayFallback.body.data.createdCount, 0);

  const audits = await prisma.auditLog.findMany({
    where: { schoolId: schoolA.id, entityType: { in: ['SparkPrompt', 'SparkResponse'] } },
  });
  assert.equal(JSON.stringify(audits).includes(responseText), false);
});

test('own student profile projects enrollment, verified portfolio, Spark stats, and a safe timeline only', async () => {
  const verifiedTitle = `Verified profile achievement ${crypto.randomUUID()}`;
  const pendingTitle = `Pending private achievement ${crypto.randomUUID()}`;
  await prisma.achievement.createMany({
    data: [
      {
        studentId: studentA.studentProfile.id,
        classSectionId: classSection.id,
        submittedByUserId: studentA.id,
        verifiedByTeacherId: classTeacherA.teacherProfile.id,
        title: verifiedTitle,
        category: 'Competition',
        evidenceUrl: 'https://evidence.edusphere.local/verified-profile.pdf',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
      {
        studentId: studentA.studentProfile.id,
        classSectionId: classSection.id,
        submittedByUserId: studentA.id,
        title: pendingTitle,
        category: 'Competition',
        evidenceUrl: 'https://evidence.edusphere.local/pending-profile.pdf',
        status: 'SUBMITTED',
      },
    ],
  });
  await prisma.activityEvent.createMany({
    data: [
      {
        schoolId: schoolA.id,
        studentId: studentA.studentProfile.id,
        type: 'OBSERVATION_LOGGED',
        sourceType: 'PRIVATE_OBSERVATION',
      },
      {
        schoolId: schoolA.id,
        studentId: studentA.studentProfile.id,
        type: 'MANUAL_ADJUSTMENT',
        sourceType: 'PRIVATE_ADJUSTMENT',
      },
    ],
  });
  await classTeacherAgent.get('/api/v1/school/student-profile/me').expect(403);
  await studentAAgent
    .get('/api/v1/school/student-profile/me')
    .query({ activityLimit: 101 })
    .expect(400);
  const response = await studentAAgent
    .get('/api/v1/school/student-profile/me')
    .query({ activityLimit: 50 })
    .expect(200);
  assert.equal(response.body.data.profile.fullName, 'Spark Student A');
  assert.equal(response.body.data.profile.rollNo, 'SP-01');
  assert.equal(response.body.data.enrollment.classSection.displayName, 'Spark Grade 9 A');
  assert.equal(response.body.data.spark.currentStreak, 20);
  assert.equal(response.body.data.spark.goldBadgeEarned, true);
  assert.equal(response.body.data.spark.responseCount, 2);
  assert.deepEqual(
    response.body.data.achievements.map((achievement) => achievement.title),
    [verifiedTitle],
  );
  assert.equal(
    response.body.data.activityTimeline.some((event) => event.type === 'SPARK_ATTEMPTED'),
    true,
  );
  const serialized = JSON.stringify(response.body.data);
  assert.equal(serialized.includes(pendingTitle), false);
  assert.equal(serialized.includes('OBSERVATION_LOGGED'), false);
  assert.equal(serialized.includes('MANUAL_ADJUSTMENT'), false);
  assert.equal(serialized.includes('PRIVATE_OBSERVATION'), false);
  assert.equal(serialized.includes(studentB.id), false);
  assert.equal(serialized.includes('sourceId'), false);
});
