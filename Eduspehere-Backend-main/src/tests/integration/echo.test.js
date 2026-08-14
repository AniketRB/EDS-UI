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

const password = 'Echo-Workflow7!';
let schoolA;
let schoolB;
let principalA;
let classTeacherA;
let subjectTeacherA;
let teacherB;
let student9;
let student8;
let principalAgent;
let classTeacherAgent;
let subjectTeacherAgent;
let teacherBAgent;
let student9Agent;
let student8Agent;
let class9;
let primaryEcho;
let archivedEcho;
let overdueEcho;
const primaryText = `A named reflection about learning together ${crypto.randomUUID()}`;

const roleSlug = (kind) =>
  ({ PRINCIPAL: 'principal', TEACHER: 'teacher', STUDENT: 'student' })[kind];

const createUser = async ({ schoolId, kind, label }) => {
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug(kind) } },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@echo.edusphere.local`;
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

const setupClass = async ({ schoolId, label, gradeNumber, academicYear = null }) => {
  const suffix = crypto.randomUUID().slice(0, 8);
  const year =
    academicYear ??
    (await prisma.academicYear.create({
      data: {
        schoolId,
        name: `${label} Year ${suffix}`,
        startsOn: new Date('2026-04-01T00:00:00.000Z'),
        endsOn: new Date('2027-03-31T00:00:00.000Z'),
        isCurrent: true,
      },
    }));
  const grade = await prisma.gradeLevel.create({
    data: { schoolId, name: `${label} Grade ${suffix}`, gradeNumber },
  });
  const section = await prisma.section.create({
    data: { schoolId, name: `${label} Section ${suffix}` },
  });
  const classSection = await prisma.classSection.create({
    data: {
      schoolId,
      academicYearId: year.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: `${label} Grade ${gradeNumber}`,
    },
  });
  return { year, classSection };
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
      { school: { name: `Echo School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Echo School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  await prisma.featureFlag.updateMany({
    where: { schoolId: { in: [schoolA.id, schoolB.id] }, key: 'echo.enabled' },
    data: { enabled: true },
  });

  [principalA, classTeacherA, subjectTeacherA, teacherB, student9, student8] = await Promise.all([
    createUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Echo Principal A' }),
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Echo Class Teacher A' }),
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Echo Subject Teacher A' }),
    createUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Echo Teacher B' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Echo Student Grade Nine' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Echo Student Grade Eight' }),
  ]);
  [
    principalAgent,
    classTeacherAgent,
    subjectTeacherAgent,
    teacherBAgent,
    student9Agent,
    student8Agent,
  ] = await Promise.all([
    login(principalA),
    login(classTeacherA),
    login(subjectTeacherA),
    login(teacherB),
    login(student9),
    login(student8),
  ]);

  const grade9Setup = await setupClass({
    schoolId: schoolA.id,
    label: 'Echo Nine',
    gradeNumber: 9,
  });
  const grade8Setup = await setupClass({
    schoolId: schoolA.id,
    label: 'Echo Eight',
    gradeNumber: 8,
    academicYear: grade9Setup.year,
  });
  class9 = grade9Setup.classSection;
  await prisma.studentEnrollment.createMany({
    data: [
      {
        studentId: student9.studentProfile.id,
        academicYearId: grade9Setup.year.id,
        classSectionId: grade9Setup.classSection.id,
        rollNo: 'E-09',
        isCurrent: true,
      },
      {
        studentId: student8.studentProfile.id,
        academicYearId: grade8Setup.year.id,
        classSectionId: grade8Setup.classSection.id,
        rollNo: 'E-08',
        isCurrent: true,
      },
    ],
  });
  await prisma.teacherAssignment.createMany({
    data: [
      {
        teacherId: classTeacherA.teacherProfile.id,
        classSectionId: grade9Setup.classSection.id,
        role: 'CLASS_TEACHER',
        isPrimary: true,
      },
      {
        teacherId: subjectTeacherA.teacherProfile.id,
        classSectionId: grade9Setup.classSection.id,
        role: 'SUBJECT_TEACHER',
      },
    ],
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('Grade 9 student submits one retry-safe named Echo while lower grades are rejected', async () => {
  await request(app).post('/api/v1/school/echo').expect(401);
  await student9Agent
    .post('/api/v1/school/echo')
    .send({ echo: { text: primaryText } })
    .expect(400);
  const idempotencyKey = crypto.randomUUID();
  const created = await student9Agent
    .post('/api/v1/school/echo')
    .set('Idempotency-Key', idempotencyKey)
    .send({ echo: { text: primaryText } })
    .expect(201);
  primaryEcho = created.body.data.echo;
  assert.equal(primaryEcho.displayStatus, 'UNDER_REVIEW');
  assert.equal(primaryEcho.conductBonus, 1);
  assert.equal(created.body.data.idempotentReplay, false);

  const replay = await student9Agent
    .post('/api/v1/school/echo')
    .set('Idempotency-Key', idempotencyKey)
    .send({ echo: { text: primaryText } })
    .expect(201);
  assert.equal(replay.body.data.echo.id, primaryEcho.id);
  assert.equal(replay.body.data.idempotentReplay, true);
  await student9Agent
    .post('/api/v1/school/echo')
    .set('Idempotency-Key', idempotencyKey)
    .send({ echo: { text: 'A conflicting reflection cannot reuse the same retry key.' } })
    .expect(409);
  assert.equal(await prisma.echo.count({ where: { idempotencyKey } }), 1);
  assert.equal(
    await prisma.notificationRecipient.count({
      where: {
        userId: classTeacherA.id,
        notification: {
          sourceType: 'ECHO_SUBMISSION',
          sourceId: primaryEcho.id,
        },
      },
    }),
    1,
  );
  assert.equal(
    await prisma.domainEvent.count({
      where: {
        schoolId: schoolA.id,
        audience: 'USER',
        audienceUserId: classTeacherA.id,
        eventType: 'echo.moderation.requested.v1',
        aggregateId: primaryEcho.id,
      },
    }),
    1,
  );

  await student8Agent
    .post('/api/v1/school/echo')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ echo: { text: 'This lower-grade reflection must be denied by the server.' } })
    .expect(403);
  const mine = await student9Agent.get('/api/v1/school/echo/mine').expect(200);
  assert.equal(mine.body.data.items[0].displayStatus, 'UNDER_REVIEW');
  assert.equal(JSON.stringify(mine.body).includes('archiveReason'), false);
  const emptyFeed = await student9Agent.get('/api/v1/school/echo/feed').expect(200);
  assert.equal(emptyFeed.body.data.pagination.total, 0);
});

test('school configuration can lower Echo eligibility without a code change', async () => {
  const configured = await principalAgent
    .patch('/api/v1/school/configuration')
    .send({
      values: [
        { key: 'echo.participation.minimumGrade', value: 8 },
        { key: 'echo.points.submission', value: 3 },
      ],
    })
    .expect(200);
  const minimumGrade = configured.body.data.values.find(
    (item) => item.key === 'echo.participation.minimumGrade',
  );
  assert.equal(minimumGrade.value, 8);
  assert.equal(minimumGrade.resolvedFrom, 'SCHOOL');

  const configuredSubmission = await student8Agent
    .post('/api/v1/school/echo')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ echo: { text: 'A Grade 8 reflection enabled by school configuration.' } })
    .expect(201);
  assert.equal(configuredSubmission.body.data.echo.conductBonus, 3);

  await principalAgent
    .patch('/api/v1/school/configuration')
    .send({
      values: [
        { key: 'echo.participation.minimumGrade', value: 9 },
        { key: 'echo.points.submission', value: 1 },
      ],
    })
    .expect(200);
});

test('Class Teacher approval publishes to class first and Principal approval publishes school-wide', async () => {
  await principalAgent
    .patch('/api/v1/school/configuration')
    .send({
      values: [
        { key: 'echo.points.classWallPromotion', value: 7 },
        { key: 'echo.points.schoolWallPromotion', value: 13 },
      ],
    })
    .expect(200);
  const queue = await classTeacherAgent.get('/api/v1/school/echo/moderation').expect(200);
  assert.equal(queue.body.data.items[0].id, primaryEcho.id);
  assert.equal(queue.body.data.items[0].student.user.fullName, 'Echo Student Grade Nine');
  const subjectQueue = await subjectTeacherAgent.get('/api/v1/school/echo/moderation').expect(200);
  assert.equal(subjectQueue.body.data.pagination.total, 0);
  await subjectTeacherAgent
    .patch(`/api/v1/school/echo/${primaryEcho.id}/moderate`)
    .send({ moderation: { action: 'PROMOTE_TO_WALL' } })
    .expect(403);
  await teacherBAgent
    .patch(`/api/v1/school/echo/${primaryEcho.id}/moderate`)
    .send({ moderation: { action: 'PROMOTE_TO_WALL' } })
    .expect(404);
  await classTeacherAgent
    .patch(`/api/v1/school/echo/${primaryEcho.id}/moderate`)
    .send({ moderation: { action: 'APPROVE' } })
    .expect(400);

  const approved = await classTeacherAgent
    .patch(`/api/v1/school/echo/${primaryEcho.id}/moderate`)
    .send({ moderation: { action: 'PROMOTE_TO_WALL' } })
    .expect(200);
  assert.equal(approved.body.data.echo.status, 'APPROVED');
  assert.equal(approved.body.data.echo.conductBonus, 8);
  assert.equal(approved.body.data.echo.remark, null);
  assert.equal(approved.body.data.idempotentReplay, false);
  const replay = await classTeacherAgent
    .patch(`/api/v1/school/echo/${primaryEcho.id}/moderate`)
    .send({ moderation: { action: 'PROMOTE_TO_WALL' } })
    .expect(200);
  assert.equal(replay.body.data.idempotentReplay, true);
  await classTeacherAgent
    .patch(`/api/v1/school/echo/${primaryEcho.id}/moderate`)
    .send({
      moderation: {
        action: 'ARCHIVE',
        reason: 'OTHER',
        remark: 'This conflicts with the already saved wall promotion.',
      },
    })
    .expect(409);

  assert.equal(
    await prisma.activityEvent.count({
      where: { sourceType: 'ECHO_CLASS_WALL_PROMOTION', sourceId: primaryEcho.id },
    }),
    1,
  );
  const schoolFeedBeforePrincipal = await student9Agent.get('/api/v1/school/echo/feed').expect(200);
  assert.equal(schoolFeedBeforePrincipal.body.data.pagination.total, 0);
  const classFeed = await classTeacherAgent.get('/api/v1/school/echo/class-feed').expect(200);
  assert.equal(classFeed.body.data.items[0].student.user.fullName, 'Echo Student Grade Nine');
  assert.equal(classFeed.body.data.items[0].text, primaryText);
  const associatedSubjectFeed = await subjectTeacherAgent
    .get('/api/v1/school/echo/class-feed')
    .expect(200);
  assert.equal(associatedSubjectFeed.body.data.items[0].id, primaryEcho.id);
  await subjectTeacherAgent.get('/api/v1/school/echo/school-moderation').expect(403);
  const principalQueue = await principalAgent
    .get('/api/v1/school/echo/school-moderation')
    .expect(200);
  assert.equal(principalQueue.body.data.items[0].id, primaryEcho.id);
  assert.equal(
    await prisma.notificationRecipient.count({
      where: {
        userId: principalA.id,
        notification: {
          sourceType: 'ECHO_SCHOOL_APPROVAL',
          sourceId: primaryEcho.id,
        },
      },
    }),
    1,
  );
  assert.equal(
    await prisma.domainEvent.count({
      where: {
        schoolId: schoolA.id,
        audience: 'SCHOOL_LEADERS',
        eventType: 'echo.school-approval.requested.v1',
        aggregateId: primaryEcho.id,
      },
    }),
    1,
  );
  await classTeacherAgent.patch(`/api/v1/school/echo/${primaryEcho.id}/publish-school`).expect(403);
  const schoolApproval = await principalAgent
    .patch(`/api/v1/school/echo/${primaryEcho.id}/publish-school`)
    .expect(200);
  assert.equal(schoolApproval.body.data.echo.schoolWideVisible, true);
  assert.equal(schoolApproval.body.data.echo.conductBonus, 21);
  assert.equal(schoolApproval.body.data.idempotentReplay, false);
  const schoolApprovalReplay = await principalAgent
    .patch(`/api/v1/school/echo/${primaryEcho.id}/publish-school`)
    .expect(200);
  assert.equal(schoolApprovalReplay.body.data.idempotentReplay, true);
  const feed = await student9Agent.get('/api/v1/school/echo/feed').expect(200);
  assert.equal(feed.body.data.items[0].student.user.fullName, 'Echo Student Grade Nine');
  assert.equal(feed.body.data.items[0].text, primaryText);
  assert.equal(feed.body.data.items[0].student.admissionNo, undefined);
  const foreignFeed = await teacherBAgent.get('/api/v1/school/echo/feed').expect(200);
  assert.equal(foreignFeed.body.data.pagination.total, 0);
  const mine = await student9Agent.get('/api/v1/school/echo/mine').expect(200);
  assert.equal(mine.body.data.items[0].displayStatus, 'PUBLISHED');
  assert.equal(mine.body.data.items[0].conductBonus, 21);
  assert.equal(mine.body.data.items[0].remark, null);
  await principalAgent
    .patch('/api/v1/school/configuration')
    .send({
      values: [
        { key: 'echo.points.classWallPromotion', value: 10 },
        { key: 'echo.points.schoolWallPromotion', value: 10 },
      ],
    })
    .expect(200);
  assert.equal(
    await prisma.domainEvent.count({
      where: {
        schoolId: schoolA.id,
        eventType: 'echo.school-feed.changed.v1',
        aggregateId: primaryEcho.id,
      },
    }),
    1,
  );
  assert.equal(
    await prisma.domainEvent.count({
      where: {
        schoolId: schoolA.id,
        audience: 'USER',
        audienceUserId: student9.id,
        eventType: 'echo.student-status.changed.v1',
        aggregateId: primaryEcho.id,
      },
    }),
    2,
  );
});

test('archived Echo stays neutral, private, and becomes Not Featured only after seven days', async () => {
  await principalAgent
    .patch('/api/v1/school/configuration')
    .send({ values: [{ key: 'echo.points.submission', value: 4 }] })
    .expect(200);
  archivedEcho = (
    await student9Agent
      .post('/api/v1/school/echo')
      .set('Idempotency-Key', crypto.randomUUID())
      .send({ echo: { text: 'A second reflection for the neutral archive workflow.' } })
      .expect(201)
  ).body.data.echo;
  assert.equal(archivedEcho.conductBonus, 4);
  await principalAgent
    .patch('/api/v1/school/configuration')
    .send({ values: [{ key: 'echo.points.submission', value: 1 }] })
    .expect(200);
  const discarded = await classTeacherAgent
    .patch(`/api/v1/school/echo/${archivedEcho.id}/moderate`)
    .send({
      moderation: {
        action: 'ARCHIVE',
        reason: 'NOT_SUITABLE',
        remark: 'This entry needs a private supportive conversation first.',
      },
    })
    .expect(200);
  assert.equal(discarded.body.data.echo.conductBonus, 0);
  const discardReplay = await classTeacherAgent
    .patch(`/api/v1/school/echo/${archivedEcho.id}/moderate`)
    .send({
      moderation: {
        action: 'ARCHIVE',
        reason: 'NOT_SUITABLE',
        remark: 'This entry needs a private supportive conversation first.',
      },
    })
    .expect(200);
  assert.equal(discardReplay.body.data.idempotentReplay, true);
  const discardedRecord = await prisma.echo.findUnique({ where: { id: archivedEcho.id } });
  assert.equal(discardedRecord.conductBonus, 0);
  assert.equal(
    discardedRecord.moderationRemark,
    'This entry needs a private supportive conversation first.',
  );
  const reversal = await prisma.activityEvent.findFirst({
    where: { type: 'ECHO_DISCARDED', sourceId: archivedEcho.id },
  });
  assert.equal(reversal.points, -4);
  assert.equal(
    await prisma.activityEvent.count({
      where: { type: 'ECHO_DISCARDED', sourceId: archivedEcho.id },
    }),
    1,
  );
  let mine = await student9Agent.get('/api/v1/school/echo/mine').expect(200);
  let archived = mine.body.data.items.find((item) => item.id === archivedEcho.id);
  assert.equal(archived.displayStatus, 'UNDER_REVIEW');
  assert.equal('archiveReason' in archived, false);
  await prisma.echo.update({
    where: { id: archivedEcho.id },
    data: { createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) },
  });
  mine = await student9Agent.get('/api/v1/school/echo/mine').expect(200);
  archived = mine.body.data.items.find((item) => item.id === archivedEcho.id);
  assert.equal(archived.displayStatus, 'NOT_FEATURED');
  assert.equal(JSON.stringify(archived).toLowerCase().includes('reject'), false);
  const feed = await student9Agent.get('/api/v1/school/echo/feed').expect(200);
  assert.equal(
    feed.body.data.items.some((item) => item.id === archivedEcho.id),
    false,
  );
  await student9Agent.delete(`/api/v1/school/echo/${archivedEcho.id}`).expect(404);
});

test('48-hour overdue scan alerts administrators once without copying reflection text', async () => {
  const overdueText = `Overdue private Echo text ${crypto.randomUUID()}`;
  overdueEcho = (
    await student9Agent
      .post('/api/v1/school/echo')
      .set('Idempotency-Key', crypto.randomUUID())
      .send({ echo: { text: overdueText } })
      .expect(201)
  ).body.data.echo;
  await prisma.echo.update({
    where: { id: overdueEcho.id },
    data: { createdAt: new Date(Date.now() - 49 * 60 * 60 * 1000) },
  });
  await subjectTeacherAgent.post('/api/v1/school/echo/overdue-scan').expect(403);
  const scan = await principalAgent.post('/api/v1/school/echo/overdue-scan').expect(200);
  assert.equal(scan.body.data.createdCount, 1);
  const replay = await principalAgent.post('/api/v1/school/echo/overdue-scan').expect(200);
  assert.equal(replay.body.data.replayCount, 1);
  assert.equal(
    await prisma.notification.count({
      where: { sourceType: 'ECHO_OVERDUE', sourceId: overdueEcho.id },
    }),
    1,
  );
  assert.equal(
    await prisma.domainEvent.count({
      where: {
        schoolId: schoolA.id,
        audience: 'SCHOOL_LEADERS',
        eventType: 'echo.moderation.overdue.v1',
        aggregateId: overdueEcho.id,
      },
    }),
    1,
  );
  const inbox = await principalAgent
    .get('/api/v1/school/notifications')
    .query({ category: 'SPARK_ECHO' })
    .expect(200);
  assert.equal(
    inbox.body.data.items.some((item) => item.sourceId === overdueEcho.id),
    true,
  );
  const audits = await prisma.auditLog.findMany({
    where: { schoolId: schoolA.id, entityType: 'Echo' },
  });
  const serialized = JSON.stringify(audits);
  assert.equal(serialized.includes(primaryText), false);
  assert.equal(serialized.includes(overdueText), false);
  assert.equal(serialized.includes('thoughtful collaboration'), false);
});

test('school-local daily Echo limit is configurable from one through ten', async () => {
  await principalAgent
    .patch('/api/v1/school/configuration')
    .send({ values: [{ key: 'echo.participation.maxSubmissionsPerDay', value: 11 }] })
    .expect(400);
  await principalAgent
    .patch('/api/v1/school/configuration')
    .send({ values: [{ key: 'echo.participation.maxSubmissionsPerDay', value: 1 }] })
    .expect(200);
  const limited = await student9Agent
    .post('/api/v1/school/echo')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ echo: { text: 'This reflection is safely held back by the daily school limit.' } })
    .expect(429);
  assert.match(limited.body.message, /daily Echo limit of 1/i);
  await principalAgent
    .patch('/api/v1/school/configuration')
    .send({ values: [{ key: 'echo.participation.maxSubmissionsPerDay', value: 5 }] })
    .expect(200);
});
