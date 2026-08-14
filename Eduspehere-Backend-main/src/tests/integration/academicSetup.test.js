import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import v1Routes from '@/routes/v1/index.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', v1Routes);

const systemAdmin = {
  email: process.env.SEED_SYSTEM_ADMIN_EMAIL || 'system.admin@edusphere.local',
  password: process.env.SEED_SYSTEM_ADMIN_PASSWORD,
};

let agent;
let schoolId;
let secondSchoolId;

const createSchool = async (name) => {
  const response = await agent
    .post('/api/v1/onboarding/schools')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ school: { name } })
    .expect(201);
  return response.body.data.school.id;
};

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  assert.ok(systemAdmin.password, 'SEED_SYSTEM_ADMIN_PASSWORD is required');
  agent = request.agent(app);
  await agent.post('/api/v1/auth/login').send(systemAdmin).expect(200);
  schoolId = await createSchool(`Academic Setup ${crypto.randomUUID()}`);
  secondSchoolId = await createSchool(`Academic Isolation ${crypto.randomUUID()}`);
});

after(async () => {
  await prisma.$disconnect();
});

test('academic setup is private and rejects invalid calendar input', async () => {
  await request(app).get(`/api/v1/onboarding/schools/${schoolId}/academic-setup`).expect(401);
  await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/academic-setup/academic-years`)
    .send({
      academicYear: {
        name: 'Invalid calendar',
        startsOn: '2026-02-31',
        endsOn: '2027-03-31',
      },
    })
    .expect(400);
});

test('creates a tenant-safe academic structure and rejects overlaps/cross-tenant references', async () => {
  const year = await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/academic-setup/academic-years`)
    .send({
      academicYear: {
        name: '2026-27',
        startsOn: '2026-04-01',
        endsOn: '2027-03-31',
        isCurrent: true,
        terms: [
          { name: 'Term 1', startsOn: '2026-04-01', endsOn: '2026-09-30', sortOrder: 1 },
          { name: 'Term 2', startsOn: '2026-10-01', endsOn: '2027-03-31', sortOrder: 2 },
        ],
      },
    })
    .expect(201);

  await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/academic-setup/academic-years`)
    .send({
      academicYear: {
        name: 'Overlapping year',
        startsOn: '2027-01-01',
        endsOn: '2027-12-31',
      },
    })
    .expect(409);

  const grade = await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/academic-setup/grade-levels`)
    .send({ gradeLevel: { name: 'Grade 8', gradeNumber: 8 } })
    .expect(201);
  const section = await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/academic-setup/sections`)
    .send({ section: { name: 'A' } })
    .expect(201);
  const subject = await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/academic-setup/subjects`)
    .send({ subject: { name: 'Mathematics', code: 'math' } })
    .expect(201);
  const foreignGrade = await agent
    .post(`/api/v1/onboarding/schools/${secondSchoolId}/academic-setup/grade-levels`)
    .send({ gradeLevel: { name: 'Grade 9', gradeNumber: 9 } })
    .expect(201);

  await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/academic-setup/class-sections`)
    .send({
      classSection: {
        academicYearId: year.body.data.id,
        gradeLevelId: foreignGrade.body.data.id,
        sectionId: section.body.data.id,
      },
    })
    .expect(400);

  const classSection = await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/academic-setup/class-sections`)
    .send({
      classSection: {
        academicYearId: year.body.data.id,
        gradeLevelId: grade.body.data.id,
        sectionId: section.body.data.id,
        capacity: 40,
      },
    })
    .expect(201);
  assert.equal(classSection.body.data.displayName, 'Grade 8 A');

  await agent
    .post(`/api/v1/onboarding/schools/${schoolId}/academic-setup/class-subjects`)
    .send({
      classSubject: {
        classSectionId: classSection.body.data.id,
        subjectId: subject.body.data.id,
        isCore: true,
      },
    })
    .expect(201);

  const setup = await agent
    .get(`/api/v1/onboarding/schools/${schoolId}/academic-setup`)
    .expect(200);
  assert.equal(setup.body.data.academicYears.length, 1);
  assert.equal(setup.body.data.academicYears[0].terms.length, 2);
  assert.equal(setup.body.data.classSections.length, 1);
  assert.equal(setup.body.data.classSections[0].classSubjects[0].subject.code, 'MATH');
  assert.equal(setup.body.data.subjects.length, 1);

  const audits = await prisma.auditLog.count({
    where: { schoolId, metadata: { path: ['source'], equals: 'system-admin-academic-setup' } },
  });
  assert.ok(audits >= 6);
});
