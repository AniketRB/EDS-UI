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

const password = 'Viewing-As7!';
let schoolA;
let schoolB;
let principalA;
let schoolAdminA;
let teacherA;
let studentA;
let teacherB;
let principalAgent;
let schoolAdminAgent;
let viewingSession;

const roleSlug = (kind) =>
  ({
    PRINCIPAL: 'principal',
    SCHOOL_ADMIN: 'school-admin',
    TEACHER: 'teacher',
    STUDENT: 'student',
  })[kind];

const createUser = async ({ schoolId, kind, label }) => {
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug(kind) } },
  });
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@viewing.edusphere.local`;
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
      ...(['PRINCIPAL', 'SCHOOL_ADMIN'].includes(kind)
        ? { adminProfile: { create: { schoolId, kind } } }
        : kind === 'TEACHER'
          ? { teacherProfile: { create: { schoolId, employeeNo: `VT-${crypto.randomUUID()}` } } }
          : { studentProfile: { create: { schoolId, admissionNo: `VS-${crypto.randomUUID()}` } } }),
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
      { school: { name: `Viewing School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Viewing School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  [principalA, schoolAdminA, teacherA, studentA, teacherB] = await Promise.all([
    createUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Viewing Principal A' }),
    createUser({ schoolId: schoolA.id, kind: 'SCHOOL_ADMIN', label: 'Viewing Admin A' }),
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Viewing Teacher A' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Viewing Student A' }),
    createUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Viewing Teacher B' }),
  ]);
  [principalAgent, schoolAdminAgent] = await Promise.all([login(principalA), login(schoolAdminA)]);

  const academicYear = await prisma.academicYear.create({
    data: {
      schoolId: schoolA.id,
      name: `Viewing Year ${crypto.randomUUID().slice(0, 8)}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: {
      schoolId: schoolA.id,
      name: `Viewing Grade ${crypto.randomUUID().slice(0, 8)}`,
      gradeNumber: 9,
    },
  });
  const section = await prisma.section.create({
    data: { schoolId: schoolA.id, name: `Viewing ${crypto.randomUUID().slice(0, 8)}` },
  });
  const classSection = await prisma.classSection.create({
    data: {
      schoolId: schoolA.id,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Viewing Grade 9 A',
    },
  });
  await Promise.all([
    prisma.teacherAssignment.create({
      data: {
        teacherId: teacherA.teacherProfile.id,
        classSectionId: classSection.id,
        role: 'CLASS_TEACHER',
        isPrimary: true,
      },
    }),
    prisma.studentEnrollment.create({
      data: {
        studentId: studentA.studentProfile.id,
        academicYearId: academicYear.id,
        classSectionId: classSection.id,
        rollNo: 'VA-01',
        isCurrent: true,
      },
    }),
  ]);
});

after(async () => {
  await prisma.$disconnect();
});

test('Principal lists only safe same-tenant Student and Teacher targets', async () => {
  await request(app).get('/api/v1/school/viewing-as/targets').expect(401);
  await schoolAdminAgent.get('/api/v1/school/viewing-as/targets').expect(403);
  const response = await principalAgent
    .get('/api/v1/school/viewing-as/targets')
    .query({ limit: 100 })
    .expect(200);
  assert.equal(
    response.body.data.items.some((target) => target.id === studentA.id),
    true,
  );
  assert.equal(
    response.body.data.items.some((target) => target.id === teacherA.id),
    true,
  );
  assert.equal(
    response.body.data.items.some((target) => target.id === teacherB.id),
    false,
  );
  assert.equal(
    response.body.data.items.some((target) => target.id === principalA.id),
    false,
  );
  const serialized = JSON.stringify(response.body.data.items);
  assert.equal(serialized.includes('@viewing.edusphere.local'), false);
  assert.equal(serialized.includes('password'), false);
  assert.equal(serialized.includes('guardian'), false);
});

test('read-only session projects the target through normal GET routes and blocks every write', async () => {
  await principalAgent
    .post('/api/v1/school/viewing-as/sessions')
    .send({
      session: {
        targetUserId: teacherB.id,
        reason: 'Cross-tenant support attempts must never reveal whether the target exists.',
      },
    })
    .expect(404);

  const started = await principalAgent
    .post('/api/v1/school/viewing-as/sessions')
    .send({
      session: {
        targetUserId: studentA.id,
        reason: 'Reproduce the student navigation issue reported during support triage.',
      },
    })
    .expect(201);
  viewingSession = started.body.data;
  assert.equal(viewingSession.readOnly, true);
  assert.equal(viewingSession.target.id, studentA.id);
  assert.equal(viewingSession.target.kind, 'STUDENT');

  const me = await principalAgent
    .get('/api/v1/auth/me')
    .set('X-Viewing-As-Session', viewingSession.id)
    .expect(200)
    .expect('X-Viewing-As-Mode', 'read-only')
    .expect('Cache-Control', 'no-store');
  assert.equal(me.body.data.id, studentA.id);
  assert.equal(me.body.data.kind, 'STUDENT');
  const profile = await principalAgent
    .get('/api/v1/school/student-profile/me')
    .set('X-Viewing-As-Session', viewingSession.id)
    .expect(200)
    .expect('Cache-Control', 'private, no-store');
  assert.equal(profile.body.data.profile.fullName, studentA.fullName);

  await principalAgent
    .post('/api/v1/school/echo')
    .set('X-Viewing-As-Session', viewingSession.id)
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ echo: { text: 'A support preview must never submit this reflection.' } })
    .expect(403);
  assert.equal(await prisma.echo.count({ where: { studentId: studentA.studentProfile.id } }), 0);

  const stored = await prisma.viewingAsSession.findUnique({ where: { id: viewingSession.id } });
  assert.equal(stored.adminUserId, principalA.id);
  assert.equal(stored.impersonatedUserId, studentA.id);
  assert.equal(stored.readOnly, true);
  assert.equal(stored.reason.includes('support triage'), true);
  const audit = await prisma.auditLog.findFirst({
    where: { entityType: 'ViewingAsSession', entityId: viewingSession.id },
    orderBy: { createdAt: 'asc' },
  });
  assert.equal(audit.action, 'IMPERSONATE');
  assert.equal(JSON.stringify(audit).includes('support triage'), false);
});

test('end is idempotent and ended or expired sessions cannot project a target', async () => {
  const ended = await principalAgent
    .patch(`/api/v1/school/viewing-as/sessions/${viewingSession.id}/end`)
    .expect(200);
  assert.equal(ended.body.data.idempotentReplay, false);
  const replay = await principalAgent
    .patch(`/api/v1/school/viewing-as/sessions/${viewingSession.id}/end`)
    .expect(200);
  assert.equal(replay.body.data.idempotentReplay, true);
  await principalAgent
    .get('/api/v1/auth/me')
    .set('X-Viewing-As-Session', viewingSession.id)
    .expect(403);

  const teacherSession = await principalAgent
    .post('/api/v1/school/viewing-as/sessions')
    .send({
      session: {
        targetUserId: teacherA.id,
        reason: 'Verify the mapped teacher workspace while diagnosing a read-only support issue.',
      },
    })
    .expect(201);
  await principalAgent
    .get('/api/v1/school/teaching-context')
    .set('X-Viewing-As-Session', teacherSession.body.data.id)
    .expect(200);
  await prisma.viewingAsSession.update({
    where: { id: teacherSession.body.data.id },
    data: {
      startedAt: new Date(Date.now() - 60 * 60 * 1000),
      expiresAt: new Date(Date.now() - 1000),
    },
  });
  await principalAgent
    .get('/api/v1/auth/me')
    .set('X-Viewing-As-Session', teacherSession.body.data.id)
    .expect(403);
});
