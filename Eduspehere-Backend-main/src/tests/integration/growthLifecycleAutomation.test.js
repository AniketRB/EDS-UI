import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import v1Routes from '@/routes/v1/index.js';
import { GrowthLifecycleAutomationService } from '@/services/v1/growthLifecycleAutomation.service.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', v1Routes);

const password = 'Growth-Automation7!';
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
let school;
let foreignSchool;
let student;
let principal;
let schoolAdmin;
let dueCycle;
let missedCycle;
let overdueCycle;
let foreignDueCycle;
let overdueConcern;
let recentConcern;
let acknowledgedConcern;
let principalAgent;

const day = (offset = 0) => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + offset * DAY_MS,
  );
};

const createTenantUser = async ({ schoolId, kind, label, status = 'ACTIVE' }) => {
  const roleSlug = {
    PRINCIPAL: 'principal',
    SCHOOL_ADMIN: 'school-admin',
    STUDENT: 'student',
  }[kind];
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug } },
  });
  assert.ok(role);
  const normalizedEmail = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@growth-automation.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      email: normalizedEmail,
      normalizedEmail,
      passwordHash: hashPassword(password),
      status,
      roles: { create: { roleId: role.id } },
      ...(kind === 'STUDENT'
        ? { studentProfile: { create: { schoolId, admissionNo: `AUTO-${crypto.randomUUID()}` } } }
        : { adminProfile: { create: { schoolId, kind } } }),
    },
    include: { studentProfile: true },
  });
};

const provisionSchool = async (platformAdmin, label) =>
  (
    await OnboardingService.createSchoolTenant(
      { school: { name: `${label} ${crypto.randomUUID().slice(0, 8)}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

const createAcademicContext = async (schoolId, label) => {
  const [academicYear, grade, section] = await Promise.all([
    prisma.academicYear.create({
      data: {
        schoolId,
        name: `${label} ${day().getUTCFullYear()}`,
        startsOn: new Date(Date.UTC(day().getUTCFullYear(), 0, 1)),
        endsOn: new Date(Date.UTC(day().getUTCFullYear(), 11, 31)),
        isCurrent: true,
      },
    }),
    prisma.gradeLevel.create({
      data: { schoolId, name: `${label} Grade 9`, gradeNumber: 9 },
    }),
    prisma.section.create({ data: { schoolId, name: `${label} A` } }),
  ]);
  const classSection = await prisma.classSection.create({
    data: {
      schoolId,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: `${label} Grade 9 A`,
    },
  });
  return { academicYear, classSection };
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
  [school, foreignSchool] = await Promise.all([
    provisionSchool(platformAdmin, 'Growth Automation School'),
    provisionSchool(platformAdmin, 'Foreign Growth Automation School'),
  ]);
  await Promise.all([
    prisma.featureFlag.update({
      where: { schoolId_key: { schoolId: school.id, key: 'growth.enabled' } },
      data: { enabled: true },
    }),
    prisma.featureFlag.update({
      where: { schoolId_key: { schoolId: foreignSchool.id, key: 'growth.enabled' } },
      data: { enabled: true },
    }),
  ]);
  [student, principal, schoolAdmin] = await Promise.all([
    createTenantUser({ schoolId: school.id, kind: 'STUDENT', label: 'Automation Student' }),
    createTenantUser({ schoolId: school.id, kind: 'PRINCIPAL', label: 'Automation Principal' }),
    createTenantUser({ schoolId: school.id, kind: 'SCHOOL_ADMIN', label: 'Automation Admin' }),
    createTenantUser({
      schoolId: school.id,
      kind: 'PRINCIPAL',
      label: 'Inactive Automation Principal',
      status: 'INACTIVE',
    }),
  ]);
  const [{ academicYear, classSection }, foreignContext] = await Promise.all([
    createAcademicContext(school.id, 'Automation'),
    createAcademicContext(foreignSchool.id, 'Foreign Automation'),
  ]);
  await prisma.studentEnrollment.create({
    data: {
      studentId: student.studentProfile.id,
      academicYearId: academicYear.id,
      classSectionId: classSection.id,
      rollNo: 'AUTO-01',
    },
  });
  [missedCycle, overdueCycle, dueCycle, foreignDueCycle] = await Promise.all([
    prisma.growthCycle.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        cycleNumber: 1,
        startsOn: day(-40),
        endsOn: day(-26),
        status: 'PLANNED',
      },
    }),
    prisma.growthCycle.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        cycleNumber: 2,
        startsOn: day(-20),
        endsOn: day(-6),
        status: 'OPEN',
      },
    }),
    prisma.growthCycle.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        cycleNumber: 3,
        startsOn: day(),
        endsOn: day(14),
        status: 'PLANNED',
      },
    }),
    prisma.growthCycle.create({
      data: {
        schoolId: foreignSchool.id,
        academicYearId: foreignContext.academicYear.id,
        cycleNumber: 1,
        startsOn: day(),
        endsOn: day(14),
        status: 'PLANNED',
      },
    }),
  ]);
  const now = new Date();
  [overdueConcern, recentConcern, acknowledgedConcern] = await Promise.all([
    prisma.concernEscalation.create({
      data: {
        studentId: student.studentProfile.id,
        cycleId: overdueCycle.id,
        tier: 'TIER_2',
        status: 'ESCALATED',
        openedAt: new Date(now.getTime() - 49 * HOUR_MS),
        metadata: { privateNote: 'This content must never enter the reminder.' },
      },
    }),
    prisma.concernEscalation.create({
      data: {
        studentId: student.studentProfile.id,
        cycleId: missedCycle.id,
        tier: 'TIER_2',
        status: 'ESCALATED',
        openedAt: new Date(now.getTime() - 47 * HOUR_MS),
      },
    }),
    prisma.concernEscalation.create({
      data: {
        studentId: student.studentProfile.id,
        cycleId: dueCycle.id,
        tier: 'TIER_2',
        status: 'APPROVED',
        acknowledgedByUserId: principal.id,
        openedAt: new Date(now.getTime() - 72 * HOUR_MS),
      },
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

test('scheduled lifecycle is tenant-scoped, concurrent-safe, and leaves computed cycles manually recalculable', async () => {
  const now = new Date();
  const results = await Promise.all([
    GrowthLifecycleAutomationService.processScheduledLifecycle({ schoolId: school.id, now }),
    GrowthLifecycleAutomationService.processScheduledLifecycle({ schoolId: school.id, now }),
  ]);
  assert.equal(
    results.reduce((total, result) => total + result.cycles.openedCount, 0),
    1,
  );
  assert.equal(
    results.reduce((total, result) => total + result.cycles.frozenCount, 0),
    1,
  );
  assert.equal(
    results.reduce((total, result) => total + result.cycles.computedCount, 0),
    2,
  );

  const [due, missed, overdue, foreign] = await Promise.all([
    prisma.growthCycle.findUnique({ where: { id: dueCycle.id } }),
    prisma.growthCycle.findUnique({ where: { id: missedCycle.id } }),
    prisma.growthCycle.findUnique({ where: { id: overdueCycle.id } }),
    prisma.growthCycle.findUnique({ where: { id: foreignDueCycle.id } }),
  ]);
  assert.equal(due.status, 'OPEN');
  assert.equal(missed.status, 'COMPUTED');
  assert.equal(overdue.status, 'COMPUTED');
  assert.equal(foreign.status, 'PLANNED');
  assert.equal(missed.lockedAt, null);
  assert.equal(overdue.lockedAt, null);

  const snapshotsBeforeManual = await prisma.growthScoreSnapshot.findMany({
    where: {
      studentId: student.studentProfile.id,
      cycleId: { in: [missedCycle.id, overdueCycle.id] },
    },
  });
  assert.equal(snapshotsBeforeManual.length, 2);
  const automaticAudits = await prisma.auditLog.findMany({
    where: {
      schoolId: school.id,
      actorUserId: null,
      entityType: 'GrowthCycle',
      entityId: { in: [dueCycle.id, missedCycle.id, overdueCycle.id] },
    },
    select: { actorUserId: true, metadata: true },
  });
  assert.equal(automaticAudits.length >= 3, true);
  assert.equal(
    automaticAudits.every(({ actorUserId }) => actorUserId === null),
    true,
  );

  await principalAgent
    .post(`/api/v1/school/growth/cycles/${overdueCycle.id}/recalculate`)
    .send({ reason: 'Principal force-recalculation after scheduled snapshot' })
    .expect(200);
  const versions = await prisma.growthScoreSnapshot.findMany({
    where: { studentId: student.studentProfile.id, cycleId: overdueCycle.id },
    orderBy: { version: 'asc' },
    select: { version: true, isCurrent: true },
  });
  assert.deepEqual(versions, [
    { version: 1, isCurrent: false },
    { version: 2, isCurrent: true },
  ]);

  const replay = await GrowthLifecycleAutomationService.processScheduledLifecycle({
    schoolId: school.id,
    now,
  });
  assert.equal(replay.cycles.computedCount, 0);
  assert.equal(
    await prisma.growthScoreSnapshot.count({
      where: { studentId: student.studentProfile.id, cycleId: overdueCycle.id },
    }),
    2,
  );
});

test('48-hour Tier 2 escalation is Principal-only, content-free, permanent, and idempotent', async () => {
  const notifications = await prisma.notification.findMany({
    where: {
      schoolId: school.id,
      sourceType: 'GROWTH_TIER2_OVERDUE',
      sourceId: overdueConcern.id,
    },
    include: { recipients: true },
  });
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].archivedAt, null);
  assert.equal(notifications[0].urgent, true);
  assert.equal(notifications[0].recipients.length, 1);
  assert.equal(notifications[0].recipients[0].userId, principal.id);
  assert.notEqual(notifications[0].recipients[0].userId, schoolAdmin.id);
  const payload = `${notifications[0].title} ${notifications[0].body}`;
  assert.equal(payload.includes(student.fullName), false);
  assert.equal(payload.includes('This content must never enter the reminder.'), false);
  assert.equal(
    await prisma.notification.count({
      where: {
        schoolId: school.id,
        sourceType: 'GROWTH_TIER2_OVERDUE',
        sourceId: { in: [recentConcern.id, acknowledgedConcern.id] },
      },
    }),
    0,
  );
  const audit = await prisma.auditLog.findFirst({
    where: {
      schoolId: school.id,
      entityType: 'ConcernEscalation',
      entityId: overdueConcern.id,
      metadata: { equals: { source: 'scheduled-growth-tier2-overdue' } },
    },
  });
  assert.equal(audit.actorUserId, null);
  assert.equal(JSON.stringify(audit.after).includes('studentId'), false);
  assert.equal(JSON.stringify(audit.after).includes('privateNote'), false);

  await GrowthLifecycleAutomationService.processScheduledLifecycle({
    schoolId: school.id,
    now: new Date(),
  });
  assert.equal(
    await prisma.notification.count({
      where: {
        schoolId: school.id,
        sourceType: 'GROWTH_TIER2_OVERDUE',
        sourceId: overdueConcern.id,
      },
    }),
    1,
  );
});
