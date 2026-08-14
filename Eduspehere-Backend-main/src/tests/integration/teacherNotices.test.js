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

const password = 'Teacher-Notice7!';
let platformAdmin;
let schoolA;
let schoolB;
let principal;
let teacherA;
let teacherB;
let studentA1;
let studentA2;
let studentA3;
let inactiveStudent;
let studentB;
let principalAgent;
let teacherAgent;
let teacherBAgent;
let studentA1Agent;
let studentA2Agent;
let studentA3Agent;
let inactiveStudentAgent;
let studentBAgent;
let classA1;
let classA2;
let classB;

const createUser = async ({ schoolId, kind, label }) => {
  const roleSlug = {
    PRINCIPAL: 'principal',
    TEACHER: 'teacher',
    STUDENT: 'student',
  }[kind];
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug } },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@teacher-notices.edusphere.local`;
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

const createAcademicContext = async ({ schoolId, suffix, gradeNumber, classNames }) => {
  const compactSuffix = suffix.slice(-12);
  const academicYear = await prisma.academicYear.create({
    data: {
      schoolId,
      name: `Notice Year ${compactSuffix}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: {
      schoolId,
      name: `Notice Grade ${compactSuffix}`,
      gradeNumber,
    },
  });
  const sections = await Promise.all(
    classNames.map((_, index) =>
      prisma.section.create({
        data: { schoolId, name: `Notice ${index + 1} ${compactSuffix}` },
      }),
    ),
  );
  const classes = await Promise.all(
    classNames.map((displayName, index) =>
      prisma.classSection.create({
        data: {
          schoolId,
          academicYearId: academicYear.id,
          gradeLevelId: grade.id,
          sectionId: sections[index].id,
          displayName,
        },
      }),
    ),
  );
  return { academicYear, classes };
};

const inbox = (agent) =>
  agent.get('/api/v1/school/notifications').query({ category: 'TEACHER_UPDATE' });

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  platformAdmin = await prisma.user.findFirst({ where: { kind: 'SYSTEM_ADMIN', schoolId: null } });
  assert.ok(platformAdmin);
  const suffix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Teacher Notice School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Teacher Notice School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  [principal, teacherA, teacherB, studentA1, studentA2, studentA3, inactiveStudent, studentB] =
    await Promise.all([
      createUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Notice Principal' }),
      createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Notice Teacher A' }),
      createUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Notice Teacher B' }),
      createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Notice Student A1' }),
      createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Notice Student A2' }),
      createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Notice Student A3' }),
      createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Notice Inactive Student' }),
      createUser({ schoolId: schoolB.id, kind: 'STUDENT', label: 'Notice Student B' }),
    ]);
  [
    principalAgent,
    teacherAgent,
    teacherBAgent,
    studentA1Agent,
    studentA2Agent,
    studentA3Agent,
    inactiveStudentAgent,
    studentBAgent,
  ] = await Promise.all([
    login(principal),
    login(teacherA),
    login(teacherB),
    login(studentA1),
    login(studentA2),
    login(studentA3),
    login(inactiveStudent),
    login(studentB),
  ]);

  const contextA = await createAcademicContext({
    schoolId: schoolA.id,
    suffix: `A-${suffix}`,
    gradeNumber: 8,
    classNames: ['Grade 8 Notice A', 'Grade 8 Notice B'],
  });
  [classA1, classA2] = contextA.classes;
  const contextB = await createAcademicContext({
    schoolId: schoolB.id,
    suffix: `B-${suffix}`,
    gradeNumber: 9,
    classNames: ['Grade 9 Notice A'],
  });
  [classB] = contextB.classes;

  const subject = await prisma.subject.create({
    data: {
      schoolId: schoolA.id,
      name: `Notice Science ${suffix}`,
      code: `NOTICE-${crypto.randomUUID().slice(0, 8)}`,
    },
  });
  const classSubject = await prisma.classSubject.create({
    data: { classSectionId: classA2.id, subjectId: subject.id },
  });
  await Promise.all([
    prisma.teacherAssignment.create({
      data: {
        teacherId: teacherA.teacherProfile.id,
        classSectionId: classA1.id,
        role: 'CLASS_TEACHER',
        isPrimary: true,
      },
    }),
    prisma.subjectTeacherMapping.create({
      data: {
        teacherId: teacherA.teacherProfile.id,
        classSubjectId: classSubject.id,
        isPrimary: true,
      },
    }),
    prisma.teacherAssignment.create({
      data: {
        teacherId: teacherB.teacherProfile.id,
        classSectionId: classB.id,
        role: 'CLASS_TEACHER',
        isPrimary: true,
      },
    }),
  ]);
  await prisma.studentEnrollment.createMany({
    data: [
      {
        studentId: studentA1.studentProfile.id,
        academicYearId: contextA.academicYear.id,
        classSectionId: classA1.id,
        rollNo: 'N-01',
        isCurrent: true,
      },
      {
        studentId: studentA2.studentProfile.id,
        academicYearId: contextA.academicYear.id,
        classSectionId: classA1.id,
        rollNo: 'N-02',
        isCurrent: true,
      },
      {
        studentId: studentA3.studentProfile.id,
        academicYearId: contextA.academicYear.id,
        classSectionId: classA2.id,
        rollNo: 'N-03',
        isCurrent: true,
      },
      {
        studentId: inactiveStudent.studentProfile.id,
        academicYearId: contextA.academicYear.id,
        classSectionId: classA2.id,
        rollNo: 'N-04',
        isCurrent: false,
      },
      {
        studentId: studentB.studentProfile.id,
        academicYearId: contextB.academicYear.id,
        classSectionId: classB.id,
        rollNo: 'B-01',
        isCurrent: true,
      },
    ],
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('compose permission is teacher-only for existing system roles and new schools', async () => {
  const missingSystemTeacherPermissions = await prisma.role.count({
    where: {
      slug: 'teacher',
      isSystem: true,
      permissions: { none: { permission: { slug: 'notifications:compose' } } },
    },
  });
  assert.equal(missingSystemTeacherPermissions, 0);

  const [teacherRole, principalRole] = await Promise.all([
    prisma.role.findUnique({
      where: { schoolId_slug: { schoolId: schoolA.id, slug: 'teacher' } },
      select: { permissions: { select: { permission: { select: { slug: true } } } } },
    }),
    prisma.role.findUnique({
      where: { schoolId_slug: { schoolId: schoolA.id, slug: 'principal' } },
      select: { permissions: { select: { permission: { select: { slug: true } } } } },
    }),
  ]);
  assert.equal(
    teacherRole.permissions.some(({ permission }) => permission.slug === 'notifications:compose'),
    true,
  );
  assert.equal(
    principalRole.permissions.some(({ permission }) => permission.slug === 'notifications:compose'),
    false,
  );

  const payload = {
    notice: {
      targetType: 'WHOLE_CLASS',
      classSectionId: classA1.id,
      subject: 'Access boundary notice',
      body: 'Only a canonical Teacher with compose permission may send this.',
    },
  };
  await request(app).post('/api/v1/school/notifications/notices').send(payload).expect(401);
  await principalAgent
    .post('/api/v1/school/notifications/notices')
    .set('Idempotency-Key', crypto.randomUUID())
    .send(payload)
    .expect(403);
  await studentA1Agent
    .post('/api/v1/school/notifications/notices')
    .set('Idempotency-Key', crypto.randomUUID())
    .send(payload)
    .expect(403);
  await teacherAgent.post('/api/v1/school/notifications/notices').send(payload).expect(400);
  await teacherAgent
    .post('/api/v1/school/notifications/notices')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ notice: { ...payload.notice, schoolId: schoolB.id, teacherUserId: teacherB.id } })
    .expect(400);

  const viewingAs = await principalAgent
    .post('/api/v1/school/viewing-as/sessions')
    .send({
      session: {
        targetUserId: teacherA.id,
        reason: 'Confirm the teacher notification workspace without permitting support writes.',
      },
    })
    .expect(201);
  const countBeforeViewingAsWrite = await prisma.teacherNotice.count({
    where: { schoolId: schoolA.id },
  });
  await principalAgent
    .post('/api/v1/school/notifications/notices')
    .set('X-Viewing-As-Session', viewingAs.body.data.id)
    .set('Idempotency-Key', crypto.randomUUID())
    .send(payload)
    .expect(403);
  assert.equal(
    await prisma.teacherNotice.count({ where: { schoolId: schoolA.id } }),
    countBeforeViewingAsWrite,
  );
});

test('whole-class notice is permanent, privacy-safe, and retry-safe', async () => {
  const key = crypto.randomUUID();
  const payload = {
    notice: {
      targetType: 'WHOLE_CLASS',
      classSectionId: classA1.id,
      subject: 'Science workbook reminder',
      urgent: true,
      body: 'Bring the completed science workbook tomorrow.',
    },
  };
  const created = await teacherAgent
    .post('/api/v1/school/notifications/notices')
    .set('Idempotency-Key', key)
    .send(payload)
    .expect(201);
  const safeNotice = created.body.data.notice;
  assert.equal(created.body.data.idempotentReplay, false);
  assert.equal(safeNotice.recipientCount, 2);
  assert.deepEqual(safeNotice.classes, [{ displayName: classA1.displayName }]);
  for (const sensitiveField of [
    'schoolId',
    'teacherUserId',
    'notificationId',
    'requestHash',
    'idempotencyKey',
    'students',
  ]) {
    assert.equal(safeNotice[sensitiveField], undefined);
  }

  const replay = await teacherAgent
    .post('/api/v1/school/notifications/notices')
    .set('Idempotency-Key', key)
    .send(payload)
    .expect(201);
  assert.equal(replay.body.data.notice.id, safeNotice.id);
  assert.equal(replay.body.data.idempotentReplay, true);
  await teacherAgent
    .post('/api/v1/school/notifications/notices')
    .set('Idempotency-Key', key)
    .send({ notice: { ...payload.notice, body: 'A conflicting retry must be rejected.' } })
    .expect(409);

  const stored = await prisma.teacherNotice.findUnique({
    where: { id: safeNotice.id },
    include: {
      notification: { include: { recipients: true, classAudiences: true } },
      students: true,
      classTargets: true,
    },
  });
  assert.equal(stored.notification.audienceSize, 2);
  assert.equal(stored.notification.recipients.length, 0);
  assert.equal(stored.notification.classAudiences.length, 1);
  assert.equal(stored.students.length, 0);
  assert.equal(stored.classTargets.length, 1);
  const audit = await prisma.auditLog.findFirst({
    where: { entityType: 'TeacherNotice', entityId: safeNotice.id },
    select: { after: true },
  });
  assert.ok(audit);
  assert.equal(audit.after.subject, undefined);
  assert.equal(audit.after.body, undefined);
  assert.equal(
    await prisma.teacherNotice.count({
      where: { teacherUserId: teacherA.id, idempotencyKey: key },
    }),
    1,
  );

  for (const agent of [studentA1Agent, studentA2Agent]) {
    const response = await inbox(agent).expect(200);
    assert.equal(response.body.data.pagination.total, 1);
    assert.equal(response.body.data.items[0].title, payload.notice.subject);
    assert.equal(response.body.data.items[0].urgent, true);
  }
  assert.equal((await inbox(studentA3Agent).expect(200)).body.data.pagination.total, 0);
  assert.equal((await inbox(studentBAgent).expect(200)).body.data.pagination.total, 0);
});

test('individual audience rejects foreign identities and snapshots only selected enrollment', async () => {
  const invalidCount = await prisma.teacherNotice.count({ where: { schoolId: schoolA.id } });
  await teacherAgent
    .post('/api/v1/school/notifications/notices')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      notice: {
        targetType: 'INDIVIDUAL_STUDENTS',
        classSectionId: classA1.id,
        studentUserIds: [studentB.id],
        subject: 'Invalid foreign target',
        body: 'This must never cross the tenant boundary.',
      },
    })
    .expect(400);
  assert.equal(await prisma.teacherNotice.count({ where: { schoolId: schoolA.id } }), invalidCount);
  await teacherBAgent
    .post('/api/v1/school/notifications/notices')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      notice: {
        targetType: 'WHOLE_CLASS',
        classSectionId: classA1.id,
        subject: 'Invalid foreign class',
        body: 'This must never cross the tenant boundary.',
      },
    })
    .expect(404);

  const created = await teacherAgent
    .post('/api/v1/school/notifications/notices')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      notice: {
        targetType: 'INDIVIDUAL_STUDENTS',
        classSectionId: classA1.id,
        studentUserIds: [studentA1.id],
        subject: 'Portfolio follow-up',
        body: 'Please bring your portfolio for feedback tomorrow.',
      },
    })
    .expect(201);
  assert.equal(created.body.data.notice.recipientCount, 1);
  assert.equal((await inbox(studentA1Agent).expect(200)).body.data.pagination.total, 2);
  assert.equal((await inbox(studentA2Agent).expect(200)).body.data.pagination.total, 1);
});

test('all-my-classes derives both mapping types and excludes non-current enrollment', async () => {
  const created = await teacherAgent
    .post('/api/v1/school/notifications/notices')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      notice: {
        targetType: 'ALL_MY_CLASSES',
        subject: 'Weekly learning plan',
        body: 'Review the weekly learning plan before the next lesson.',
      },
    })
    .expect(201);
  assert.equal(created.body.data.notice.recipientCount, 3);
  assert.deepEqual(
    created.body.data.notice.classes.map(({ displayName }) => displayName),
    [classA1.displayName, classA2.displayName].sort(),
  );
  assert.equal((await inbox(studentA1Agent).expect(200)).body.data.pagination.total, 3);
  assert.equal((await inbox(studentA2Agent).expect(200)).body.data.pagination.total, 2);
  assert.equal((await inbox(studentA3Agent).expect(200)).body.data.pagination.total, 1);
  assert.equal((await inbox(inactiveStudentAgent).expect(200)).body.data.pagination.total, 0);
  assert.equal((await inbox(studentBAgent).expect(200)).body.data.pagination.total, 0);
});

test('sent notice history derives own or school scope and exposes aggregate engagement only', async () => {
  await request(app).get('/api/v1/school/notifications/notices/sent').expect(401);
  await studentA1Agent.get('/api/v1/school/notifications/notices/sent').expect(403);

  const studentInbox = await inbox(studentA1Agent).expect(200);
  const scienceNotice = studentInbox.body.data.items.find(
    ({ title }) => title === 'Science workbook reminder',
  );
  assert.ok(scienceNotice);
  await studentA1Agent
    .patch(`/api/v1/school/notifications/${scienceNotice.recipientId}/acknowledge`)
    .expect(200);

  const own = await teacherAgent
    .get('/api/v1/school/notifications/notices/sent')
    .query({ search: 'science', urgent: true })
    .expect(200);
  assert.equal(own.body.data.scope, 'OWN');
  assert.equal(own.body.data.pagination.total, 1);
  assert.equal(own.body.data.items[0].author.fullName, teacherA.fullName);
  assert.equal(own.body.data.items[0].readCount, 1);
  assert.equal(own.body.data.items[0].acknowledgedCount, 1);
  assert.equal(own.body.data.items[0].students, undefined);

  const school = await principalAgent.get('/api/v1/school/notifications/notices/sent').expect(200);
  assert.equal(school.body.data.scope, 'SCHOOL');
  assert.equal(school.body.data.pagination.total, 3);
  assert.equal(
    school.body.data.items.every(({ author }) => author.id === teacherA.id),
    true,
  );

  const foreignOwn = await teacherBAgent
    .get('/api/v1/school/notifications/notices/sent')
    .expect(200);
  assert.equal(foreignOwn.body.data.scope, 'OWN');
  assert.equal(foreignOwn.body.data.pagination.total, 0);

  const schoolPermission = await prisma.permission.findUnique({
    where: {
      schoolId_slug: {
        schoolId: schoolA.id,
        slug: 'notifications:sent:read-school',
      },
    },
  });
  await prisma.userPermissionOverride.create({
    data: {
      userId: teacherA.id,
      permissionId: schoolPermission.id,
      allowed: true,
      reason: 'Defense-in-depth test for a legacy misassignment',
    },
  });
  const misassignedTeacher = await login(teacherA);
  const stillOwn = await misassignedTeacher
    .get('/api/v1/school/notifications/notices/sent')
    .expect(200);
  assert.equal(stillOwn.body.data.scope, 'OWN');
  assert.equal(
    stillOwn.body.data.items.every(({ author }) => author.id === teacherA.id),
    true,
  );
});
