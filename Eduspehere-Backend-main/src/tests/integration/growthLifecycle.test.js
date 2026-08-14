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

const password = 'Growth-Lifecycle7!';
const DAY_MS = 24 * 60 * 60 * 1000;
let school;
let academicYear;
let student;
let teacher;
let unmappedTeacher;
let principal;
let schoolAdmin;
let studentAgent;
let teacherAgent;
let unmappedTeacherAgent;
let principalAgent;
let schoolAdminAgent;
let classSection;
let praiseTag;
let concernTag;
let currentCycle;
let lockedCycle;

const calendarDate = (date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS);
const isoDate = (date) => date.toISOString().slice(0, 10);

const createTenantUser = async ({ schoolId, kind, label }) => {
  const roleSlug = {
    PRINCIPAL: 'principal',
    SCHOOL_ADMIN: 'school-admin',
    TEACHER: 'teacher',
    STUDENT: 'student',
  }[kind];
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug } },
  });
  assert.ok(role);
  const normalizedEmail = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@growth.edusphere.local`;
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
        : kind === 'TEACHER'
          ? { teacherProfile: { create: { schoolId } } }
          : { adminProfile: { create: { schoolId, kind } } }),
    },
    include: { studentProfile: true, teacherProfile: true },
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
  assert.ok(platformAdmin, 'The isolated database must be seeded with a SystemAdmin');
  school = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Growth School ${crypto.randomUUID().slice(0, 8)}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  await prisma.featureFlag.update({
    where: { schoolId_key: { schoolId: school.id, key: 'growth.enabled' } },
    data: { enabled: true },
  });
  [student, teacher, unmappedTeacher, principal, schoolAdmin] = await Promise.all([
    createTenantUser({ schoolId: school.id, kind: 'STUDENT', label: 'Growth Student' }),
    createTenantUser({ schoolId: school.id, kind: 'TEACHER', label: 'Growth Teacher' }),
    createTenantUser({ schoolId: school.id, kind: 'TEACHER', label: 'Unmapped Growth Teacher' }),
    createTenantUser({ schoolId: school.id, kind: 'PRINCIPAL', label: 'Growth Principal' }),
    createTenantUser({ schoolId: school.id, kind: 'SCHOOL_ADMIN', label: 'Growth School Admin' }),
  ]);
  const today = calendarDate(new Date());
  academicYear = await prisma.academicYear.create({
    data: {
      schoolId: school.id,
      name: `Growth ${today.getUTCFullYear()}`,
      startsOn: new Date(Date.UTC(today.getUTCFullYear(), 0, 1)),
      endsOn: new Date(Date.UTC(today.getUTCFullYear(), 11, 31)),
      isCurrent: true,
    },
  });
  const [grade, section] = await Promise.all([
    prisma.gradeLevel.create({
      data: { schoolId: school.id, name: 'Grade 9 Growth', gradeNumber: 9 },
    }),
    prisma.section.create({ data: { schoolId: school.id, name: 'Growth A' } }),
  ]);
  classSection = await prisma.classSection.create({
    data: {
      schoolId: school.id,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Grade 9 Growth A',
      capacity: 40,
    },
  });
  await Promise.all([
    prisma.studentEnrollment.create({
      data: {
        studentId: student.studentProfile.id,
        academicYearId: academicYear.id,
        classSectionId: classSection.id,
        rollNo: '1',
      },
    }),
    prisma.teacherAssignment.create({
      data: {
        teacherId: teacher.teacherProfile.id,
        classSectionId: classSection.id,
        role: 'CLASS_TEACHER',
        isPrimary: true,
      },
    }),
  ]);
  [praiseTag, concernTag] = await Promise.all([
    prisma.observationTag.findUnique({
      where: { schoolId_slug: { schoolId: school.id, slug: 'helpful' } },
    }),
    prisma.observationTag.findUnique({
      where: { schoolId_slug: { schoolId: school.id, slug: 'disruptive' } },
    }),
  ]);
  assert.ok(praiseTag && concernTag);
  [studentAgent, teacherAgent, unmappedTeacherAgent, principalAgent, schoolAdminAgent] =
    await Promise.all([
      login(student),
      login(teacher),
      login(unmappedTeacher),
      login(principal),
      login(schoolAdmin),
    ]);
});

after(async () => {
  await prisma.$disconnect();
});

test('cycles are exactly fifteen days and baseline School Admin can manage them', async () => {
  const today = calendarDate(new Date());
  const historical = await principalAgent
    .post('/api/v1/school/growth/cycles')
    .send({ academicYearId: academicYear.id, startsOn: isoDate(addDays(today, -30)) })
    .expect(201);
  lockedCycle = historical.body.data;
  assert.equal(lockedCycle.status, 'FROZEN');
  const created = await principalAgent
    .post('/api/v1/school/growth/cycles')
    .send({ academicYearId: academicYear.id, startsOn: isoDate(addDays(today, -6)) })
    .expect(201);
  currentCycle = created.body.data;
  assert.equal(
    Math.round((new Date(currentCycle.endsOn) - new Date(currentCycle.startsOn)) / DAY_MS),
    14,
  );
  assert.equal(currentCycle.status, 'OPEN');

  await principalAgent
    .post('/api/v1/school/growth/cycles')
    .send({
      academicYearId: academicYear.id,
      startsOn: isoDate(addDays(today, -2)),
    })
    .expect(409);
  const schoolAdminCycles = await schoolAdminAgent.get('/api/v1/school/growth/cycles').expect(200);
  assert.ok(schoolAdminCycles.body.data.items.some((cycle) => cycle.id === currentCycle.id));
});

test('locked cycle reports and their database evidence are immutable', async () => {
  await principalAgent
    .post(`/api/v1/school/growth/cycles/${lockedCycle.id}/recalculate`)
    .send({ reason: 'Compute the completed historical cycle' })
    .expect(200);
  await principalAgent
    .patch(`/api/v1/school/growth/cycles/${lockedCycle.id}/lock`)
    .send({ reason: 'Final historical report approved' })
    .expect(200);
  await principalAgent
    .post(`/api/v1/school/growth/cycles/${lockedCycle.id}/recalculate`)
    .send({ reason: 'A locked cycle must reject replay' })
    .expect(409);

  const snapshot = await prisma.growthScoreSnapshot.findFirst({
    where: { cycleId: lockedCycle.id, isCurrent: true },
    include: { dimensions: { take: 1 } },
  });
  assert.ok(snapshot?.dimensions[0]);
  await assert.rejects(() =>
    prisma.growthScoreSnapshot.update({
      where: { id: snapshot.id },
      data: { summary: 'Direct mutation must be blocked' },
    }),
  );
  await assert.rejects(() =>
    prisma.dimensionScore.update({
      where: { id: snapshot.dimensions[0].id },
      data: { value: 99 },
    }),
  );
  await assert.rejects(() =>
    prisma.growthCycle.update({
      where: { id: lockedCycle.id },
      data: { cycleNumber: 999 },
    }),
  );
});

test('mapped observations retain the third at zero weight and create anti-abuse controls', async () => {
  await unmappedTeacherAgent
    .post('/api/v1/school/growth/observations')
    .send({
      studentId: student.studentProfile.id,
      tagIds: [praiseTag.id],
      feedback: 'Cannot map this',
      rating: 5,
    })
    .expect(403);
  await teacherAgent
    .post('/api/v1/school/growth/observations')
    .send({
      studentId: student.studentProfile.id,
      tagIds: [praiseTag.id],
      feedback: 'Attempted controlled fields',
      rating: 5,
      type: 'PRAISE',
      weight: 99,
    })
    .expect(400);

  const observations = [];
  for (const [tagId, note] of [
    [praiseTag.id, 'Helpful classroom contribution'],
    [concernTag.id, 'First separate concern event'],
    [concernTag.id, 'Second separate concern event'],
  ]) {
    const response = await teacherAgent
      .post('/api/v1/school/growth/observations')
      .send({
        studentId: student.studentProfile.id,
        tagIds: [tagId],
        feedback: note,
        rating: tagId === concernTag.id ? 2 : 8,
      })
      .expect(201);
    observations.push(response.body.data);
  }
  assert.deepEqual(
    observations.map((observation) => [observation.weighted, observation.weight]),
    [
      [true, 1],
      [true, 1],
      [false, 0],
    ],
  );
  assert.deepEqual(
    observations.map((observation) => observation.awardedPoints),
    [0, 0, 0],
  );
  const observationPointEvent = await prisma.activityEvent.findFirst({
    where: {
      sourceType: 'Observation',
      sourceId: observations[0].id,
    },
  });
  assert.equal(observationPointEvent.points, 0);
  const observationNotifications = await prisma.notification.findMany({
    where: {
      schoolId: school.id,
      sourceType: 'GROWTH_OBSERVATION',
      sourceId: { in: observations.map(({ id }) => id) },
    },
    include: { recipients: true },
  });
  assert.equal(observationNotifications.length, 3);
  assert.equal(
    observationNotifications.every(
      (notification) =>
        notification.actorUserId === teacher.id &&
        notification.recipients.length === 1 &&
        notification.recipients[0].studentId === student.studentProfile.id,
    ),
    true,
  );
  assert.doesNotMatch(
    JSON.stringify(observationNotifications),
    /Helpful classroom contribution|First separate concern event|Second separate concern event/,
  );
  const studentInbox = await studentAgent
    .get('/api/v1/school/notifications')
    .query({ category: 'TEACHER_UPDATE' })
    .expect(200);
  const observationInboxItem = studentInbox.body.data.items.find(
    ({ sourceId }) => sourceId === observations[0].id,
  );
  assert.equal(observationInboxItem.actor.fullName, teacher.fullName);
  assert.equal(observationInboxItem.requiresAcknowledgement, false);
  assert.equal(observations[2].tier2EscalationCreated, true);
  assert.equal(
    observations.some((observation) => observation.coverageAnomalyFlagged),
    true,
  );

  const ownObservations = await studentAgent
    .get('/api/v1/school/growth/me/observations?page=1&limit=20')
    .expect(200);
  assert.equal(ownObservations.body.data.items.length, 3);
  assert.deepEqual(
    ownObservations.body.data.items.map((item) => item.feedback),
    [
      'Second separate concern event',
      'First separate concern event',
      'Helpful classroom contribution',
    ],
  );
  assert.deepEqual(
    ownObservations.body.data.items.map((item) => item.awardedPoints),
    [0, 0, 0],
  );
  assert.equal(ownObservations.body.data.items[0].teacher.fullName, teacher.fullName);
  assert.equal(ownObservations.body.data.items[0].categories[0].label, concernTag.label);
  assert.doesNotMatch(
    JSON.stringify(ownObservations.body),
    /studentId|schoolId|teacherUserId|escalation|incident|sourceId/i,
  );

  const escalation = await prisma.concernEscalation.findUnique({
    where: {
      studentId_cycleId_tier: {
        studentId: student.studentProfile.id,
        cycleId: currentCycle.id,
        tier: 'TIER_2',
      },
    },
  });
  assert.ok(escalation);
  const notification = await prisma.notification.findFirst({
    where: { sourceType: 'GROWTH_TIER2', sourceId: escalation.id, urgent: true },
    include: { recipients: true },
  });
  assert.ok(notification);
  assert.equal(
    notification.recipients.some((recipient) => recipient.userId === principal.id),
    true,
  );
  const thirdFlag = await teacherAgent
    .post('/api/v1/school/growth/observations')
    .send({
      studentId: student.studentProfile.id,
      tagIds: [concernTag.id],
      feedback: 'Third separate concern event',
      rating: 1,
    })
    .expect(201);
  assert.deepEqual([thirdFlag.body.data.weighted, thirdFlag.body.data.weight], [false, 0]);
  const thirdFlagNotification = await prisma.notification.findFirst({
    where: {
      sourceType: 'GROWTH_TIER2_THIRD_FLAG',
      sourceId: escalation.id,
      urgent: true,
    },
    include: { recipients: true },
  });
  assert.ok(thirdFlagNotification);
  assert.equal(
    thirdFlagNotification.recipients.some((recipient) => recipient.userId === principal.id),
    true,
  );
  assert.equal(
    JSON.stringify(thirdFlagNotification).includes('Third separate concern event'),
    false,
  );

  await schoolAdminAgent
    .post('/api/v1/school/growth/incidents')
    .send({
      escalationId: escalation.id,
      title: 'Formal incident before acknowledgement',
      description: 'This attempt must be blocked until an independent acknowledgement exists.',
    })
    .expect(409);
  await principalAgent
    .patch(`/api/v1/school/growth/escalations/${escalation.id}/acknowledge`)
    .send({ reason: 'Independent concern review completed' })
    .expect(200);
  const incident = await schoolAdminAgent
    .post('/api/v1/school/growth/incidents')
    .send({
      escalationId: escalation.id,
      title: 'Confirmed formal incident',
      description: 'The acknowledged concern was independently reviewed and confirmed.',
    })
    .expect(201);
  assert.equal(incident.body.data.conductImpact, -5);
  await schoolAdminAgent
    .post('/api/v1/school/growth/incidents')
    .send({
      escalationId: escalation.id,
      title: 'Duplicate formal incident',
      description: 'A second incident for the same acknowledgement must not be created.',
    })
    .expect(409);

  const beforeCalculation = await studentAgent.get('/api/v1/school/growth/me').expect(200);
  assert.equal(
    beforeCalculation.body.data.timeline.some((item) => item.message === 'A concern was noted.'),
    true,
  );
  assert.equal(JSON.stringify(beforeCalculation.body).includes('Confirmed formal incident'), false);

  const pointHistory = await studentAgent
    .get('/api/v1/school/growth/me/points?page=1&limit=20')
    .expect(200);
  assert.equal(
    pointHistory.body.data.items.some(
      (item) => item.type === 'MANUAL_ADJUSTMENT' && item.points === -5,
    ),
    true,
  );
  assert.equal(
    pointHistory.body.data.summary.earned - pointHistory.body.data.summary.reversed,
    pointHistory.body.data.summary.balance,
  );
  assert.doesNotMatch(
    JSON.stringify(pointHistory.body),
    /studentId|schoolId|actorUserId|sourceId/i,
  );
});

test('manual recalculation appends versions and the student receives only their safe timeline', async () => {
  const first = await principalAgent
    .post(`/api/v1/school/growth/cycles/${currentCycle.id}/recalculate`)
    .send({ reason: 'First controlled cycle calculation' })
    .expect(200);
  assert.equal(first.body.data.studentsCalculated, 1);
  const second = await principalAgent
    .post(`/api/v1/school/growth/cycles/${currentCycle.id}/recalculate`)
    .send({ reason: 'Second controlled cycle calculation' })
    .expect(200);
  assert.equal(second.body.data.studentsCalculated, 1);

  const snapshots = await prisma.growthScoreSnapshot.findMany({
    where: { studentId: student.studentProfile.id, cycleId: currentCycle.id },
    orderBy: { version: 'asc' },
  });
  assert.deepEqual(
    snapshots.map((snapshot) => snapshot.version),
    [1, 2],
  );
  assert.deepEqual(
    snapshots.map((snapshot) => snapshot.isCurrent),
    [false, true],
  );
  assert.ok(snapshots[0].supersededAt);

  const own = await studentAgent.get('/api/v1/school/growth/me').expect(200);
  assert.equal(own.body.data.current.version, 2);
  assert.equal(own.body.data.current.dimensions.length, 4);
  assert.equal(
    own.body.data.timeline.some((item) => item.message === 'A concern was noted.'),
    true,
  );
  const serialized = JSON.stringify(own.body);
  assert.equal(serialized.includes('Confirmed formal incident'), false);
  assert.equal(serialized.includes('independently reviewed and confirmed'), false);
  assert.doesNotMatch(
    serialized,
    /peerScores|classRank|classAverage|atRisk|lowPerformer|studentId/i,
  );
});
