import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import bcrypt from 'bcrypt';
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
const credentialDeliveries = [];
const recoveryDeliveries = [];

app.locals.schoolUserCredentialDelivery = async (delivery) => {
  credentialDeliveries.push(delivery);
  return { state: 'QUEUED' };
};
app.locals.studentRecoveryEmailDelivery = async (delivery) => {
  recoveryDeliveries.push(delivery);
  return { state: 'QUEUED' };
};
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/school', schoolRoutes);

const actorPassword = 'Tenant-Actor-Password1!';

let platformAdmin;
let schoolA;
let schoolB;
let principalA;
let principalB;
let schoolAdminA;
let mustChangeTeacher;
let principalAgent;
let principalLogin;
let principalBAgent;
let schoolAdminAgent;
let classSectionA;
let rosterStudent;
let rosterCredential;
let secretConfigKey;
let secretMarker;

const createTenantActor = async ({ schoolId, kind, label, mustChangePassword = false }) => {
  const roleSlug = {
    PRINCIPAL: 'principal',
    SCHOOL_ADMIN: 'school-admin',
    TEACHER: 'teacher',
  }[kind];
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug } },
  });
  assert.ok(role);

  const emailLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const normalizedEmail = `${emailLabel}.${crypto.randomUUID()}@tenant-test.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      email: normalizedEmail,
      normalizedEmail,
      passwordHash: hashPassword(actorPassword),
      status: mustChangePassword ? 'INVITED' : 'ACTIVE',
      mustChangePassword,
      invitedAt: mustChangePassword ? new Date() : null,
      roles: { create: { roleId: role.id } },
      ...(kind === 'TEACHER'
        ? { teacherProfile: { create: { schoolId } } }
        : { adminProfile: { create: { schoolId, kind } } }),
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

  const uniqueSuffix = `${Date.now()} ${crypto.randomUUID().slice(0, 8)}`;
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Tenant API School A ${uniqueSuffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Tenant API School B ${uniqueSuffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  const academicYear = await prisma.academicYear.create({
    data: {
      schoolId: schoolA.id,
      name: `Current Year ${uniqueSuffix}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: { schoolId: schoolA.id, name: `Grade 8 ${uniqueSuffix}`, gradeNumber: 8 },
  });
  const section = await prisma.section.create({
    data: { schoolId: schoolA.id, name: `A ${crypto.randomUUID().slice(0, 6)}` },
  });
  classSectionA = await prisma.classSection.create({
    data: {
      schoolId: schoolA.id,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Grade 8 A',
    },
  });

  principalA = await createTenantActor({
    schoolId: schoolA.id,
    kind: 'PRINCIPAL',
    label: 'Principal A',
  });
  principalB = await createTenantActor({
    schoolId: schoolB.id,
    kind: 'PRINCIPAL',
    label: 'Principal B',
  });
  schoolAdminA = await createTenantActor({
    schoolId: schoolA.id,
    kind: 'SCHOOL_ADMIN',
    label: 'School Admin A',
  });
  mustChangeTeacher = await createTenantActor({
    schoolId: schoolA.id,
    kind: 'TEACHER',
    label: 'Must Change Teacher',
    mustChangePassword: true,
  });

  ({ agent: principalAgent, response: principalLogin } = await loginTenant(principalA));
  ({ agent: principalBAgent } = await loginTenant(principalB));
  ({ agent: schoolAdminAgent } = await loginTenant(schoolAdminA));

  const config = await prisma.configValue.findFirst({
    where: { schoolId: schoolA.id },
    orderBy: { key: 'asc' },
  });
  assert.ok(config);
  secretConfigKey = config.key;
  secretMarker = `must-not-leak-${crypto.randomUUID()}`;
  await prisma.configValue.update({
    where: { id: config.id },
    data: { value: secretMarker, isSecret: true },
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('school context requires an authenticated tenant user with a changed password', async () => {
  await request(app).get('/api/v1/school/context').expect(401);

  const sessionId = crypto.randomUUID();
  await prisma.userSession.create({
    data: {
      id: sessionId,
      userId: platformAdmin.id,
      refreshHash: crypto.createHash('sha256').update(crypto.randomUUID()).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  const platformToken = generateJwtToken(
    {
      id: platformAdmin.id,
      userId: platformAdmin.id,
      sessionId,
      kind: 'SYSTEM_ADMIN',
      schoolId: null,
    },
    TOKEN_TYPES.ACCESS,
  );
  await request(app)
    .get('/api/v1/school/context')
    .set('Authorization', `Bearer ${platformToken}`)
    .expect(403);

  const { agent: invitedAgent } = await loginTenant(mustChangeTeacher);
  await invitedAgent.get('/api/v1/school/context').expect(403);
});

test('school context returns canonical tenant metadata and redacts secret configuration', async () => {
  const response = await principalAgent.get('/api/v1/school/context').expect(200);

  assert.equal(response.body.data.user.id, principalA.id);
  assert.equal(response.body.data.user.schoolId, schoolA.id);
  assert.equal(response.body.data.school.id, schoolA.id);
  assert.equal(
    response.body.data.roles.some((role) => role.slug === 'principal'),
    true,
  );
  assert.equal(
    response.body.data.availableRoles.some((role) => role.slug === 'teacher'),
    true,
  );
  assert.equal(response.body.data.permissions.includes('school:users:manage'), true);
  assert.equal(response.body.data.features.length > 0, true);
  assert.equal(response.body.data.configuration.length > 0, true);

  const secretConfig = response.body.data.configuration.find(
    (configuration) => configuration.key === secretConfigKey,
  );
  assert.ok(secretConfig);
  assert.equal(secretConfig.value, null);
  assert.equal(secretConfig.isConfigured, true);
  const serialized = JSON.stringify(response.body);
  assert.equal(serialized.includes(secretMarker), false);
  assert.doesNotMatch(serialized, /passwordHash|normalizedEmail|isSecret/i);
});

test('principal and school-admin invitations create the seeded role and kind-specific profile', async () => {
  const teacherIdempotencyKey = crypto.randomUUID();
  const teacherEmail = `teacher.${crypto.randomUUID()}@tenant-test.edusphere.local`;
  const teacherPayload = {
    user: {
      fullName: '  Tenant   Teacher ',
      email: teacherEmail.toUpperCase(),
      kind: 'TEACHER',
      profile: { employeeNo: ' emp-100 ', title: '  Class   Teacher ' },
    },
  };

  await principalAgent.post('/api/v1/school/users').send(teacherPayload).expect(400);
  const invitedTeacher = await principalAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', teacherIdempotencyKey)
    .send(teacherPayload);
  assert.equal(invitedTeacher.status, 201, JSON.stringify(invitedTeacher.body));

  assert.equal(invitedTeacher.body.data.user.schoolId, schoolA.id);
  assert.equal(invitedTeacher.body.data.user.fullName, 'Tenant Teacher');
  assert.equal(invitedTeacher.body.data.user.email, teacherEmail.toLowerCase());
  assert.equal(invitedTeacher.body.data.user.roles[0].slug, 'teacher');
  assert.deepEqual(invitedTeacher.body.data.user.profile, {
    employeeNo: 'EMP-100',
    title: 'Class Teacher',
  });
  assert.deepEqual(invitedTeacher.body.data.credentialDelivery, {
    channel: 'EMAIL',
    state: 'QUEUED',
  });

  const capturedDelivery = credentialDeliveries.at(-1);
  assert.equal(capturedDelivery.kind, 'TEACHER');
  const storedTeacher = await prisma.user.findUnique({
    where: { id: invitedTeacher.body.data.user.id },
    include: { teacherProfile: true, roles: { include: { role: true } } },
  });
  assert.equal(storedTeacher.teacherProfile.employeeNo, 'EMP-100');
  assert.equal(storedTeacher.teacherProfile.title, 'Class Teacher');
  assert.equal(storedTeacher.roles[0].role.slug, 'teacher');
  assert.equal(storedTeacher.mustChangePassword, true);
  assert.equal(
    bcrypt.compareSync(capturedDelivery.temporaryPassword, storedTeacher.passwordHash),
    true,
  );

  const replay = await principalAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', teacherIdempotencyKey)
    .send({
      user: {
        fullName: 'Tenant Teacher',
        email: teacherEmail,
        kind: 'TEACHER',
        profile: { employeeNo: 'EMP-100', title: 'Class Teacher' },
      },
    })
    .expect(201);
  assert.equal(replay.body.data.user.id, storedTeacher.id);
  assert.equal(replay.body.data.idempotentReplay, true);

  await principalAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', teacherIdempotencyKey)
    .send({
      user: {
        fullName: 'Tenant Teacher',
        email: teacherEmail,
        kind: 'TEACHER',
        profile: { employeeNo: 'EMP-100', title: 'Changed Title' },
      },
    })
    .expect(409);

  await principalAgent
    .post('/api/v1/school/users')
    .send({
      user: {
        fullName: 'Legacy Student Invitation',
        kind: 'STUDENT',
      },
    })
    .expect(400);

  const importedStudents = await principalAgent
    .post('/api/v1/school/students/import')
    .send({
      students: [
        {
          fullName: 'Tenant Student',
          admissionNo: ' adm-100 ',
          rollNo: ' roll-7 ',
          classSectionId: classSectionA.id,
        },
        {
          fullName: 'Tenant Student',
          admissionNo: ' adm-101 ',
          rollNo: ' roll-8 ',
          classSectionId: classSectionA.id,
        },
      ],
    })
    .expect(201);
  assert.equal(importedStudents.body.data.students.length, 2);
  assert.equal(importedStudents.body.data.students[0].email, null);
  assert.equal(importedStudents.body.data.students[0].username, null);
  assert.equal(importedStudents.body.data.students[0].profile.admissionNo, 'ADM-100');
  assert.equal(importedStudents.body.data.students[0].profile.enrollments[0].rollNo, 'ROLL-7');
  assert.notEqual(
    importedStudents.body.data.students[0].profile.studentCode,
    importedStudents.body.data.students[1].profile.studentCode,
  );

  const issued = await principalAgent
    .post('/api/v1/school/students/credentials/issue')
    .send({ studentUserIds: [importedStudents.body.data.students[0].id] })
    .expect(201);
  const studentCredential = issued.body.data.credentials[0];
  rosterStudent = importedStudents.body.data.students[0];
  rosterCredential = studentCredential;
  assert.match(studentCredential.username, /^[A-Z0-9]+-[A-Z]+-\d{4}$/);
  assert.match(studentCredential.temporaryPassword, /^[A-Z][a-z]{5}\d{2}$/);
  const studentLogin = await request(app).post('/api/v1/auth/login').send({
    identifier: studentCredential.username,
    password: studentCredential.temporaryPassword,
  });
  assert.equal(studentLogin.status, 200, JSON.stringify(studentLogin.body));
  assert.equal(studentLogin.body.data.payload.schoolId, schoolA.id);
  assert.equal(studentLogin.body.data.payload.kind, 'STUDENT');

  const invitedAdmin = await principalAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      user: {
        fullName: 'Invited School Admin',
        email: `school-admin.${crypto.randomUUID()}@tenant-test.edusphere.local`,
        kind: 'SCHOOL_ADMIN',
      },
    })
    .expect(201);
  assert.equal(invitedAdmin.body.data.user.roles[0].slug, 'school-admin');
  assert.deepEqual(invitedAdmin.body.data.user.profile, { employeeNo: null });

  const schoolAdminTeacher = await schoolAdminAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      user: {
        fullName: 'Admin Invited Teacher',
        email: `admin-teacher.${crypto.randomUUID()}@tenant-test.edusphere.local`,
        kind: 'TEACHER',
        profile: { employeeNo: 'EMP-200' },
      },
    })
    .expect(201);
  assert.equal(schoolAdminTeacher.body.data.user.schoolId, schoolA.id);
});

test('student recovery uses verified email while authorised rotation remains an override', async () => {
  const permanentPassword = 'student-permanent-recovery-phrase-2026';
  const resetPassword = 'student-reset-password-phrase-2026';
  const recoveryEmail = `student.recovery.${crypto.randomUUID()}@tenant-test.edusphere.local`;
  const studentAgent = request.agent(app);

  await studentAgent
    .post('/api/v1/auth/login')
    .send({ identifier: rosterCredential.username, password: rosterCredential.temporaryPassword })
    .expect(200);
  await studentAgent
    .post('/api/v1/auth/change-password')
    .send({ currentPassword: rosterCredential.temporaryPassword, newPassword: permanentPassword })
    .expect(200);

  const requested = await studentAgent
    .post('/api/v1/auth/recovery-email')
    .send({ email: recoveryEmail })
    .expect(200);
  assert.equal(requested.body.data.state, 'VERIFICATION_SENT');
  const verificationDelivery = recoveryDeliveries.at(-1);
  assert.equal(verificationDelivery.payload.email, recoveryEmail);
  const verificationToken = new URL(verificationDelivery.payload.verificationUrl).searchParams.get(
    'token',
  );
  assert.ok(verificationToken);

  await request(app)
    .post('/api/v1/auth/recovery-email/verify')
    .send({ token: verificationToken })
    .expect(200);
  const recoveryStatus = await studentAgent.get('/api/v1/auth/recovery-email').expect(200);
  assert.equal(recoveryStatus.body.data.configured, true);
  assert.equal(recoveryStatus.body.data.maskedEmail.includes('@tenant-test.edusphere.local'), true);

  await request(app)
    .post('/api/v1/auth/forgot-password')
    .send({ username: rosterCredential.username })
    .expect(200);
  const resetDelivery = recoveryDeliveries.at(-1);
  const resetToken = new URL(resetDelivery.payload.resetUrl).searchParams.get('token');
  assert.ok(resetToken);
  await request(app)
    .post('/api/v1/auth/reset-password')
    .send({ token: resetToken, newPassword: resetPassword })
    .expect(200);
  await studentAgent.get('/api/v1/auth/me').expect(401);

  const resetAgent = request.agent(app);
  await resetAgent
    .post('/api/v1/auth/login')
    .send({ identifier: rosterCredential.username, password: resetPassword })
    .expect(200);
  const rotated = await principalAgent
    .post(`/api/v1/school/students/${rosterStudent.id}/credentials/rotate`)
    .send({ reason: 'Student requested an authorised manual reset' })
    .expect(200)
    .expect('Cache-Control', 'no-store');
  assert.equal(rotated.body.data.credential.username, rosterCredential.username);
  await resetAgent.get('/api/v1/auth/me').expect(401);
  const rotatedLogin = await request(app).post('/api/v1/auth/login').send({
    identifier: rosterCredential.username,
    password: rotated.body.data.credential.temporaryPassword,
  });
  assert.equal(rotatedLogin.status, 200, JSON.stringify(rotatedLogin.body));
  assert.equal(rotatedLogin.body.data.payload.mustChangePassword, true);
});

test('CSV-style bulk invitations are atomic, idempotent, and never expose credentials', async () => {
  const idempotencyKey = crypto.randomUUID();
  const emailOne = `bulk-teacher-one.${crypto.randomUUID()}@tenant-test.edusphere.local`;
  const emailTwo = `bulk-teacher-two.${crypto.randomUUID()}@tenant-test.edusphere.local`;
  const deliveryCountBefore = credentialDeliveries.length;
  const payload = {
    import: {
      kind: 'TEACHER',
      users: [
        {
          fullName: 'Bulk Teacher One',
          email: emailOne.toUpperCase(),
          profile: { employeeNo: `bulk-${crypto.randomUUID().slice(0, 8)}`, title: 'Teacher' },
        },
        {
          fullName: 'Bulk Teacher Two',
          email: emailTwo,
          profile: { employeeNo: `bulk-${crypto.randomUUID().slice(0, 8)}` },
        },
      ],
    },
  };

  const imported = await principalAgent
    .post('/api/v1/school/users/bulk')
    .set('Idempotency-Key', idempotencyKey)
    .send(payload)
    .expect(201);
  assert.deepEqual(imported.body.data.summary, {
    requested: 2,
    created: 2,
    queued: 2,
    failed: 0,
    pending: 0,
  });
  assert.equal(imported.body.data.idempotentReplay, false);
  assert.equal(
    imported.body.data.users.every((user) => user.schoolId === schoolA.id),
    true,
  );
  assert.equal(credentialDeliveries.length, deliveryCountBefore + 2);
  assert.doesNotMatch(
    JSON.stringify(imported.body),
    /temporaryPassword|passwordHash|normalizedEmail/i,
  );

  const replay = await principalAgent
    .post('/api/v1/school/users/bulk')
    .set('Idempotency-Key', idempotencyKey)
    .send(payload)
    .expect(201);
  assert.equal(replay.body.data.idempotentReplay, true);
  assert.equal(replay.body.data.summary.created, 0);
  assert.equal(credentialDeliveries.length, deliveryCountBefore + 2);

  const blockedEmail = `bulk-rollback.${crypto.randomUUID()}@tenant-test.edusphere.local`;
  const conflict = await principalAgent
    .post('/api/v1/school/users/bulk')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      import: {
        kind: 'TEACHER',
        users: [
          { fullName: 'Would Be Created', email: blockedEmail },
          { fullName: 'Conflicting Teacher', email: emailOne },
        ],
      },
    });
  assert.equal(conflict.status, 409, JSON.stringify(conflict.body));
  assert.equal(
    await prisma.user.count({ where: { schoolId: schoolA.id, normalizedEmail: blockedEmail } }),
    0,
  );

  await principalAgent
    .post('/api/v1/school/users/bulk')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      import: {
        kind: 'STUDENT',
        users: [
          { fullName: 'Duplicate One', email: blockedEmail },
          { fullName: 'Duplicate Two', email: blockedEmail.toUpperCase() },
        ],
      },
    })
    .expect(409);
  assert.equal(
    await prisma.user.count({ where: { schoolId: schoolA.id, normalizedEmail: blockedEmail } }),
    0,
  );
});

test('tenant invitation policy rejects role escalation and academic enrollment inputs', async () => {
  for (const kind of ['PRINCIPAL', 'SYSTEM_ADMIN']) {
    await principalAgent
      .post('/api/v1/school/users')
      .set('Idempotency-Key', crypto.randomUUID())
      .send({
        user: {
          fullName: `Escalation ${kind}`,
          email: `escalation.${kind.toLowerCase()}.${crypto.randomUUID()}@tenant-test.edusphere.local`,
          kind,
        },
      })
      .expect(403);
  }

  for (const kind of ['PRINCIPAL', 'SCHOOL_ADMIN']) {
    await schoolAdminAgent
      .post('/api/v1/school/users')
      .set('Idempotency-Key', crypto.randomUUID())
      .send({
        user: {
          fullName: `Admin Escalation ${kind}`,
          email: `admin.escalation.${kind.toLowerCase()}.${crypto.randomUUID()}@tenant-test.edusphere.local`,
          kind,
        },
      })
      .expect(403);
  }

  await principalAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      user: {
        fullName: 'Academic Injection',
        email: `academic-injection.${crypto.randomUUID()}@tenant-test.edusphere.local`,
        kind: 'STUDENT',
        profile: { academicYearId: crypto.randomUUID() },
      },
    })
    .expect(400);
});

test('email is globally unique while school-scoped profile identifiers remain reusable', async () => {
  const existingTeacher = await prisma.user.findFirst({
    where: { schoolId: schoolA.id, teacherProfile: { is: { employeeNo: 'EMP-100' } } },
  });
  const existingStudent = await prisma.user.findFirst({
    where: { schoolId: schoolA.id, studentProfile: { is: { admissionNo: 'ADM-100' } } },
  });
  assert.ok(existingTeacher);
  assert.ok(existingStudent);

  const duplicateEmail = await principalAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      user: {
        fullName: 'Duplicate Email',
        email: existingTeacher.email.toUpperCase(),
        kind: 'STUDENT',
      },
    });
  assert.equal(duplicateEmail.status, 409, JSON.stringify(duplicateEmail.body));
  await principalBAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      user: {
        fullName: 'Cross Tenant Duplicate Email',
        email: existingTeacher.email.toUpperCase(),
        kind: 'STUDENT',
      },
    })
    .expect(409);
  await principalAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      user: {
        fullName: 'Duplicate Employee',
        email: `duplicate-employee.${crypto.randomUUID()}@tenant-test.edusphere.local`,
        kind: 'TEACHER',
        profile: { employeeNo: 'emp-100' },
      },
    })
    .expect(409);
  await principalAgent
    .post('/api/v1/school/students/import')
    .send({
      students: [
        {
          fullName: 'Duplicate Roll',
          admissionNo: 'ADM-102',
          rollNo: 'roll-7',
          classSectionId: classSectionA.id,
        },
      ],
    })
    .expect(409);

  const crossTenantTeacher = await principalBAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      user: {
        fullName: 'Other Tenant Teacher',
        email: `other-tenant.${crypto.randomUUID()}@tenant-test.edusphere.local`,
        kind: 'TEACHER',
        profile: { employeeNo: 'EMP-100' },
      },
    })
    .expect(201);
  assert.equal(crossTenantTeacher.body.data.user.schoolId, schoolB.id);
});

test('tenant user list ignores token tenant claims and never crosses the canonical school boundary', async () => {
  const forgedTenantToken = generateJwtToken(
    { ...principalLogin.body.data.payload, schoolId: schoolB.id },
    TOKEN_TYPES.ACCESS,
  );
  const response = await request(app)
    .get('/api/v1/school/users')
    .set('Authorization', `Bearer ${forgedTenantToken}`)
    .query({ page: 1, limit: 100 })
    .expect(200);

  assert.equal(response.body.data.items.length > 0, true);
  assert.equal(
    response.body.data.items.every((user) => user.schoolId === schoolA.id),
    true,
  );
  assert.equal(
    response.body.data.items.some((user) => user.id === principalB.id),
    false,
  );
  assert.equal(
    response.body.data.items.some((user) => user.schoolId === schoolB.id),
    false,
  );
  assert.doesNotMatch(
    JSON.stringify(response.body),
    /passwordHash|temporaryPassword|normalizedEmail/i,
  );

  await principalAgent.get('/api/v1/school/users').query({ schoolId: schoolB.id }).expect(400);
  const crossTenantBody = await principalAgent
    .post('/api/v1/school/users')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      schoolId: schoolB.id,
      user: {
        fullName: 'Cross Tenant Injection',
        email: `cross-tenant.${crypto.randomUUID()}@tenant-test.edusphere.local`,
        kind: 'TEACHER',
      },
    });
  assert.equal(crossTenantBody.status, 400, JSON.stringify(crossTenantBody.body));
});
