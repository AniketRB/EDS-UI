import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const SHARED_SEED_PASSWORD =
  process.env.SEED_SHARED_PASSWORD ||
  process.env.SEED_SYSTEM_ADMIN_PASSWORD ||
  null;

const SYSTEM_ADMINS = [
  {
    fullName: process.env.SEED_SYSTEM_ADMIN_NAME || 'EduSphere System Admin',
    email: process.env.SEED_SYSTEM_ADMIN_EMAIL || 'system.admin@edusphere.local',
    employeeNo: process.env.SEED_SYSTEM_ADMIN_EMPLOYEE_NO || 'SYS-ADMIN-001',
  },
  {
    fullName: 'EduSphere Operations Admin',
    email: 'system.admin2@edusphere.local',
    employeeNo: 'SYS-ADMIN-002',
  },
];

const PLATFORM_PERMISSIONS = [
  ['school:manage', 'Manage Schools', 'tenant', 'Create and manage school tenants.'],
  [
    'master-data:manage',
    'Manage Master Data',
    'master-data',
    'Manage tenant academic and operational master data.',
  ],
  ['users:manage', 'Manage Users', 'identity', 'Create and manage users across tenants.'],
  ['roles:manage', 'Manage Roles', 'rbac', 'Manage roles, permissions, and overrides.'],
  [
    'config:manage',
    'Manage Configuration',
    'config',
    'Manage tenant feature flags and config values.',
  ],
  ['audit:view', 'View Audit Logs', 'audit', 'View platform and tenant audit history.'],
];

const upsertNullableScopedRecord = async ({ model, where, create, update }) => {
  const existing = await prisma[model].findFirst({ where });
  if (existing) {
    return prisma[model].update({
      where: { id: existing.id },
      data: update,
    });
  }

  return prisma[model].create({ data: create });
};

async function seedPlatformPermissions() {
  const permissions = [];

  for (const [slug, name, module, description] of PLATFORM_PERMISSIONS) {
    const permission = await upsertNullableScopedRecord({
      model: 'permission',
      where: { schoolId: null, slug },
      create: { schoolId: null, slug, name, module, description },
      update: { name, module, description },
    });
    permissions.push(permission);
  }

  return permissions;
}

async function seedSystemAdminRole(permissions) {
  const role = await upsertNullableScopedRecord({
    model: 'role',
    where: { schoolId: null, slug: 'system-admin' },
    create: {
      schoolId: null,
      slug: 'system-admin',
      name: 'System Admin',
      description: 'Platform owner role for provisioning and managing school tenants.',
      isSystem: true,
    },
    update: {
      name: 'System Admin',
      description: 'Platform owner role for provisioning and managing school tenants.',
      isSystem: true,
    },
  });

  for (const permission of permissions) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: role.id,
          permissionId: permission.id,
        },
      },
      create: {
        roleId: role.id,
        permissionId: permission.id,
      },
      update: {},
    });
  }

  return role;
}

async function seedSystemAdminUser(role, account) {
  if (!SHARED_SEED_PASSWORD) {
    throw new Error('SEED_SHARED_PASSWORD or SEED_SYSTEM_ADMIN_PASSWORD is required');
  }
  const normalizedEmail = account.email.trim().toLowerCase();
  const passwordHash = bcrypt.hashSync(SHARED_SEED_PASSWORD, 10);
  const existing = await prisma.user.findFirst({
    where: {
      schoolId: null,
      normalizedEmail,
      kind: 'SYSTEM_ADMIN',
    },
  });

  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: {
          fullName: account.fullName,
          email: account.email,
          normalizedEmail,
          passwordHash,
          status: 'ACTIVE',
          mustChangePassword: false,
        },
      })
    : await prisma.user.create({
        data: {
          schoolId: null,
          kind: 'SYSTEM_ADMIN',
          fullName: account.fullName,
          email: account.email,
          normalizedEmail,
          passwordHash,
          status: 'ACTIVE',
          mustChangePassword: false,
          adminProfile: {
            create: {
              schoolId: null,
              employeeNo: account.employeeNo,
              kind: 'SYSTEM_ADMIN',
            },
          },
        },
      });

  const now = new Date();
  const existingAssignment = await prisma.userRole.findFirst({
    where: {
      userId: user.id,
      roleId: role.id,
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    },
    select: { id: true },
  });
  if (!existingAssignment) {
    await prisma.userRole.create({
      data: { userId: user.id, roleId: role.id },
    });
  }

  return user;
}

async function main() {
  const permissions = await seedPlatformPermissions();
  const role = await seedSystemAdminRole(permissions);
  const users = [];
  for (const account of SYSTEM_ADMINS) {
    users.push(await seedSystemAdminUser(role, account));
  }

  console.log('EduSphere seed complete.');
  console.log(`SystemAdmin emails: ${users.map((user) => user.email).join(', ')}`);
  console.log('All seed passwords are sourced from SEED_SHARED_PASSWORD.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
