import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import { prisma } from '@/config/app.config.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';
import { ReminderAutomationService } from '@/services/v1/reminderAutomation.service.js';

let schoolA;
let schoolB;
let teacherA;
let teacherB;
let studentA1;
let studentA2;
let studentA3;
let studentA4;
let studentA5;
let studentB;
let classSectionA;
let classSectionB;
let referenceNow;

const createTenantUser = ({ schoolId, kind, label, status = 'ACTIVE' }) =>
  prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      status,
      ...(kind === 'TEACHER'
        ? { teacherProfile: { create: { schoolId } } }
        : { studentProfile: { create: { schoolId } } }),
    },
    include: { teacherProfile: true, studentProfile: true },
  });

const createAcademicScope = async ({ schoolId, students, suffix }) => {
  const academicYear = await prisma.academicYear.create({
    data: {
      schoolId,
      name: `Reminder Year ${suffix}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: {
      schoolId,
      name: `Reminder Grade ${suffix}`,
      gradeNumber: 60 + Number.parseInt(suffix.slice(0, 2), 16),
    },
  });
  const section = await prisma.section.create({
    data: { schoolId, name: `Reminder ${suffix}` },
  });
  const classSection = await prisma.classSection.create({
    data: {
      schoolId,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: `Reminder Class ${suffix}`,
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
  return classSection;
};

const createAdditionalClass = async ({ schoolId, baseClassSectionId, students, suffix }) => {
  const baseClass = await prisma.classSection.findUniqueOrThrow({
    where: { id: baseClassSectionId },
    select: { academicYearId: true },
  });
  const grade = await prisma.gradeLevel.create({
    data: {
      schoolId,
      name: `Reminder Fallback Grade ${suffix}`,
      gradeNumber: 400 + Number.parseInt(suffix.slice(0, 2), 16),
    },
  });
  const section = await prisma.section.create({
    data: { schoolId, name: `Fallback ${suffix}` },
  });
  const classSection = await prisma.classSection.create({
    data: {
      schoolId,
      academicYearId: baseClass.academicYearId,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: `Fallback Class ${suffix}`,
    },
  });
  await prisma.studentEnrollment.createMany({
    data: students.map((student, index) => ({
      studentId: student.studentProfile.id,
      academicYearId: baseClass.academicYearId,
      classSectionId: classSection.id,
      rollNo: `F-${index + 1}`,
      isCurrent: true,
    })),
  });
  return classSection;
};

const createQuiz = ({ schoolId, teacherUserId, classSectionId, title, deadline }) =>
  prisma.quiz.create({
    data: {
      schoolId,
      teacherUserId,
      classSectionId,
      title,
      deadline,
      answerKeyUnlockAt: deadline,
      status: 'PUBLISHED',
    },
  });

const createResource = ({
  schoolId,
  teacherUserId,
  classSectionId,
  studentIds,
  title,
  type = 'NOTE',
  createdAt,
}) =>
  prisma.resource.create({
    data: {
      schoolId,
      teacherUserId,
      classSectionId,
      type,
      targetType: 'WHOLE_CLASS',
      title,
      createdAt,
      audiences: { create: studentIds.map((studentId) => ({ studentId })) },
    },
  });

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  const platformAdmin = await prisma.user.findFirst({
    where: { kind: 'SYSTEM_ADMIN', schoolId: null },
  });
  assert.ok(platformAdmin, 'The isolated database must be seeded with a SystemAdmin');

  const suffix = crypto.randomUUID().slice(0, 8);
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Reminder Automation A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Reminder Automation B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  [teacherA, teacherB, studentA1, studentA2, studentA3, studentA4, studentA5, studentB] =
    await Promise.all([
      createTenantUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Reminder Teacher A' }),
      createTenantUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Reminder Teacher B' }),
      createTenantUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Reminder Student A1' }),
      createTenantUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Reminder Student A2' }),
      createTenantUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Reminder Student A3' }),
      createTenantUser({
        schoolId: schoolA.id,
        kind: 'STUDENT',
        label: 'Reminder Student A4',
        status: 'INACTIVE',
      }),
      createTenantUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Reminder Student A5' }),
      createTenantUser({ schoolId: schoolB.id, kind: 'STUDENT', label: 'Reminder Student B' }),
    ]);
  [classSectionA, classSectionB] = await Promise.all([
    createAcademicScope({
      schoolId: schoolA.id,
      students: [studentA1, studentA2],
      suffix: suffix.slice(0, 2),
    }),
    createAcademicScope({
      schoolId: schoolB.id,
      students: [studentB],
      suffix: suffix.slice(2, 4),
    }),
  ]);
  await createAdditionalClass({
    schoolId: schoolA.id,
    baseClassSectionId: classSectionA.id,
    students: [studentA3, studentA4, studentA5],
    suffix: suffix.slice(4, 6),
  });

  await prisma.configValue.updateMany({
    where: {
      schoolId: schoolA.id,
      key: 'resources.acknowledgement.reminderWindowHours',
    },
    data: { value: 2 },
  });
  referenceNow = new Date();
});

after(async () => {
  await prisma.$disconnect();
});

test('scheduled quiz reminders target only current same-tenant non-attempters inside two hours', async () => {
  const secretTitle = `Private quiz ${crypto.randomUUID()}`;
  const dueQuiz = await createQuiz({
    schoolId: schoolA.id,
    teacherUserId: teacherA.id,
    classSectionId: classSectionA.id,
    title: secretTitle,
    deadline: new Date(referenceNow.getTime() + 90 * 60 * 1000),
  });
  await createQuiz({
    schoolId: schoolA.id,
    teacherUserId: teacherA.id,
    classSectionId: classSectionA.id,
    title: 'Not yet inside the reminder window',
    deadline: new Date(referenceNow.getTime() + 3 * 60 * 60 * 1000),
  });
  const foreignQuiz = await createQuiz({
    schoolId: schoolB.id,
    teacherUserId: teacherB.id,
    classSectionId: classSectionB.id,
    title: 'Foreign tenant quiz',
    deadline: new Date(referenceNow.getTime() + 60 * 60 * 1000),
  });
  await prisma.quizAttempt.create({
    data: {
      quizId: dueQuiz.id,
      studentId: studentA1.studentProfile.id,
      status: 'AUTO_SCORED',
      score: 1,
      maxScore: 1,
      submittedAt: referenceNow,
    },
  });

  const summary = await ReminderAutomationService.processQuizReminders({
    schoolId: schoolA.id,
    now: referenceNow,
  });
  assert.deepEqual(summary, {
    schoolCount: 1,
    candidateCount: 1,
    createdCount: 1,
    replayCount: 0,
    skippedCount: 0,
    recipientCount: 1,
  });

  const notification = await prisma.notification.findFirst({
    where: {
      schoolId: schoolA.id,
      sourceType: 'QUIZ_REMINDER',
      sourceId: dueQuiz.id,
    },
    include: { recipients: true },
  });
  assert.ok(notification);
  assert.deepEqual(
    notification.recipients.map(({ studentId }) => studentId),
    [studentA2.studentProfile.id],
  );
  assert.equal(notification.urgent, true);
  assert.equal(
    await prisma.notification.count({
      where: { schoolId: schoolB.id, sourceType: 'QUIZ_REMINDER' },
    }),
    0,
  );

  const replay = await ReminderAutomationService.sendQuizReminder({
    schoolId: schoolA.id,
    quizId: dueQuiz.id,
    now: referenceNow,
  });
  assert.equal(replay.outcome, 'REPLAY');
  assert.equal(replay.notificationId, notification.id);
  const wrongTenant = await ReminderAutomationService.sendQuizReminder({
    schoolId: schoolA.id,
    quizId: foreignQuiz.id,
    now: referenceNow,
  });
  assert.equal(wrongTenant.outcome, 'NOT_ELIGIBLE');

  const replayScan = await ReminderAutomationService.processQuizReminders({
    schoolId: schoolA.id,
    now: referenceNow,
  });
  assert.equal(replayScan.candidateCount, 0);
  assert.equal(replayScan.createdCount, 0);

  const audit = await prisma.auditLog.findFirst({
    where: { schoolId: schoolA.id, entityType: 'Quiz', entityId: dueQuiz.id },
    orderBy: { createdAt: 'desc' },
  });
  assert.ok(audit);
  assert.equal(audit.actorUserId, null);
  assert.equal(audit.metadata.source, 'scheduled-quiz-reminder');
  assert.equal(JSON.stringify(audit).includes(secretTitle), false);
});

test('scheduled resource reminders honor tenant config and target only unread or pending students', async () => {
  const oldCreatedAt = new Date(referenceNow.getTime() - 3 * 60 * 60 * 1000);
  const noteSecret = `Private resource ${crypto.randomUUID()}`;
  const homeworkSecret = `Private homework ${crypto.randomUUID()}`;
  const audience = [studentA1.studentProfile.id, studentA2.studentProfile.id];
  const note = await createResource({
    schoolId: schoolA.id,
    teacherUserId: teacherA.id,
    classSectionId: classSectionA.id,
    studentIds: audience,
    title: noteSecret,
    createdAt: oldCreatedAt,
  });
  const homework = await createResource({
    schoolId: schoolA.id,
    teacherUserId: teacherA.id,
    classSectionId: classSectionA.id,
    studentIds: audience,
    title: homeworkSecret,
    type: 'HOMEWORK',
    createdAt: oldCreatedAt,
  });
  const completed = await createResource({
    schoolId: schoolA.id,
    teacherUserId: teacherA.id,
    classSectionId: classSectionA.id,
    studentIds: audience,
    title: 'Completed resource',
    createdAt: oldCreatedAt,
  });
  await createResource({
    schoolId: schoolA.id,
    teacherUserId: teacherA.id,
    classSectionId: classSectionA.id,
    studentIds: audience,
    title: 'Resource still inside its configured delay',
    createdAt: new Date(referenceNow.getTime() - 60 * 60 * 1000),
  });
  const foreignResource = await createResource({
    schoolId: schoolB.id,
    teacherUserId: teacherB.id,
    classSectionId: classSectionB.id,
    studentIds: [studentB.studentProfile.id],
    title: 'Foreign tenant resource',
    createdAt: new Date(referenceNow.getTime() - 49 * 60 * 60 * 1000),
  });
  await Promise.all([
    prisma.resourceAcknowledgement.create({
      data: { resourceId: note.id, studentId: studentA1.studentProfile.id },
    }),
    prisma.homeworkSubmission.create({
      data: {
        resourceId: homework.id,
        studentId: studentA1.studentProfile.id,
        status: 'SUBMITTED',
        submittedAt: referenceNow,
      },
    }),
    prisma.resourceAcknowledgement.createMany({
      data: audience.map((studentId) => ({ resourceId: completed.id, studentId })),
    }),
  ]);

  const summary = await ReminderAutomationService.processResourceReminders({
    schoolId: schoolA.id,
    now: referenceNow,
  });
  assert.deepEqual(summary, {
    schoolCount: 1,
    candidateCount: 2,
    createdCount: 2,
    replayCount: 0,
    skippedCount: 0,
    recipientCount: 2,
  });

  const notifications = await prisma.notification.findMany({
    where: {
      schoolId: schoolA.id,
      sourceType: 'RESOURCE_REMINDER',
      sourceId: { in: [note.id, homework.id] },
    },
    include: { recipients: true },
    orderBy: { sourceId: 'asc' },
  });
  assert.equal(notifications.length, 2);
  for (const notification of notifications) {
    assert.deepEqual(
      notification.recipients.map(({ studentId }) => studentId),
      [studentA2.studentProfile.id],
    );
  }
  assert.equal(
    await prisma.notification.count({
      where: { schoolId: schoolB.id, sourceType: 'RESOURCE_REMINDER' },
    }),
    0,
  );

  const replay = await ReminderAutomationService.sendResourceReminder({
    schoolId: schoolA.id,
    resourceId: note.id,
    now: referenceNow,
  });
  assert.equal(replay.outcome, 'REPLAY');
  const wrongTenant = await ReminderAutomationService.sendResourceReminder({
    schoolId: schoolA.id,
    resourceId: foreignResource.id,
    now: referenceNow,
  });
  assert.equal(wrongTenant.outcome, 'NOT_ELIGIBLE');

  const replayScan = await ReminderAutomationService.processResourceReminders({
    schoolId: schoolA.id,
    now: referenceNow,
  });
  assert.equal(replayScan.candidateCount, 0);
  assert.equal(replayScan.createdCount, 0);

  const audits = await prisma.auditLog.findMany({
    where: {
      schoolId: schoolA.id,
      entityType: 'ResourceReminder',
      metadata: { path: ['source'], equals: 'scheduled-resource-reminder' },
    },
  });
  assert.equal(audits.length, 2);
  assert.equal(
    audits.every(({ actorUserId }) => actorUserId === null),
    true,
  );
  const serializedAudits = JSON.stringify(audits);
  assert.equal(serializedAudits.includes(noteSecret), false);
  assert.equal(serializedAudits.includes(homeworkSecret), false);
});

test('Spark streak-risk automation uses the canonical class prompt and one generic evening reminder', async () => {
  const promptDate = new Date('2026-07-12T00:00:00.000Z');
  const previousPromptDate = new Date('2026-07-11T00:00:00.000Z');
  const launchAt = new Date('2026-07-12T02:30:00.000Z');
  const deadlineAt = new Date('2026-07-12T18:30:00.000Z');
  const beforeRiskWindow = new Date('2026-07-12T15:29:00.000Z');
  const riskWindowNow = new Date('2026-07-12T16:00:00.000Z');
  const fallbackSecret = `Fallback prompt ${crypto.randomUUID()}`;
  const classSecret = `Class prompt ${crypto.randomUUID()}`;
  const responseSecret = `Private response ${crypto.randomUUID()}`;

  const fallbackPrompt = await prisma.sparkPrompt.create({
    data: {
      schoolId: schoolA.id,
      createdByUserId: teacherA.id,
      promptText: fallbackSecret,
      promptDate,
      launchAt,
      deadlineAt,
      status: 'SCHEDULED',
    },
  });
  const classPrompt = await prisma.sparkPrompt.create({
    data: {
      schoolId: schoolA.id,
      classSectionId: classSectionA.id,
      createdByUserId: teacherA.id,
      promptText: classSecret,
      promptDate,
      launchAt,
      deadlineAt,
      status: 'SCHEDULED',
    },
  });
  await prisma.sparkStreak.createMany({
    data: [studentA1, studentA2, studentA3, studentA4].map((student, index) => ({
      studentId: student.studentProfile.id,
      currentStreak: index + 1,
      bestStreak: index + 1,
      lastParticipationDate: previousPromptDate,
    })),
  });
  await prisma.sparkResponse.create({
    data: {
      promptId: classPrompt.id,
      studentId: studentA1.studentProfile.id,
      classSectionId: classSectionA.id,
      responseText: responseSecret,
    },
  });

  const tooEarly = await ReminderAutomationService.processSparkStreakRiskReminders({
    schoolId: schoolA.id,
    now: beforeRiskWindow,
  });
  assert.equal(tooEarly.candidateCount, 0);
  assert.equal(tooEarly.createdCount, 0);

  const scans = await Promise.all([
    ReminderAutomationService.processSparkStreakRiskReminders({
      schoolId: schoolA.id,
      now: riskWindowNow,
    }),
    ReminderAutomationService.processSparkStreakRiskReminders({
      schoolId: schoolA.id,
      now: riskWindowNow,
    }),
  ]);
  assert.equal(
    scans.reduce((total, summary) => total + summary.createdCount, 0),
    2,
  );

  const notifications = await prisma.notification.findMany({
    where: {
      schoolId: schoolA.id,
      sourceType: 'SPARK_STREAK_RISK',
      sourceId: { in: [fallbackPrompt.id, classPrompt.id] },
    },
    include: { recipients: true },
  });
  assert.equal(notifications.length, 2);
  const classNotification = notifications.find(({ sourceId }) => sourceId === classPrompt.id);
  const fallbackNotification = notifications.find(({ sourceId }) => sourceId === fallbackPrompt.id);
  assert.ok(classNotification);
  assert.ok(fallbackNotification);
  assert.deepEqual(
    classNotification.recipients.map(({ studentId }) => studentId),
    [studentA2.studentProfile.id],
  );
  assert.deepEqual(
    fallbackNotification.recipients.map(({ studentId }) => studentId),
    [studentA3.studentProfile.id],
  );
  assert.equal(
    notifications.every(
      ({ title, body, urgent }) =>
        title === 'Spark streak at risk' &&
        body ===
          'Today’s Spark prompt is still waiting. Respond before the deadline to keep your participation streak going.' &&
        urgent,
    ),
    true,
  );
  assert.equal(JSON.stringify(notifications).includes(fallbackSecret), false);
  assert.equal(JSON.stringify(notifications).includes(classSecret), false);
  assert.equal(JSON.stringify(notifications).includes(responseSecret), false);

  const replay = await ReminderAutomationService.sendSparkStreakRiskReminder({
    schoolId: schoolA.id,
    promptId: classPrompt.id,
    now: riskWindowNow,
  });
  assert.equal(replay.outcome, 'REPLAY');
  assert.equal(replay.notificationId, classNotification.id);
  const replayScan = await ReminderAutomationService.processSparkStreakRiskReminders({
    schoolId: schoolA.id,
    now: riskWindowNow,
  });
  assert.equal(replayScan.candidateCount, 0);

  const audits = await prisma.auditLog.findMany({
    where: {
      schoolId: schoolA.id,
      entityType: 'SparkPrompt',
      metadata: { path: ['source'], equals: 'scheduled-spark-streak-risk' },
    },
  });
  assert.equal(audits.length, 2);
  assert.equal(
    audits.every(({ actorUserId }) => actorUserId === null),
    true,
  );
  const serializedAudits = JSON.stringify(audits);
  assert.equal(serializedAudits.includes(fallbackSecret), false);
  assert.equal(serializedAudits.includes(classSecret), false);
  assert.equal(serializedAudits.includes(responseSecret), false);
});
