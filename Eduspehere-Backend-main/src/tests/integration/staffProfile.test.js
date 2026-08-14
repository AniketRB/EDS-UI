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

const password = 'Staff-Profile7!';
const privateWorkText = `private-work-update-${crypto.randomUUID()}`;
let school;
let teacher;
let principal;
let student;
let teacherAgent;
let principalAgent;
let studentAgent;

const roleSlugFor = (kind) =>
  ({ PRINCIPAL: 'principal', TEACHER: 'teacher', STUDENT: 'student' })[kind];

const createTenantUser = async ({ schoolId, kind, label }) => {
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlugFor(kind) } },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@staff-profile.edusphere.local`;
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
      ...(kind === 'TEACHER'
        ? {
            teacherProfile: {
              create: {
                schoolId,
                employeeNo: `TP-${crypto.randomUUID()}`,
                title: 'Senior Teacher',
                experience: '8 years',
                education: 'M.Ed.',
                bio: 'Teacher biography',
                joinedOn: new Date('2021-06-01T00:00:00.000Z'),
              },
            },
          }
        : kind === 'STUDENT'
          ? {
              studentProfile: {
                create: {
                  schoolId,
                  admissionNo: `SP-${crypto.randomUUID()}`,
                  currentGrowthScore: 4.2,
                },
              },
            }
          : {
              adminProfile: {
                create: { schoolId, kind, employeeNo: `AP-${crypto.randomUUID()}`, years: 12 },
              },
            }),
    },
    include: { teacherProfile: true, studentProfile: true, adminProfile: true },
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
  school = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Staff Profile School ${crypto.randomUUID().slice(0, 8)}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  [teacher, principal, student] = await Promise.all([
    createTenantUser({ schoolId: school.id, kind: 'TEACHER', label: 'Profile Teacher' }),
    createTenantUser({ schoolId: school.id, kind: 'PRINCIPAL', label: 'Profile Principal' }),
    createTenantUser({ schoolId: school.id, kind: 'STUDENT', label: 'Profile Student' }),
  ]);

  const [academicYear, gradeLevel, section, subject] = await Promise.all([
    prisma.academicYear.create({
      data: {
        schoolId: school.id,
        name: `Profile Year ${crypto.randomUUID().slice(0, 8)}`,
        startsOn: new Date('2026-04-01T00:00:00.000Z'),
        endsOn: new Date('2027-03-31T00:00:00.000Z'),
        isCurrent: true,
      },
    }),
    prisma.gradeLevel.create({
      data: {
        schoolId: school.id,
        name: `Profile Grade ${crypto.randomUUID().slice(0, 8)}`,
        gradeNumber: 9,
      },
    }),
    prisma.section.create({
      data: { schoolId: school.id, name: `Profile ${crypto.randomUUID().slice(0, 8)}` },
    }),
    prisma.subject.create({
      data: { schoolId: school.id, name: `Profile Subject ${crypto.randomUUID().slice(0, 8)}` },
    }),
  ]);
  const classSection = await prisma.classSection.create({
    data: {
      schoolId: school.id,
      academicYearId: academicYear.id,
      gradeLevelId: gradeLevel.id,
      sectionId: section.id,
      displayName: 'Grade 9 Profile A',
    },
  });
  const classSubject = await prisma.classSubject.create({
    data: { classSectionId: classSection.id, subjectId: subject.id },
  });
  await Promise.all([
    prisma.studentEnrollment.create({
      data: {
        studentId: student.studentProfile.id,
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
    prisma.subjectTeacherMapping.create({
      data: {
        teacherId: teacher.teacherProfile.id,
        classSubjectId: classSubject.id,
        isPrimary: true,
      },
    }),
    prisma.workUpdate.create({
      data: {
        teacherUserId: teacher.id,
        text: privateWorkText,
        private: true,
        sharedWithAdmin: false,
      },
    }),
    prisma.resource.create({
      data: {
        schoolId: school.id,
        teacherUserId: teacher.id,
        classSectionId: classSection.id,
        classSubjectId: classSubject.id,
        type: 'NOTE',
        targetType: 'WHOLE_CLASS',
        title: 'Profile metric resource',
      },
    }),
    prisma.quiz.create({
      data: {
        schoolId: school.id,
        classSectionId: classSection.id,
        classSubjectId: classSubject.id,
        teacherUserId: teacher.id,
        title: 'Profile metric quiz',
        deadline: new Date(Date.now() + 86_400_000),
        answerKeyUnlockAt: new Date(Date.now() + 86_400_000),
      },
    }),
  ]);

  const deniedPermission = await prisma.permission.findUnique({
    where: { schoolId_slug: { schoolId: school.id, slug: 'quiz:manage' } },
  });
  assert.ok(deniedPermission);
  await prisma.userPermissionOverride.create({
    data: {
      userId: teacher.id,
      permissionId: deniedPermission.id,
      allowed: false,
      reason: 'Profile effective-permission fixture',
    },
  });
  [teacherAgent, principalAgent, studentAgent] = await Promise.all([
    login(teacher),
    login(principal),
    login(student),
  ]);
});

after(async () => {
  await prisma.$disconnect();
});

test('teacher profile is own-only, live, assignment-aware, and excludes private work data', async () => {
  await request(app).get('/api/v1/school/staff-profile/me').expect(401);
  const response = await teacherAgent.get('/api/v1/school/staff-profile/me').expect(200);
  const profile = response.body.data;
  assert.equal(profile.user.id, teacher.id);
  assert.equal(profile.user.kind, 'TEACHER');
  assert.equal(profile.profile.employeeNo, teacher.teacherProfile.employeeNo);
  assert.equal(profile.assignments.classes[0].classSection.displayName, 'Grade 9 Profile A');
  assert.equal(
    profile.assignments.subjects[0].classSubject.subject.name.startsWith('Profile Subject'),
    true,
  );
  assert.equal(profile.performance.avgStudentGrowth, 4.2);
  assert.equal(profile.performance.resourcesShared, 1);
  assert.equal(profile.performance.quizzesCreated, 1);
  assert.equal(profile.permissions.includes('quiz:manage'), false);
  assert.match(profile.privacy, /private Work Update text and totals are excluded/i);
  const serialized = JSON.stringify(response.body);
  assert.equal(serialized.includes(privateWorkText), false);
  assert.equal(serialized.includes('workUpdates'), false);
  assert.equal(serialized.includes('sharedWork'), false);
});

test('staff may edit only kind-appropriate contact and biography fields with value-free audit', async () => {
  const privateBio = `private-profile-bio-${crypto.randomUUID()}`;
  const updated = await teacherAgent
    .patch('/api/v1/school/staff-profile/me')
    .send({ phone: '+919900001234', title: 'Lead Teacher', bio: privateBio })
    .expect(200);
  assert.deepEqual(updated.body.data.changedFields, ['bio', 'phone', 'title']);

  const stored = await prisma.user.findUnique({
    where: { id: teacher.id },
    include: { teacherProfile: true },
  });
  assert.equal(stored.phone, '+919900001234');
  assert.equal(stored.teacherProfile.title, 'Lead Teacher');
  assert.equal(stored.teacherProfile.bio, privateBio);
  await teacherAgent.patch('/api/v1/school/staff-profile/me').send({ years: 9 }).expect(400);
  await teacherAgent
    .patch('/api/v1/school/staff-profile/me')
    .send({ employeeNo: 'ESCALATED' })
    .expect(400);

  const audit = await prisma.auditLog.findFirst({
    where: {
      schoolId: school.id,
      actorUserId: teacher.id,
      entityType: 'StaffProfile',
    },
    orderBy: { createdAt: 'desc' },
  });
  assert.deepEqual(audit.after, { changedFields: ['bio', 'phone', 'title'] });
  assert.deepEqual(audit.metadata, { source: 'staff-self-profile' });
  assert.equal(JSON.stringify(audit).includes(privateBio), false);
});

test('administrator profile has school health, and student identities cannot enter staff profiles', async () => {
  const response = await principalAgent.get('/api/v1/school/staff-profile/me').expect(200);
  assert.equal(response.body.data.user.kind, 'PRINCIPAL');
  assert.equal(response.body.data.profile.title, 'Principal');
  assert.equal(response.body.data.profile.years, 12);
  assert.equal(response.body.data.health.activeStudents >= 1, true);
  assert.equal(response.body.data.health.activeTeachers >= 1, true);
  assert.equal(response.body.data.health.activeClasses >= 1, true);
  assert.equal('performance' in response.body.data, false);

  await principalAgent
    .patch('/api/v1/school/staff-profile/me')
    .send({ years: 18, bio: 'Principal biography' })
    .expect(200);
  await principalAgent
    .patch('/api/v1/school/staff-profile/me')
    .send({ experience: 'Not an administrator field' })
    .expect(400);
  await studentAgent.get('/api/v1/school/staff-profile/me').expect(403);
});
