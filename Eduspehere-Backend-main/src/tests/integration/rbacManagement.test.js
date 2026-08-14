import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import v1Routes from '@/routes/v1/index.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';
import { TOKEN_TYPES } from '@/utils/constants/app.constant.js';
import { generateJwtToken, hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', v1Routes);

const password = 'RBAC-Integration-Only-42!';

let platformAdmin;
let schoolA;
let schoolB;
let principalA;
let schoolAdminA;
let teacherA;
let teacherB;
let unassignedPrincipalB;
let principalAgent;
let schoolAdminAgent;
let schoolAdminLogin;
let systemAgent;
let customRole;
let concurrentRole;
let auditStewardRole;
let schoolAPermissions;
let schoolARoles;
let schoolBPermissions;
let schoolBRoles;

const createTenantUser = async ({ schoolId, kind, label, withDefaultRole = true }) => {
  const roleSlug = {
    PRINCIPAL: 'principal',
    SCHOOL_ADMIN: 'school-admin',
    TEACHER: 'teacher',
    STUDENT: 'student',
  }[kind];
  const role = withDefaultRole
    ? await prisma.role.findUnique({
        where: { schoolId_slug: { schoolId, slug: roleSlug } },
      })
    : null;
  if (withDefaultRole) assert.ok(role);

  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@rbac.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      email,
      normalizedEmail: email,
      passwordHash: hashPassword(password),
      status: 'ACTIVE',
      mustChangePassword: false,
      ...(role ? { roles: { create: { roleId: role.id } } } : {}),
      ...(kind === 'TEACHER'
        ? { teacherProfile: { create: { schoolId } } }
        : kind === 'STUDENT'
          ? { studentProfile: { create: { schoolId } } }
          : { adminProfile: { create: { schoolId, kind } } }),
    },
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
  return { agent, response };
};

const createSystemClient = async (user) => {
  const sessionId = crypto.randomUUID();
  await prisma.userSession.create({
    data: {
      id: sessionId,
      userId: user.id,
      refreshHash: crypto.createHash('sha256').update(crypto.randomUUID()).digest('hex'),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  const token = generateJwtToken(
    {
      id: user.id,
      userId: user.id,
      sessionId,
      kind: 'SYSTEM_ADMIN',
      schoolId: null,
    },
    TOKEN_TYPES.ACCESS,
  );
  return Object.fromEntries(
    ['get', 'post', 'put', 'delete'].map((method) => [
      method,
      (path) => request(app)[method](path).set('Authorization', `Bearer ${token}`),
    ]),
  );
};

const bySlug = (records) => new Map(records.map((record) => [record.slug, record]));

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  await prisma.user.deleteMany({
    where: {
      kind: 'SYSTEM_ADMIN',
      schoolId: null,
      normalizedEmail: { startsWith: 'restricted-system.' },
    },
  });
  platformAdmin = await prisma.user.findFirst({
    where: {
      kind: 'SYSTEM_ADMIN',
      schoolId: null,
      normalizedEmail: (
        process.env.SEED_SYSTEM_ADMIN_EMAIL || 'system.admin@edusphere.local'
      ).toLowerCase(),
    },
  });
  assert.ok(platformAdmin, 'The isolated database must be seeded with a SystemAdmin');

  const suffix = `${Date.now()} ${crypto.randomUUID().slice(0, 8)}`;
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `RBAC School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `RBAC School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  [principalA, schoolAdminA, teacherA, teacherB, unassignedPrincipalB] = await Promise.all([
    createTenantUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'RBAC Principal A' }),
    createTenantUser({
      schoolId: schoolA.id,
      kind: 'SCHOOL_ADMIN',
      label: 'RBAC School Admin A',
    }),
    createTenantUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'RBAC Teacher A' }),
    createTenantUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'RBAC Teacher B' }),
    createTenantUser({
      schoolId: schoolB.id,
      kind: 'PRINCIPAL',
      label: 'RBAC Principal B',
      withDefaultRole: false,
    }),
  ]);

  ({ agent: principalAgent } = await loginTenant(principalA));
  ({ agent: schoolAdminAgent, response: schoolAdminLogin } = await loginTenant(schoolAdminA));
  systemAgent = await createSystemClient(platformAdmin);

  [schoolAPermissions, schoolARoles, schoolBPermissions, schoolBRoles] = await Promise.all([
    prisma.permission.findMany({ where: { schoolId: schoolA.id } }),
    prisma.role.findMany({ where: { schoolId: schoolA.id } }),
    prisma.permission.findMany({ where: { schoolId: schoolB.id } }),
    prisma.role.findMany({ where: { schoolId: schoolB.id } }),
  ]);
  schoolAPermissions = bySlug(schoolAPermissions);
  schoolARoles = bySlug(schoolARoles);
  schoolBPermissions = bySlug(schoolBPermissions);
  schoolBRoles = bySlug(schoolBRoles);
});

after(async () => {
  await prisma.$disconnect();
});

test('role and permission reads are explicit, safe, and tenant scoped', async () => {
  await request(app).get('/api/v1/school/rbac/roles').expect(401);

  const roles = await principalAgent.get('/api/v1/school/rbac/roles').expect(200);
  assert.equal(roles.body.data.items.length, 4);
  assert.equal(
    roles.body.data.items.every((role) => !('schoolId' in role)),
    true,
  );
  assert.equal(
    roles.body.data.items.every((role) =>
      role.permissions.every((permission) => !('schoolId' in permission)),
    ),
    true,
  );
  assert.doesNotMatch(JSON.stringify(roles.body), /password|normalizedEmail/i);

  const permissions = await principalAgent
    .get('/api/v1/school/rbac/permissions?module=rbac')
    .expect(200);
  assert.deepEqual(permissions.body.data.items.map((permission) => permission.slug).sort(), [
    'roles:manage',
    'roles:read',
  ]);
  const permission = await principalAgent
    .get(`/api/v1/school/rbac/permissions/${schoolAPermissions.get('roles:read').id}`)
    .expect(200);
  assert.equal(permission.body.data.slug, 'roles:read');
  assert.equal(permission.body.data.schoolId, undefined);

  await principalAgent
    .get(`/api/v1/school/rbac/roles/${schoolBRoles.get('teacher').id}`)
    .expect(404);
  await principalAgent
    .get(`/api/v1/school/rbac/permissions/${schoolBPermissions.get('roles:read').id}`)
    .expect(404);
  await principalAgent.get(`/api/v1/school/rbac/users/${teacherB.id}`).expect(404);
  await principalAgent.get(`/api/v1/school/rbac/roles?schoolId=${schoolB.id}`).expect(400);
  await principalAgent
    .delete(`/api/v1/school/rbac/roles/${schoolARoles.get('teacher').id}`)
    .expect(404);

  const selected = await systemAgent
    .get(`/api/v1/onboarding/schools/${schoolA.id}/rbac/roles`)
    .expect(200);
  assert.equal(selected.body.data.items.length, 4);
  const restrictedSystemEmail = `restricted-system.${crypto.randomUUID()}@rbac.edusphere.local`;
  const restrictedSystem = await prisma.user.create({
    data: {
      kind: 'SYSTEM_ADMIN',
      fullName: 'Restricted RBAC System User',
      email: restrictedSystemEmail,
      normalizedEmail: restrictedSystemEmail,
      status: 'ACTIVE',
      mustChangePassword: false,
    },
  });
  const restrictedSystemClient = await createSystemClient(restrictedSystem);
  await restrictedSystemClient
    .get(`/api/v1/onboarding/schools/${schoolA.id}/rbac/roles`)
    .expect(403);
  await prisma.user.delete({ where: { id: restrictedSystem.id } });
  await systemAgent
    .get(
      `/api/v1/onboarding/schools/${schoolA.id}/rbac/permissions/${schoolAPermissions.get('roles:read').id}`,
    )
    .expect(200);
  await systemAgent
    .get(
      `/api/v1/onboarding/schools/${schoolA.id}/rbac/permissions/${schoolBPermissions.get('roles:read').id}`,
    )
    .expect(404);
  await systemAgent.get('/api/v1/school/rbac/roles').expect(403);
  await principalAgent.get(`/api/v1/onboarding/schools/${schoolA.id}/rbac/roles`).expect(403);
});

test('custom roles and atomic permission replacement prevent tenant escalation', async () => {
  const created = await principalAgent
    .post('/api/v1/school/rbac/roles')
    .send({
      role: {
        name: '  Class   Mentor ',
        permissionIds: [
          schoolAPermissions.get('roles:read').id,
          schoolAPermissions.get('academics:read').id,
        ],
      },
    })
    .expect(201);
  customRole = created.body.data;
  assert.equal(customRole.slug, 'class-mentor');
  assert.equal(customRole.isSystem, false);
  assert.deepEqual(customRole.permissions.map((permission) => permission.slug).sort(), [
    'academics:read',
    'roles:read',
  ]);

  const concurrentName = `Concurrent Mentor ${crypto.randomUUID().slice(0, 8)}`;
  const concurrent = await Promise.all(
    [1, 2].map(() =>
      principalAgent.post('/api/v1/school/rbac/roles').send({
        role: {
          name: concurrentName,
          permissionIds: [schoolAPermissions.get('roles:read').id],
        },
      }),
    ),
  );
  assert.deepEqual(concurrent.map((response) => response.status).sort(), [201, 409]);
  concurrentRole = concurrent.find((response) => response.status === 201).body.data;

  await schoolAdminAgent
    .post('/api/v1/school/rbac/roles')
    .send({
      role: {
        name: 'Escalated Auditor',
        permissionIds: [schoolAPermissions.get('audit:view-school').id],
      },
    })
    .expect(403);

  const forgedAdminToken = generateJwtToken(
    {
      ...schoolAdminLogin.body.data.payload,
      permissions: ['roles:manage', 'roles:read', 'audit:view-school', 'viewing-as:manage'],
    },
    TOKEN_TYPES.ACCESS,
  );
  await request(app)
    .post('/api/v1/school/rbac/roles')
    .set('Authorization', `Bearer ${forgedAdminToken}`)
    .send({
      role: {
        name: 'Forged Auditor',
        permissionIds: [schoolAPermissions.get('audit:view-school').id],
      },
    })
    .expect(403);

  await schoolAdminAgent
    .put(`/api/v1/school/rbac/roles/${schoolARoles.get('teacher').id}/permissions`)
    .send({ permissionIds: [schoolAPermissions.get('academics:read').id] })
    .expect(403);
  await principalAgent
    .put(`/api/v1/school/rbac/roles/${schoolARoles.get('principal').id}/permissions`)
    .send({ permissionIds: [schoolAPermissions.get('roles:read').id] })
    .expect(403);
  await principalAgent
    .put(`/api/v1/school/rbac/roles/${customRole.id}/permissions`)
    .send({ permissionIds: [schoolBPermissions.get('roles:read').id] })
    .expect(400);

  const updated = await principalAgent
    .put(`/api/v1/school/rbac/roles/${customRole.id}/permissions`)
    .send({ permissionIds: [schoolAPermissions.get('roles:read').id] })
    .expect(200);
  assert.deepEqual(
    updated.body.data.permissions.map((permission) => permission.slug),
    ['roles:read'],
  );

  const auditSteward = await principalAgent
    .post('/api/v1/school/rbac/roles')
    .send({
      role: {
        name: 'Audit Steward',
        permissionIds: [schoolAPermissions.get('audit:view-school').id],
      },
    })
    .expect(201);
  auditStewardRole = auditSteward.body.data;
});

test('role assignments are append-only, windowed, and protected from escalation', async () => {
  const concurrentAssignments = await Promise.all(
    [1, 2].map(() =>
      principalAgent
        .post(`/api/v1/school/rbac/users/${teacherA.id}/role-assignments`)
        .send({ roleId: concurrentRole.id }),
    ),
  );
  assert.deepEqual(concurrentAssignments.map((response) => response.status).sort(), [201, 409]);
  assert.equal(
    await prisma.userRole.count({
      where: { userId: teacherA.id, roleId: concurrentRole.id },
    }),
    1,
  );

  const first = await principalAgent
    .post(`/api/v1/school/rbac/users/${teacherA.id}/role-assignments`)
    .send({
      roleId: customRole.id,
      startsAt: '2030-01-01T00:00:00.000Z',
      endsAt: '2030-06-01T00:00:00.000Z',
    })
    .expect(201);
  assert.equal(first.body.data.role.slug, customRole.slug);

  await principalAgent
    .post(`/api/v1/school/rbac/users/${teacherA.id}/role-assignments`)
    .send({
      roleId: customRole.id,
      startsAt: '2030-05-01T00:00:00.000Z',
      endsAt: '2030-07-01T00:00:00.000Z',
    })
    .expect(409);

  await principalAgent
    .post(`/api/v1/school/rbac/users/${teacherA.id}/role-assignments`)
    .send({
      roleId: customRole.id,
      startsAt: '2030-06-01T00:00:00.000Z',
      endsAt: '2030-07-01T00:00:00.000Z',
    })
    .expect(201);
  assert.equal(
    await prisma.userRole.count({ where: { userId: teacherA.id, roleId: customRole.id } }),
    2,
  );

  await principalAgent
    .post(`/api/v1/school/rbac/users/${principalA.id}/role-assignments`)
    .send({ roleId: customRole.id })
    .expect(403);
  await principalAgent
    .post(`/api/v1/school/rbac/users/${teacherA.id}/role-assignments`)
    .send({ roleId: schoolARoles.get('principal').id })
    .expect(403);
  await principalAgent
    .post(`/api/v1/school/rbac/users/${teacherA.id}/role-assignments`)
    .send({ roleId: schoolARoles.get('student').id })
    .expect(400);
  await principalAgent
    .post(`/api/v1/school/rbac/users/${teacherB.id}/role-assignments`)
    .send({ roleId: customRole.id })
    .expect(404);
  await principalAgent
    .post(`/api/v1/school/rbac/users/${teacherA.id}/role-assignments`)
    .send({ roleId: schoolBRoles.get('teacher').id })
    .expect(404);
  await schoolAdminAgent
    .post(`/api/v1/school/rbac/users/${teacherA.id}/role-assignments`)
    .send({ roleId: auditStewardRole.id })
    .expect(403);
});

test('permission overrides use canonical authority and never permit self mutation', async () => {
  const rolesRead = schoolAPermissions.get('roles:read');
  const allowed = await principalAgent
    .put(`/api/v1/school/rbac/users/${teacherA.id}/permission-overrides/${rolesRead.id}`)
    .send({ allowed: true, reason: 'Mentor access approved by the Principal' })
    .expect(200);
  assert.equal(allowed.body.data.permission.slug, 'roles:read');
  assert.equal(allowed.body.data.allowed, true);

  const access = await principalAgent.get(`/api/v1/school/rbac/users/${teacherA.id}`).expect(200);
  assert.equal(access.body.data.effectivePermissions.includes('roles:read'), true);
  assert.doesNotMatch(JSON.stringify(access.body), /passwordHash|normalizedEmail/i);

  await principalAgent
    .put(`/api/v1/school/rbac/users/${principalA.id}/permission-overrides/${rolesRead.id}`)
    .send({ allowed: true, reason: 'Attempted self escalation' })
    .expect(403);
  await principalAgent
    .put(
      `/api/v1/school/rbac/users/${teacherA.id}/permission-overrides/${schoolBPermissions.get('roles:read').id}`,
    )
    .send({ allowed: true, reason: 'Attempted cross tenant grant' })
    .expect(400);
  await schoolAdminAgent
    .put(
      `/api/v1/school/rbac/users/${teacherA.id}/permission-overrides/${schoolAPermissions.get('audit:view-school').id}`,
    )
    .send({ allowed: true, reason: 'Attempted privileged grant' })
    .expect(403);

  const denyPermission = schoolAPermissions.get('viewing-as:manage');
  const concurrent = await Promise.all(
    [1, 2].map(() =>
      schoolAdminAgent
        .put(`/api/v1/school/rbac/users/${teacherA.id}/permission-overrides/${denyPermission.id}`)
        .send({ allowed: false, reason: 'Explicitly denied by school administration' }),
    ),
  );
  assert.deepEqual(
    concurrent.map((response) => response.status),
    [200, 200],
  );
  assert.equal(
    await prisma.userPermissionOverride.count({
      where: { userId: teacherA.id, permissionId: denyPermission.id },
    }),
    1,
  );
});

test('SystemAdmin selected-school equivalents can manage Principal access without cross-tenant references', async () => {
  const principalRoleB = schoolBRoles.get('principal');
  const updated = await systemAgent
    .put(`/api/v1/onboarding/schools/${schoolB.id}/rbac/roles/${principalRoleB.id}/permissions`)
    .send({
      permissionIds: [
        schoolBPermissions.get('roles:read').id,
        schoolBPermissions.get('roles:manage').id,
      ],
    })
    .expect(200);
  assert.deepEqual(updated.body.data.permissions.map((permission) => permission.slug).sort(), [
    'roles:manage',
    'roles:read',
  ]);

  await systemAgent
    .put(`/api/v1/onboarding/schools/${schoolB.id}/rbac/roles/${principalRoleB.id}/permissions`)
    .send({ permissionIds: [schoolAPermissions.get('roles:read').id] })
    .expect(400);

  const assignment = await systemAgent
    .post(
      `/api/v1/onboarding/schools/${schoolB.id}/rbac/users/${unassignedPrincipalB.id}/role-assignments`,
    )
    .send({ roleId: principalRoleB.id })
    .expect(201);
  assert.equal(assignment.body.data.role.slug, 'principal');
  assert.equal(
    await prisma.userRole.count({
      where: { userId: unassignedPrincipalB.id, roleId: principalRoleB.id },
    }),
    1,
  );

  await systemAgent
    .post(`/api/v1/onboarding/schools/${schoolB.id}/rbac/users/${teacherA.id}/role-assignments`)
    .send({ roleId: principalRoleB.id })
    .expect(404);
});

test('every RBAC mutation has a safe immutable audit record', async () => {
  const audits = await prisma.auditLog.findMany({
    where: {
      schoolId: { in: [schoolA.id, schoolB.id] },
      entityType: {
        in: ['Role', 'RolePermissionSet', 'UserRoleAssignment', 'UserPermissionOverride'],
      },
    },
  });
  assert.ok(audits.length >= 9);
  assert.equal(
    audits.some((audit) => audit.metadata?.source === 'school-tenant-rbac'),
    true,
  );
  assert.equal(
    audits.some((audit) => audit.metadata?.source === 'system-admin-school-rbac'),
    true,
  );
  assert.doesNotMatch(
    JSON.stringify(
      audits.map(({ before: previous, after, metadata }) => ({ previous, after, metadata })),
    ),
    /password|token|normalizedEmail/i,
  );
});
