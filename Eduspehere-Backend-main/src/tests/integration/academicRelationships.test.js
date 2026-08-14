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

const password = 'Academic-Relationship7!';
let platformAdmin;
let schoolA;
let schoolB;
let principal;
let teacherA;
let teacherA2;
let teacherB;
let studentA;
let studentB;
let principalAgent;
let teacherAgent;
let systemAgent;
let yearOneClass;
let yearTwoClass;
let sameYearClass;
let classSubject;

const createTenantUser = async ({ schoolId, kind, label }) => {
  const roleSlug = {
    PRINCIPAL: 'principal',
    TEACHER: 'teacher',
    STUDENT: 'student',
  }[kind];
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug } },
  });
  assert.ok(role);
  const normalizedEmail = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@relationships.edusphere.local`;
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
      ...(kind === 'PRINCIPAL'
        ? { adminProfile: { create: { schoolId, kind } } }
        : kind === 'TEACHER'
          ? { teacherProfile: { create: { schoolId } } }
          : { studentProfile: { create: { schoolId } } }),
    },
    include: { studentProfile: true, teacherProfile: true },
  });
};

const loginTenant = async (user) => {
  const agent = request.agent(app);
  const response = await agent.post('/api/v1/auth/login').send({
    email: user.email,
    password,
    schoolId: user.schoolId,
  });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return agent;
};

const postAcademic = async (path, body) => {
  const response = await principalAgent.post(`/api/v1/school/academic-setup/${path}`).send(body);
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data;
};

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  platformAdmin = await prisma.user.findFirst({ where: { kind: 'SYSTEM_ADMIN', schoolId: null } });
  assert.ok(platformAdmin);
  const suffix = `${Date.now()} ${crypto.randomUUID().slice(0, 8)}`;
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Relationship School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Relationship School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  [principal, teacherA, teacherA2, studentA, teacherB, studentB] = await Promise.all([
    createTenantUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Relationship Principal' }),
    createTenantUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Relationship Teacher A' }),
    createTenantUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Relationship Teacher A2' }),
    createTenantUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Relationship Student A' }),
    createTenantUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Relationship Teacher B' }),
    createTenantUser({ schoolId: schoolB.id, kind: 'STUDENT', label: 'Relationship Student B' }),
  ]);
  principalAgent = await loginTenant(principal);
  teacherAgent = await loginTenant(teacherA);
  systemAgent = request.agent(app);
  await systemAgent
    .post('/api/v1/auth/login')
    .send({
      email: process.env.SEED_SYSTEM_ADMIN_EMAIL || 'system.admin@edusphere.local',
      password: process.env.SEED_SYSTEM_ADMIN_PASSWORD,
    })
    .expect(200);

  const yearOne = await postAcademic('academic-years', {
    academicYear: {
      name: '2026-27',
      startsOn: '2026-04-01',
      endsOn: '2027-03-31',
      isCurrent: true,
    },
  });
  const yearTwo = await postAcademic('academic-years', {
    academicYear: {
      name: '2027-28',
      startsOn: '2027-04-01',
      endsOn: '2028-03-31',
    },
  });
  const grade = await postAcademic('grade-levels', {
    gradeLevel: { name: 'Grade 9', gradeNumber: 9 },
  });
  const [sectionA, sectionB] = await Promise.all([
    postAcademic('sections', { section: { name: 'A' } }),
    postAcademic('sections', { section: { name: 'B' } }),
  ]);
  yearOneClass = await postAcademic('class-sections', {
    classSection: {
      academicYearId: yearOne.id,
      gradeLevelId: grade.id,
      sectionId: sectionA.id,
      capacity: 40,
    },
  });
  sameYearClass = await postAcademic('class-sections', {
    classSection: {
      academicYearId: yearOne.id,
      gradeLevelId: grade.id,
      sectionId: sectionB.id,
      capacity: 40,
    },
  });
  yearTwoClass = await postAcademic('class-sections', {
    classSection: {
      academicYearId: yearTwo.id,
      gradeLevelId: grade.id,
      sectionId: sectionA.id,
      capacity: 40,
    },
  });
  const subject = await postAcademic('subjects', {
    subject: { name: 'Mathematics', code: 'MATH' },
  });
  classSubject = await postAcademic('class-subjects', {
    classSubject: { classSectionId: yearOneClass.id, subjectId: subject.id },
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('relationship reads require management authority and explicit SystemAdmin school selection', async () => {
  await request(app)
    .get(`/api/v1/school/academic-setup/class-sections/${yearOneClass.id}/relationships`)
    .expect(401);
  await teacherAgent
    .get(`/api/v1/school/academic-setup/class-sections/${yearOneClass.id}/relationships`)
    .expect(403);

  const empty = await principalAgent
    .get(`/api/v1/school/academic-setup/class-sections/${yearOneClass.id}/relationships`)
    .expect(200);
  assert.equal(empty.body.data.teacherAssignments.length, 0);
  assert.equal(empty.body.data.enrollments.length, 0);

  const selected = await systemAgent
    .get(
      `/api/v1/onboarding/schools/${schoolA.id}/academic-setup/class-sections/${yearOneClass.id}/relationships`,
    )
    .expect(200);
  assert.equal(selected.body.data.id, yearOneClass.id);
  await systemAgent
    .get(
      `/api/v1/onboarding/schools/${schoolB.id}/academic-setup/class-sections/${yearOneClass.id}/relationships`,
    )
    .expect(404);
});

test('class and subject teacher mappings enforce same-tenant and one-primary authority', async () => {
  const assignmentPayload = {
    assignment: {
      teacherUserId: teacherA.id,
      classSectionId: yearOneClass.id,
      role: 'CLASS_TEACHER',
      isPrimary: true,
      startsOn: '2026-04-01',
    },
  };
  const assigned = await principalAgent
    .post('/api/v1/school/academic-setup/teacher-assignments')
    .send(assignmentPayload)
    .expect(201);
  assert.equal(assigned.body.data.teacher.userId, teacherA.id);

  await principalAgent
    .post('/api/v1/school/academic-setup/teacher-assignments')
    .send({
      assignment: {
        ...assignmentPayload.assignment,
        teacherUserId: teacherA2.id,
      },
    })
    .expect(409);
  await principalAgent
    .post('/api/v1/school/academic-setup/teacher-assignments')
    .send({
      assignment: {
        ...assignmentPayload.assignment,
        classSectionId: sameYearClass.id,
        teacherUserId: teacherB.id,
      },
    })
    .expect(400);

  const mapped = await principalAgent
    .post('/api/v1/school/academic-setup/subject-teacher-mappings')
    .send({
      mapping: {
        teacherUserId: teacherA.id,
        classSubjectId: classSubject.id,
        isPrimary: true,
      },
    })
    .expect(201);
  assert.equal(mapped.body.data.teacher.userId, teacherA.id);
  await principalAgent
    .post('/api/v1/school/academic-setup/subject-teacher-mappings')
    .send({
      mapping: {
        teacherUserId: teacherA2.id,
        classSubjectId: classSubject.id,
        isPrimary: true,
      },
    })
    .expect(409);
});

test('student enrolment and movement preserve history without cross-tenant or same-year moves', async () => {
  const enrolled = await principalAgent
    .post('/api/v1/school/academic-setup/enrollments')
    .send({
      enrollment: {
        studentUserId: studentA.id,
        classSectionId: yearOneClass.id,
        rollNo: 'a-12',
        joinedOn: '2026-04-01',
      },
    })
    .expect(201);
  assert.equal(enrolled.body.data.rollNo, 'A-12');
  await principalAgent
    .post('/api/v1/school/academic-setup/enrollments')
    .send({
      enrollment: {
        studentUserId: studentA.id,
        classSectionId: sameYearClass.id,
      },
    })
    .expect(409);
  await principalAgent
    .post('/api/v1/school/academic-setup/enrollments')
    .send({
      enrollment: {
        studentUserId: studentB.id,
        classSectionId: yearOneClass.id,
      },
    })
    .expect(400);

  await principalAgent
    .post('/api/v1/school/academic-setup/enrollment-movements')
    .send({
      movement: {
        studentUserId: studentA.id,
        toClassSectionId: sameYearClass.id,
        joinedOn: '2026-08-01',
      },
    })
    .expect(409);
  const moved = await principalAgent
    .post('/api/v1/school/academic-setup/enrollment-movements')
    .send({
      movement: {
        studentUserId: studentA.id,
        toClassSectionId: yearTwoClass.id,
        joinedOn: '2027-04-01',
        rollNo: 'b-07',
      },
    })
    .expect(201);
  assert.equal(moved.body.data.enrollment.rollNo, 'B-07');

  const history = await prisma.studentEnrollment.findMany({
    where: { studentId: studentA.studentProfile.id },
    orderBy: { createdAt: 'asc' },
  });
  assert.equal(history.length, 2);
  assert.equal(history[0].isCurrent, false);
  assert.ok(history[0].leftOn);
  assert.equal(history[1].isCurrent, true);
  assert.equal(history[1].classSectionId, yearTwoClass.id);
  const profile = await prisma.studentProfile.findUnique({
    where: { id: studentA.studentProfile.id },
  });
  assert.equal(profile.rollNo, 'B-07');

  const audits = await prisma.auditLog.count({
    where: {
      schoolId: schoolA.id,
      entityType: { in: ['TeacherAssignment', 'SubjectTeacherMapping', 'StudentEnrollment'] },
    },
  });
  assert.equal(audits >= 4, true);
});
