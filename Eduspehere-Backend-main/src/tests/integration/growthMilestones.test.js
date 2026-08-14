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

const password = 'Growth-Milestones7!';
const sensitiveObservation = `private-observation-${crypto.randomUUID()}`;
const DAY_MS = 24 * 60 * 60 * 1000;
let school;
let teacher;
let principal;
let upgradeStudent;
let consistentStudent;
let currentCycle;
let principalAgent;

const day = (offset) => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + offset * DAY_MS,
  );
};

const createUser = async ({ kind, label }) => {
  const role = await prisma.role.findUnique({
    where: {
      schoolId_slug: {
        schoolId: school.id,
        slug: { PRINCIPAL: 'principal', TEACHER: 'teacher', STUDENT: 'student' }[kind],
      },
    },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@growth-milestone.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId: school.id,
      kind,
      fullName: label,
      email,
      normalizedEmail: email,
      passwordHash: hashPassword(password),
      status: 'ACTIVE',
      roles: { create: { roleId: role.id } },
      ...(kind === 'STUDENT'
        ? { studentProfile: { create: { schoolId: school.id } } }
        : kind === 'TEACHER'
          ? { teacherProfile: { create: { schoolId: school.id } } }
          : { adminProfile: { create: { schoolId: school.id, kind } } }),
    },
    include: { studentProfile: true, teacherProfile: true },
  });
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
  school = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Growth Milestone School ${crypto.randomUUID().slice(0, 8)}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  await prisma.featureFlag.update({
    where: { schoolId_key: { schoolId: school.id, key: 'growth.enabled' } },
    data: { enabled: true },
  });
  [teacher, principal, upgradeStudent, consistentStudent] = await Promise.all([
    createUser({ kind: 'TEACHER', label: 'Milestone Class Teacher' }),
    createUser({ kind: 'PRINCIPAL', label: 'Milestone Principal' }),
    createUser({ kind: 'STUDENT', label: 'Upgrade Student' }),
    createUser({ kind: 'STUDENT', label: 'Consistency Student' }),
  ]);

  const [academicYear, grade, section] = await Promise.all([
    prisma.academicYear.create({
      data: {
        schoolId: school.id,
        name: `Milestone Year ${crypto.randomUUID().slice(0, 8)}`,
        startsOn: day(-100),
        endsOn: day(200),
        isCurrent: true,
      },
    }),
    prisma.gradeLevel.create({
      data: { schoolId: school.id, name: 'Milestone Grade 9', gradeNumber: 9 },
    }),
    prisma.section.create({ data: { schoolId: school.id, name: 'Milestone A' } }),
  ]);
  const classSection = await prisma.classSection.create({
    data: {
      schoolId: school.id,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Grade 9 Milestone A',
    },
  });
  const [cycleOne, cycleTwo, cycleThree] = await Promise.all([
    prisma.growthCycle.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        cycleNumber: 1,
        startsOn: day(-60),
        endsOn: day(-46),
        status: 'COMPUTED',
      },
    }),
    prisma.growthCycle.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        cycleNumber: 2,
        startsOn: day(-40),
        endsOn: day(-26),
        status: 'COMPUTED',
      },
    }),
    prisma.growthCycle.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        cycleNumber: 3,
        startsOn: day(-20),
        endsOn: day(-6),
        status: 'FROZEN',
      },
    }),
  ]);
  currentCycle = cycleThree;
  const [needsSupport, building, helpful, supportsPeers] = await Promise.all([
    prisma.growthState.findUnique({ where: { code: 'needs-support' } }),
    prisma.growthState.findUnique({ where: { code: 'building' } }),
    prisma.observationTag.findUnique({
      where: { schoolId_slug: { schoolId: school.id, slug: 'helpful' } },
    }),
    prisma.observationTag.findUnique({
      where: { schoolId_slug: { schoolId: school.id, slug: 'supports-peers' } },
    }),
  ]);
  assert.ok(needsSupport && building && helpful && supportsPeers);
  await Promise.all([
    prisma.studentEnrollment.create({
      data: {
        studentId: upgradeStudent.studentProfile.id,
        academicYearId: academicYear.id,
        classSectionId: classSection.id,
        isCurrent: true,
      },
    }),
    prisma.studentEnrollment.create({
      data: {
        studentId: consistentStudent.studentProfile.id,
        academicYearId: academicYear.id,
        classSectionId: classSection.id,
        isCurrent: true,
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
    prisma.growthScoreSnapshot.create({
      data: {
        studentId: upgradeStudent.studentProfile.id,
        cycleId: cycleTwo.id,
        growthStateId: needsSupport.id,
        overallScore: 2.2,
      },
    }),
    prisma.growthScoreSnapshot.create({
      data: {
        studentId: consistentStudent.studentProfile.id,
        cycleId: cycleOne.id,
        growthStateId: building.id,
        overallScore: 2.8,
      },
    }),
    prisma.growthScoreSnapshot.create({
      data: {
        studentId: consistentStudent.studentProfile.id,
        cycleId: cycleTwo.id,
        growthStateId: building.id,
        overallScore: 2.8,
      },
    }),
    prisma.observation.createMany({
      data: [cycleOne, cycleTwo, cycleThree].flatMap((cycle) =>
        [helpful, supportsPeers].map((tag) => ({
          studentId: consistentStudent.studentProfile.id,
          teacherUserId: teacher.id,
          cycleId: cycle.id,
          tagId: tag.id,
          type: 'PRAISE',
          note: sensitiveObservation,
          rating: 8,
        })),
      ),
    }),
  ]);

  principalAgent = request.agent(app);
  const login = await principalAgent.post('/api/v1/auth/login').send({
    email: principal.email,
    password,
    schoolId: school.id,
  });
  assert.equal(login.status, 200, JSON.stringify(login.body));
});

after(async () => {
  await prisma.$disconnect();
});

test('Growth recalculation awards all documented cycle milestones once with parent-safe badges', async () => {
  const calculate = () =>
    principalAgent
      .post(`/api/v1/school/growth/cycles/${currentCycle.id}/recalculate`)
      .send({ reason: 'Compute documented Growth milestones' });
  const first = await calculate();
  assert.equal(first.status, 200, JSON.stringify(first.body));
  const second = await calculate();
  assert.equal(second.status, 200, JSON.stringify(second.body));

  const badges = await prisma.badgeAward.findMany({
    where: {
      studentId: {
        in: [upgradeStudent.studentProfile.id, consistentStudent.studentProfile.id],
      },
      type: {
        in: ['GROWTH_STATE_UPGRADE', 'GROWTH_STATE_CONSISTENCY', 'CONSISTENT_TEAM_PLAYER'],
      },
    },
    orderBy: { type: 'asc' },
  });
  assert.deepEqual(
    badges.map((badge) => badge.type),
    ['CONSISTENT_TEAM_PLAYER', 'GROWTH_STATE_CONSISTENCY', 'GROWTH_STATE_UPGRADE'],
  );
  assert.equal(
    badges.every((badge) => badge.permanent),
    true,
  );
  assert.equal(
    badges.every((badge) => badge.visibility === 'SCHOOL'),
    true,
  );
  assert.equal(
    badges.find((badge) => badge.type === 'GROWTH_STATE_UPGRADE').metadata.toStateCode,
    'building',
  );

  const notifications = await prisma.notification.findMany({
    where: {
      schoolId: school.id,
      sourceType: { in: badges.map((badge) => badge.type) },
    },
    include: { recipients: true },
  });
  assert.equal(notifications.length, 3);
  assert.equal(
    notifications.every((notification) =>
      notification.recipients.some((recipient) => recipient.userId === teacher.id),
    ),
    true,
  );
  assert.equal(
    notifications.every((notification) =>
      notification.recipients.some((recipient) => recipient.studentId !== null),
    ),
    true,
  );
  assert.equal(JSON.stringify(notifications).includes(sensitiveObservation), false);

  const [events, audits] = await Promise.all([
    prisma.activityEvent.count({
      where: {
        cycleId: currentCycle.id,
        sourceType: { in: badges.map((badge) => badge.type) },
      },
    }),
    prisma.auditLog.findMany({
      where: { schoolId: school.id, metadata: { path: ['source'], equals: 'growth-milestone' } },
    }),
  ]);
  assert.equal(events, 3);
  assert.equal(audits.length, 3);
  assert.equal(JSON.stringify(audits).includes(sensitiveObservation), false);
});
