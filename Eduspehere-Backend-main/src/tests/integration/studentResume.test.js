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

const password = 'Resume-Workflow7!';
let school;
let eligibleStudent;
let ineligibleStudent;
let eligibleAgent;
let ineligibleAgent;

const binaryParser = (response, callback) => {
  const chunks = [];
  response.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
  response.on('end', () => callback(null, Buffer.concat(chunks)));
};

const createStudent = async ({ label, roleId, classSectionId, academicYearId, rollNo }) => {
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@resume.edusphere.local`;
  const user = await prisma.user.create({
    data: {
      schoolId: school.id,
      kind: 'STUDENT',
      fullName: label,
      email,
      normalizedEmail: email,
      phone: '+919876543210',
      passwordHash: hashPassword(password),
      status: 'ACTIVE',
      roles: { create: { roleId } },
      studentProfile: {
        create: {
          schoolId: school.id,
          admissionNo: `RS-${crypto.randomUUID()}`,
          dateOfBirth: new Date('2010-04-12T00:00:00.000Z'),
          aspiration: 'Environmental engineer',
          interests: ['Robotics', 'Debate', 'Community science'],
          currentGrowthScore: 4.2,
          currentGrowthState: 'Advancing',
          personalBestScore: 4.4,
        },
      },
    },
    include: { studentProfile: true },
  });
  await prisma.studentEnrollment.create({
    data: {
      studentId: user.studentProfile.id,
      academicYearId,
      classSectionId,
      rollNo,
      isCurrent: true,
    },
  });
  return user;
};

const login = async (user) => {
  const agent = request.agent(app);
  const response = await agent.post('/api/v1/auth/login').send({
    email: user.email,
    password,
    schoolId: school.id,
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
  school = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Resume School ${Date.now()} ${crypto.randomUUID().slice(0, 8)}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  const [role, teacherRole] = await Promise.all([
    prisma.role.findUnique({
      where: { schoolId_slug: { schoolId: school.id, slug: 'student' } },
    }),
    prisma.role.findUnique({
      where: { schoolId_slug: { schoolId: school.id, slug: 'teacher' } },
    }),
  ]);
  const academicYear = await prisma.academicYear.create({
    data: {
      schoolId: school.id,
      name: `Resume Year ${crypto.randomUUID().slice(0, 8)}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const [grade10, grade9, section] = await Promise.all([
    prisma.gradeLevel.create({
      data: {
        schoolId: school.id,
        name: `Resume Grade 10 ${crypto.randomUUID().slice(0, 8)}`,
        gradeNumber: 10,
      },
    }),
    prisma.gradeLevel.create({
      data: {
        schoolId: school.id,
        name: `Resume Grade 9 ${crypto.randomUUID().slice(0, 8)}`,
        gradeNumber: 9,
      },
    }),
    prisma.section.create({
      data: { schoolId: school.id, name: `Resume ${crypto.randomUUID().slice(0, 8)}` },
    }),
  ]);
  const [class10, class9] = await Promise.all([
    prisma.classSection.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        gradeLevelId: grade10.id,
        sectionId: section.id,
        displayName: 'Class 10 A',
      },
    }),
    prisma.classSection.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        gradeLevelId: grade9.id,
        sectionId: section.id,
        displayName: 'Class 9 A',
      },
    }),
  ]);
  const verifierEmail = `resume-verifier.${crypto.randomUUID()}@resume.edusphere.local`;
  const verifier = await prisma.user.create({
    data: {
      schoolId: school.id,
      kind: 'TEACHER',
      fullName: 'Resume Class Teacher',
      email: verifierEmail,
      normalizedEmail: verifierEmail,
      passwordHash: hashPassword(password),
      status: 'ACTIVE',
      roles: { create: { roleId: teacherRole.id } },
      teacherProfile: { create: { schoolId: school.id } },
    },
    include: { teacherProfile: true },
  });
  await prisma.teacherAssignment.create({
    data: {
      teacherId: verifier.teacherProfile.id,
      classSectionId: class10.id,
      role: 'CLASS_TEACHER',
      isPrimary: true,
    },
  });
  [eligibleStudent, ineligibleStudent] = await Promise.all([
    createStudent({
      label: 'Resume Eligible Student',
      roleId: role.id,
      classSectionId: class10.id,
      academicYearId: academicYear.id,
      rollNo: 'R-10',
    }),
    createStudent({
      label: 'Resume Ineligible Student',
      roleId: role.id,
      classSectionId: class9.id,
      academicYearId: academicYear.id,
      rollNo: 'R-09',
    }),
  ]);
  await prisma.achievement.createMany({
    data: [
      {
        studentId: eligibleStudent.studentProfile.id,
        classSectionId: class10.id,
        submittedByUserId: eligibleStudent.id,
        title: 'Regional robotics finalist',
        category: 'Competition',
        description: 'Designed an energy-efficient sorting prototype.',
        evidenceUrl: 'https://evidence.edusphere.local/robotics.pdf',
        status: 'VERIFIED',
        verifiedByTeacherId: verifier.teacherProfile.id,
        verifiedAt: new Date(),
      },
      {
        studentId: eligibleStudent.studentProfile.id,
        classSectionId: class10.id,
        submittedByUserId: eligibleStudent.id,
        title: 'Unverified private draft',
        category: 'Draft',
        evidenceUrl: 'https://evidence.edusphere.local/draft.pdf',
        status: 'DECLINED',
      },
    ],
  });
  await prisma.badgeAward.create({
    data: {
      studentId: eligibleStudent.studentProfile.id,
      type: 'SPARK_GOLD',
      label: 'Spark Gold',
      visibility: 'SCHOOL',
      permanent: true,
    },
  });
  await prisma.sparkStreak.create({
    data: {
      studentId: eligibleStudent.studentProfile.id,
      currentStreak: 20,
      bestStreak: 24,
      goldBadgeEarned: true,
      lastParticipationDate: new Date('2026-07-11T00:00:00.000Z'),
    },
  });
  [eligibleAgent, ineligibleAgent] = await Promise.all([
    login(eligibleStudent),
    login(ineligibleStudent),
  ]);
});

after(async () => {
  await prisma.$disconnect();
});

test('Class 10 student downloads an audited PDF containing only verified profile evidence', async () => {
  await request(app).get('/api/v1/school/student-profile/me/resume').expect(401);
  const response = await eligibleAgent
    .get('/api/v1/school/student-profile/me/resume')
    .buffer(true)
    .parse(binaryParser)
    .expect(200)
    .expect('Content-Type', /application\/pdf/)
    .expect('Cache-Control', 'no-store');
  assert.ok(Buffer.isBuffer(response.body));
  assert.equal(response.body.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(response.body.length > 4000);
  assert.match(
    response.headers['content-disposition'],
    /resume-eligible-student-edusphere-resume\.pdf/,
  );
  const audit = await prisma.auditLog.findFirst({
    where: {
      schoolId: school.id,
      actorUserId: eligibleStudent.id,
      entityType: 'StudentResume',
      action: 'EXPORT',
    },
    orderBy: { createdAt: 'desc' },
  });
  assert.ok(audit);
  assert.equal(audit.entityId, eligibleStudent.studentProfile.id);
  assert.equal(audit.after.gradeNumber, 10);
  assert.equal(audit.after.verifiedAchievementCount, 1);
  assert.equal(JSON.stringify(audit).includes('Regional robotics finalist'), false);
});

test('resume export rejects students outside current Class 10 or 12 without producing an audit', async () => {
  await ineligibleAgent.get('/api/v1/school/student-profile/me/resume').expect(403);
  assert.equal(
    await prisma.auditLog.count({
      where: { actorUserId: ineligibleStudent.id, entityType: 'StudentResume' },
    }),
    0,
  );
});
