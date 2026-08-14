import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import authRoutes from '@/routes/v1/auth.routes.js';
import schoolRoutes from '@/routes/v1/school.routes.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';
import { TOKEN_TYPES } from '@/utils/constants/app.constant.js';
import { generateJwtToken, hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/school', schoolRoutes);

const actorPassword = 'Tenant-Management-Password1!';

let platformAdmin;
let schoolA;
let schoolB;
let principal;
let teacher;
let foreignGrade;
let principalAgent;
let teacherAgent;
let teacherLogin;

const createTenantActor = async ({ schoolId, kind, label }) => {
  const roleSlug = kind === 'PRINCIPAL' ? 'principal' : 'teacher';
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug } },
  });
  assert.ok(role);
  const emailLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const normalizedEmail = `${emailLabel}.${crypto.randomUUID()}@tenant-management.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      email: normalizedEmail,
      normalizedEmail,
      passwordHash: hashPassword(actorPassword),
      status: 'ACTIVE',
      mustChangePassword: false,
      roles: { create: { roleId: role.id } },
      ...(kind === 'PRINCIPAL'
        ? { adminProfile: { create: { schoolId, kind } } }
        : { teacherProfile: { create: { schoolId } } }),
    },
  });
};

const loginTenant = async (user) => {
  const agent = request.agent(app);
  const response = await agent.post('/api/v1/auth/login').send({
    email: user.email,
    password: actorPassword,
    schoolId: user.schoolId,
  });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return { agent, response };
};

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  platformAdmin = await prisma.user.findFirst({
    where: { kind: 'SYSTEM_ADMIN', schoolId: null },
  });
  assert.ok(platformAdmin, 'The isolated database must be seeded with a SystemAdmin');

  const suffix = `${Date.now()} ${crypto.randomUUID().slice(0, 8)}`;
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Tenant Management A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Tenant Management B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  foreignGrade = await prisma.gradeLevel.create({
    data: {
      schoolId: schoolB.id,
      name: 'Foreign Grade',
      gradeNumber: 9,
      sortOrder: 9,
    },
  });

  principal = await createTenantActor({
    schoolId: schoolA.id,
    kind: 'PRINCIPAL',
    label: 'Management Principal',
  });
  teacher = await createTenantActor({
    schoolId: schoolA.id,
    kind: 'TEACHER',
    label: 'Read Only Teacher',
  });
  ({ agent: principalAgent } = await loginTenant(principal));
  ({ agent: teacherAgent, response: teacherLogin } = await loginTenant(teacher));
});

after(async () => {
  await prisma.$disconnect();
});

test('principal updates only the canonical school profile and the change is audited', async () => {
  const contactEmail = `office.${crypto.randomUUID()}@school.edu`;
  const response = await principalAgent
    .patch('/api/v1/school/profile')
    .send({ school: { board: 'CBSE', contactEmail } })
    .expect(200);

  assert.equal(response.body.data.school.id, schoolA.id);
  assert.equal(response.body.data.school.board, 'CBSE');
  assert.equal(response.body.data.school.contactEmail, contactEmail);
  const unchangedOtherSchool = await prisma.school.findUnique({ where: { id: schoolB.id } });
  assert.notEqual(unchangedOtherSchool.contactEmail, contactEmail);

  const audit = await prisma.auditLog.findFirst({
    where: {
      schoolId: schoolA.id,
      actorUserId: principal.id,
      entityType: 'School',
      entityId: schoolA.id,
    },
    orderBy: { createdAt: 'desc' },
  });
  assert.ok(audit);
  assert.equal(audit.metadata.source, 'school-tenant-profile');
  assert.equal(audit.after.contactEmail, contactEmail);

  await principalAgent
    .patch('/api/v1/school/profile')
    .send({ school: { status: 'SUSPENDED' } })
    .expect(400);
  await principalAgent
    .patch('/api/v1/school/profile')
    .send({ schoolId: schoolB.id, school: { board: 'ICSE' } })
    .expect(400);
  await teacherAgent
    .patch('/api/v1/school/profile')
    .send({ school: { board: 'ICSE' } })
    .expect(403);
});

test('principal manages academic setup while teacher remains read-only and foreign ids are denied', async () => {
  const academicYear = await principalAgent
    .post('/api/v1/school/academic-setup/academic-years')
    .send({
      academicYear: {
        name: '2027-28',
        startsOn: '2027-04-01',
        endsOn: '2028-03-31',
        isCurrent: true,
        terms: [
          {
            name: 'Term 1',
            startsOn: '2027-04-01',
            endsOn: '2027-09-30',
            sortOrder: 1,
          },
        ],
      },
    })
    .expect(201);
  const updatedAcademicYear = await principalAgent
    .patch(`/api/v1/school/academic-setup/academic-years/${academicYear.body.data.id}`)
    .send({
      academicYear: {
        name: 'Academic year 2027-28',
        startsOn: '2027-04-01',
        endsOn: '2028-03-31',
        isCurrent: true,
        terms: [
          {
            id: academicYear.body.data.terms[0].id,
            name: 'Semester 1',
            startsOn: '2027-04-01',
            endsOn: '2027-09-30',
            sortOrder: 1,
          },
        ],
      },
    })
    .expect(200);
  assert.equal(updatedAcademicYear.body.data.name, 'Academic year 2027-28');
  assert.equal(updatedAcademicYear.body.data.terms[0].name, 'Semester 1');
  await teacherAgent
    .patch(`/api/v1/school/academic-setup/academic-years/${academicYear.body.data.id}`)
    .send({ academicYear: updatedAcademicYear.body.data })
    .expect(403);
  const gradeLevel = await principalAgent
    .post('/api/v1/school/academic-setup/grade-levels')
    .send({ gradeLevel: { name: 'Grade 8', gradeNumber: 8 } })
    .expect(201);
  const section = await principalAgent
    .post('/api/v1/school/academic-setup/sections')
    .send({ section: { name: 'A' } })
    .expect(201);
  const subject = await principalAgent
    .post('/api/v1/school/academic-setup/subjects')
    .send({ subject: { name: 'Mathematics', code: 'math' } })
    .expect(201);
  const classSection = await principalAgent
    .post('/api/v1/school/academic-setup/class-sections')
    .send({
      classSection: {
        academicYearId: academicYear.body.data.id,
        gradeLevelId: gradeLevel.body.data.id,
        sectionId: section.body.data.id,
        roomNo: '8-A',
      },
    })
    .expect(201);
  await principalAgent
    .post('/api/v1/school/academic-setup/class-subjects')
    .send({
      classSubject: {
        classSectionId: classSection.body.data.id,
        subjectId: subject.body.data.id,
        isCore: true,
        sortOrder: 1,
      },
    })
    .expect(201);

  const teacherRead = await teacherAgent.get('/api/v1/school/academic-setup').expect(200);
  assert.equal(teacherRead.body.data.id, schoolA.id);
  assert.equal(teacherRead.body.data.academicYears.length, 1);
  assert.equal(teacherRead.body.data.classSections.length, 1);

  await prisma.academicYear.update({
    where: { id: academicYear.body.data.id },
    data: { isLocked: true },
  });
  await principalAgent
    .patch(`/api/v1/school/academic-setup/academic-years/${academicYear.body.data.id}`)
    .send({
      academicYear: {
        name: updatedAcademicYear.body.data.name,
        startsOn: '2027-04-01',
        endsOn: '2028-03-31',
        isCurrent: true,
        terms: updatedAcademicYear.body.data.terms.map((term) => ({
          id: term.id,
          name: term.name,
          startsOn: term.startsOn.slice(0, 10),
          endsOn: term.endsOn.slice(0, 10),
          sortOrder: term.sortOrder,
        })),
      },
    })
    .expect(409);
  await prisma.academicYear.update({
    where: { id: academicYear.body.data.id },
    data: { isLocked: false },
  });

  await teacherAgent
    .post('/api/v1/school/academic-setup/grade-levels')
    .send({ gradeLevel: { name: 'Escalated Grade', gradeNumber: 10 } })
    .expect(403);

  const forgedTeacherToken = generateJwtToken(
    {
      ...teacherLogin.body.data.payload,
      schoolId: schoolB.id,
      permissions: ['academics:read', 'academics:manage', 'config:manage'],
    },
    TOKEN_TYPES.ACCESS,
  );
  const canonicalRead = await request(app)
    .get('/api/v1/school/academic-setup')
    .set('Authorization', `Bearer ${forgedTeacherToken}`)
    .expect(200);
  assert.equal(canonicalRead.body.data.id, schoolA.id);
  await request(app)
    .post('/api/v1/school/academic-setup/sections')
    .set('Authorization', `Bearer ${forgedTeacherToken}`)
    .send({ section: { name: 'Forged Section' } })
    .expect(403);

  await principalAgent
    .post('/api/v1/school/academic-setup/class-sections')
    .send({
      classSection: {
        academicYearId: academicYear.body.data.id,
        gradeLevelId: foreignGrade.id,
        sectionId: section.body.data.id,
      },
    })
    .expect(400);
  await principalAgent
    .post('/api/v1/school/academic-setup/sections')
    .send({ schoolId: schoolB.id, section: { name: 'Cross Tenant Section' } })
    .expect(400);
});

test('principal reads the fully enabled release feature baseline', async () => {
  const initial = await principalAgent.get('/api/v1/school/configuration').expect(200);
  assert.equal(initial.body.data.school.id, schoolA.id);
  assert.equal(
    initial.body.data.features.find((feature) => feature.key === 'quiz.enabled')?.enabled,
    true,
  );
  assert.equal(
    initial.body.data.features.find((feature) => feature.key === 'quiz.enabled')?.canEnable,
    true,
  );
  assert.equal(
    initial.body.data.features.every((feature) => feature.enabled === true),
    true,
  );
  assert.equal(
    initial.body.data.features.find((feature) => feature.key === 'growth.enabled')?.enabled,
    true,
  );
  assert.equal(
    initial.body.data.features.some((feature) => feature.key === 'parentLinks.enabled'),
    false,
  );

  const updated = await principalAgent
    .patch('/api/v1/school/configuration')
    .send({
      values: [
        { key: 'moderation.wall.windowHours', value: 72 },
        { key: 'echo.participation.minimumGrade', value: 8 },
      ],
    })
    .expect(200);
  assert.equal(updated.body.data.school.id, schoolA.id);
  assert.equal(
    updated.body.data.values.find((value) => value.key === 'moderation.wall.windowHours').value,
    72,
  );
  assert.equal(
    updated.body.data.values.find((value) => value.key === 'echo.participation.minimumGrade').value,
    8,
  );
  assert.deepEqual(
    updated.body.data.values
      .find((value) => value.key === 'echo.participation.minimumGrade')
      .options.map((option) => option.value),
    [8],
  );

  await principalAgent
    .patch('/api/v1/school/configuration')
    .send({
      features: [
        { key: 'echo.enabled', enabled: true },
        { key: 'growth.enabled', enabled: true },
        { key: 'quiz.enabled', enabled: true },
        { key: 'spark.enabled', enabled: true },
        { key: 'spark.perClass', enabled: true },
      ],
    })
    .expect(200);
  const storedFeatures = await prisma.featureFlag.findMany({ where: { schoolId: schoolA.id } });
  assert.equal(storedFeatures.find((feature) => feature.key === 'quiz.enabled')?.enabled, true);
  assert.equal(
    storedFeatures
      .filter(
        (feature) =>
          ![
            'echo.enabled',
            'growth.enabled',
            'quiz.enabled',
            'schoolWall.enabled',
            'spark.enabled',
            'spark.perClass',
          ].includes(feature.key),
      )
      .every((feature) => feature.enabled === true),
    true,
  );
  assert.equal(storedFeatures.find((feature) => feature.key === 'growth.enabled')?.enabled, true);
  assert.equal(
    storedFeatures.some((feature) => feature.key === 'parentLinks.enabled'),
    false,
  );

  const audit = await prisma.auditLog.findFirst({
    where: {
      schoolId: schoolA.id,
      actorUserId: principal.id,
      entityType: 'ConfigValue',
    },
    orderBy: { createdAt: 'desc' },
  });
  assert.ok(audit);
  assert.equal(audit.metadata.source, 'school-tenant-configuration');

  await teacherAgent.get('/api/v1/school/configuration').expect(403);
  await teacherAgent
    .patch('/api/v1/school/configuration')
    .send({ values: [{ key: 'moderation.wall.windowHours', value: 24 }] })
    .expect(403);
  await principalAgent
    .patch('/api/v1/school/configuration')
    .send({ schoolId: schoolB.id, values: [{ key: 'moderation.wall.windowHours', value: 24 }] })
    .expect(400);

  const otherSchoolValue = await prisma.configValue.findUnique({
    where: {
      schoolId_scope_key: {
        schoolId: schoolB.id,
        scope: 'SCHOOL',
        key: 'moderation.wall.windowHours',
      },
    },
  });
  assert.equal(otherSchoolValue.value, 48);
});
