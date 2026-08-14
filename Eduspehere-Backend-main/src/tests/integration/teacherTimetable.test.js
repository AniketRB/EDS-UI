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

const password = 'Teacher-Timetable7!';
let schoolA;
let schoolB;
let principalA;
let schoolAdminA;
let teacherA1;
let teacherA2;
let teacherB;
let studentA;
let principalAgent;
let schoolAdminAgent;
let teacherA1Agent;
let teacherA2Agent;
let teacherBAgent;
let studentAgent;
let classA1;
let classA2;
let classSubjectA1;
let classSubjectA2;
let pastClass;
let pastClassSubject;
let primaryPeriod;

const createUser = async ({ schoolId, kind, label }) => {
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
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@timetable.edusphere.local`;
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

const createSchoolStructure = async ({ schoolId, suffix, gradeNumber }) => {
  const compact = suffix.slice(-10);
  const year = await prisma.academicYear.create({
    data: {
      schoolId,
      name: `TT Current ${compact}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: { schoolId, name: `TT Grade ${compact}`, gradeNumber },
  });
  const sections = await Promise.all(
    ['A', 'B'].map((name) =>
      prisma.section.create({
        data: { schoolId, name: `TT ${name} ${compact}` },
      }),
    ),
  );
  const classes = await Promise.all(
    sections.map((section, index) =>
      prisma.classSection.create({
        data: {
          schoolId,
          academicYearId: year.id,
          gradeLevelId: grade.id,
          sectionId: section.id,
          displayName: `Timetable ${gradeNumber}${index ? 'B' : 'A'}`,
          roomNo: `R-${gradeNumber}${index + 1}`,
        },
      }),
    ),
  );
  return { year, grade, sections, classes };
};

const periodPayload = (overrides = {}) => ({
  period: {
    classSectionId: classA1.id,
    classSubjectId: classSubjectA1.id,
    teacherUserId: teacherA1.id,
    weekday: 'MONDAY',
    startTime: '09:00',
    endTime: '09:45',
    ...overrides,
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
  assert.ok(platformAdmin);
  const suffix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Timetable School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Timetable School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  [principalA, schoolAdminA, teacherA1, teacherA2, teacherB, studentA] = await Promise.all([
    createUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Timetable Principal' }),
    createUser({
      schoolId: schoolA.id,
      kind: 'SCHOOL_ADMIN',
      label: 'Timetable School Admin',
    }),
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Timetable Teacher A1' }),
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Timetable Teacher A2' }),
    createUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Timetable Teacher B' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Timetable Student' }),
  ]);
  [principalAgent, schoolAdminAgent, teacherA1Agent, teacherA2Agent, teacherBAgent, studentAgent] =
    await Promise.all([
      login(principalA),
      login(schoolAdminA),
      login(teacherA1),
      login(teacherA2),
      login(teacherB),
      login(studentA),
    ]);

  const structureA = await createSchoolStructure({
    schoolId: schoolA.id,
    suffix: `A-${suffix}`,
    gradeNumber: 8,
  });
  [classA1, classA2] = structureA.classes;
  const structureB = await createSchoolStructure({
    schoolId: schoolB.id,
    suffix: `B-${suffix}`,
    gradeNumber: 9,
  });
  const [classB] = structureB.classes;

  const [subjectA1, subjectA2, subjectB] = await Promise.all([
    prisma.subject.create({
      data: { schoolId: schoolA.id, name: `TT Science ${suffix}`, code: `SCI-${suffix}` },
    }),
    prisma.subject.create({
      data: { schoolId: schoolA.id, name: `TT Maths ${suffix}`, code: `MAT-${suffix}` },
    }),
    prisma.subject.create({
      data: { schoolId: schoolB.id, name: `TT Biology ${suffix}`, code: `BIO-${suffix}` },
    }),
  ]);
  [classSubjectA1, classSubjectA2] = await Promise.all([
    prisma.classSubject.create({
      data: { classSectionId: classA1.id, subjectId: subjectA1.id },
    }),
    prisma.classSubject.create({
      data: { classSectionId: classA2.id, subjectId: subjectA2.id },
    }),
  ]);
  const classSubjectB = await prisma.classSubject.create({
    data: { classSectionId: classB.id, subjectId: subjectB.id },
  });

  const pastYear = await prisma.academicYear.create({
    data: {
      schoolId: schoolA.id,
      name: `TT Past ${suffix.slice(-10)}`,
      startsOn: new Date('2025-04-01T00:00:00.000Z'),
      endsOn: new Date('2026-03-31T00:00:00.000Z'),
      isCurrent: false,
    },
  });
  pastClass = await prisma.classSection.create({
    data: {
      schoolId: schoolA.id,
      academicYearId: pastYear.id,
      gradeLevelId: structureA.grade.id,
      sectionId: structureA.sections[0].id,
      displayName: 'Timetable Past 8A',
    },
  });
  pastClassSubject = await prisma.classSubject.create({
    data: { classSectionId: pastClass.id, subjectId: subjectA1.id },
  });

  await prisma.subjectTeacherMapping.createMany({
    data: [
      {
        teacherId: teacherA1.teacherProfile.id,
        classSubjectId: classSubjectA1.id,
        isPrimary: true,
      },
      {
        teacherId: teacherA1.teacherProfile.id,
        classSubjectId: classSubjectA2.id,
        isPrimary: true,
      },
      {
        teacherId: teacherA2.teacherProfile.id,
        classSubjectId: classSubjectA1.id,
        isPrimary: false,
      },
      {
        teacherId: teacherA2.teacherProfile.id,
        classSubjectId: classSubjectA2.id,
        endsOn: new Date('2026-07-01T00:00:00.000Z'),
        isPrimary: false,
      },
      {
        teacherId: teacherA1.teacherProfile.id,
        classSubjectId: pastClassSubject.id,
        isPrimary: true,
      },
      {
        teacherId: teacherB.teacherProfile.id,
        classSubjectId: classSubjectB.id,
        isPrimary: true,
      },
    ],
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('only tenant academic administrators can manage strict current mappings', async () => {
  await request(app).get('/api/v1/school/academic-setup/timetable-periods').expect(401);
  await teacherA1Agent.get('/api/v1/school/academic-setup/timetable-periods').expect(403);
  await studentAgent.get('/api/v1/school/planner/timetable').expect(403);

  await principalAgent
    .post('/api/v1/school/academic-setup/timetable-periods')
    .send({ ...periodPayload(), schoolId: schoolB.id })
    .expect(400);
  await principalAgent
    .post('/api/v1/school/academic-setup/timetable-periods')
    .send(periodPayload({ teacherUserId: teacherB.id }))
    .expect(400);
  await principalAgent
    .post('/api/v1/school/academic-setup/timetable-periods')
    .send(
      periodPayload({
        classSectionId: classA2.id,
        classSubjectId: classSubjectA2.id,
        teacherUserId: teacherA2.id,
        weekday: 'WEDNESDAY',
      }),
    )
    .expect(400);
  await principalAgent
    .post('/api/v1/school/academic-setup/timetable-periods')
    .send(
      periodPayload({
        classSectionId: pastClass.id,
        classSubjectId: pastClassSubject.id,
        weekday: 'THURSDAY',
      }),
    )
    .expect(400);

  const viewingAs = await principalAgent
    .post('/api/v1/school/viewing-as/sessions')
    .send({
      session: {
        targetUserId: teacherA1.id,
        reason: 'Inspect the weekly planner while preserving read-only support boundaries.',
      },
    })
    .expect(201);
  await principalAgent
    .post('/api/v1/school/academic-setup/timetable-periods')
    .set('X-Viewing-As-Session', viewingAs.body.data.id)
    .send(periodPayload())
    .expect(403);
});

test('Principal and School Admin create ordered periods with teacher and class overlap protection', async () => {
  const created = await principalAgent
    .post('/api/v1/school/academic-setup/timetable-periods')
    .send(periodPayload())
    .expect(201);
  primaryPeriod = created.body.data;
  assert.equal(primaryPeriod.weekday, 'MONDAY');
  assert.equal(primaryPeriod.startTime, '09:00');
  assert.equal(primaryPeriod.teacher.userId, teacherA1.id);
  assert.equal(primaryPeriod.classSection.id, classA1.id);
  assert.equal(primaryPeriod.classSubject.id, classSubjectA1.id);
  assert.equal(primaryPeriod.schoolId, undefined);

  await principalAgent
    .post('/api/v1/school/academic-setup/timetable-periods')
    .send(
      periodPayload({
        classSectionId: classA2.id,
        classSubjectId: classSubjectA2.id,
        startTime: '09:30',
        endTime: '10:15',
      }),
    )
    .expect(409);
  await principalAgent
    .post('/api/v1/school/academic-setup/timetable-periods')
    .send(
      periodPayload({
        teacherUserId: teacherA2.id,
        startTime: '09:15',
        endTime: '09:30',
      }),
    )
    .expect(409);

  await schoolAdminAgent
    .post('/api/v1/school/academic-setup/timetable-periods')
    .send(
      periodPayload({
        classSectionId: classA2.id,
        classSubjectId: classSubjectA2.id,
        startTime: '09:45',
        endTime: '10:30',
      }),
    )
    .expect(201);
  await schoolAdminAgent
    .post('/api/v1/school/academic-setup/timetable-periods')
    .send(periodPayload({ weekday: 'TUESDAY' }))
    .expect(201);
});

test('database exclusion constraints serialize concurrent overlapping creates', async () => {
  const payload = periodPayload({
    weekday: 'FRIDAY',
    startTime: '11:00',
    endTime: '12:00',
  });
  const overlapping = periodPayload({
    weekday: 'FRIDAY',
    startTime: '11:30',
    endTime: '12:30',
  });
  const [first, second] = await Promise.all([
    principalAgent.post('/api/v1/school/academic-setup/timetable-periods').send(payload),
    schoolAdminAgent.post('/api/v1/school/academic-setup/timetable-periods').send(overlapping),
  ]);
  assert.deepEqual([first.status, second.status].sort(), [201, 409]);
});

test('teacher weekly projection is own, current, Monday-Saturday, and chronological', async () => {
  const own = await teacherA1Agent.get('/api/v1/school/planner/timetable').expect(200);
  assert.equal(own.body.data.days.length, 6);
  assert.deepEqual(
    own.body.data.days.map(({ weekday }) => weekday),
    ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
  );
  const monday = own.body.data.days[0].periods;
  assert.deepEqual(
    monday.map(({ startTime }) => startTime),
    ['09:00', '09:45'],
  );
  assert.equal(
    monday.every((period) => !period.teacher && !period.teacherUserId && !period.schoolId),
    true,
  );
  const teacherA2View = await teacherA2Agent.get('/api/v1/school/planner/timetable').expect(200);
  assert.equal(
    teacherA2View.body.data.days.every(({ periods }) => periods.length === 0),
    true,
  );
  const foreign = await teacherBAgent.get('/api/v1/school/planner/timetable').expect(200);
  assert.equal(
    foreign.body.data.days.every(({ periods }) => periods.length === 0),
    true,
  );
});

test('archive is idempotent, tenant-scoped, retained in history, and never deletes', async () => {
  const active = await principalAgent
    .get('/api/v1/school/academic-setup/timetable-periods')
    .query({ state: 'ACTIVE' })
    .expect(200);
  assert.equal(
    active.body.data.items.some(({ id }) => id === primaryPeriod.id),
    true,
  );

  const archived = await principalAgent.patch(
    `/api/v1/school/academic-setup/timetable-periods/${primaryPeriod.id}/archive`,
  );
  assert.equal(archived.status, 200, JSON.stringify(archived.body));
  assert.equal(archived.body.data.idempotentReplay, false);
  const replay = await principalAgent
    .patch(`/api/v1/school/academic-setup/timetable-periods/${primaryPeriod.id}/archive`)
    .expect(200);
  assert.equal(replay.body.data.idempotentReplay, true);

  const own = await teacherA1Agent.get('/api/v1/school/planner/timetable').expect(200);
  assert.equal(
    own.body.data.days.flatMap(({ periods }) => periods).some(({ id }) => id === primaryPeriod.id),
    false,
  );
  const history = await principalAgent
    .get('/api/v1/school/academic-setup/timetable-periods')
    .query({ state: 'ARCHIVED' })
    .expect(200);
  assert.equal(
    history.body.data.items.some(({ id }) => id === primaryPeriod.id),
    true,
  );

  await principalAgent
    .delete(`/api/v1/school/academic-setup/timetable-periods/${primaryPeriod.id}`)
    .expect(404);
  await teacherA1Agent.delete('/api/v1/school/planner/timetable').expect(404);
  const audits = await prisma.auditLog.findMany({
    where: { entityType: 'TeacherTimetablePeriod', entityId: primaryPeriod.id },
    orderBy: { createdAt: 'asc' },
  });
  assert.deepEqual(
    audits.map(({ action }) => action),
    ['CREATE', 'UPDATE'],
  );
  assert.equal(audits[1].metadata.lifecycleAction, 'ARCHIVE');
});
