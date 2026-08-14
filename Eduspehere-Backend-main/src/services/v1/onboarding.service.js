import { prisma } from '@/config/app.config.js';
import {
  FEATURE_DEFINITIONS,
  assertGrowthWeightsSumToOne,
  getDefaultConfigRows,
} from '@/config/edusphere/config.registry.js';
import {
  buildSchoolSetupProgress,
  createSchoolIdentifiers,
  hashProvisioningRequest,
  normalizeSchoolName,
} from '@/domain/tenant/schoolProvisioning.js';
import { assertSchoolStatusTransition } from '@/domain/tenant/schoolLifecycle.js';
import { authorizeSchoolAccess, schoolAuditSource } from '@/domain/tenant/schoolAccess.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { SchoolUserInvitationService } from '@/services/v1/schoolUserInvitation.service.js';

const DEFAULT_ROLES = Object.freeze([
  { slug: 'principal', name: 'Principal' },
  { slug: 'school-admin', name: 'School Admin' },
  { slug: 'teacher', name: 'Teacher' },
  { slug: 'student', name: 'Student' },
]);

const DEFAULT_PERMISSIONS = Object.freeze([
  ['school:profile:read', 'View School Profile', 'tenant'],
  ['school:profile:manage', 'Manage School Profile', 'tenant'],
  ['school:users:manage', 'Manage School Users', 'identity'],
  ['academics:read', 'View Academic Setup', 'academics'],
  ['academics:manage', 'Manage Academic Setup', 'academics'],
  ['roles:read', 'View Roles and Permissions', 'rbac'],
  ['roles:manage', 'Manage Roles and Permissions', 'rbac'],
  ['config:read', 'View School Configuration', 'config'],
  ['config:manage', 'Manage School Configuration', 'config'],
  ['media:manage-own', 'Manage Own Media Vault', 'media'],
  ['growth:view-own', 'View Own Growth', 'growth'],
  ['growth:view-assigned', 'View Assigned Student Growth', 'growth'],
  ['growth:manage', 'Manage Growth Cycles', 'growth'],
  ['incident:create', 'Log Formal Incidents', 'growth'],
  ['observation:create', 'Create Assigned Student Observations', 'growth'],
  ['quiz:participate', 'Participate in Quizzes', 'academics'],
  ['quiz:manage', 'Manage Assigned Class Quizzes', 'academics'],
  ['resources:participate', 'Acknowledge and Respond to Learning Activities', 'academics'],
  ['resources:manage', 'Manage Assigned Class Learning Activities', 'academics'],
  ['spark:participate', 'Participate in Spark', 'spark'],
  ['spark:moderate', 'Moderate Assigned Spark Responses', 'spark'],
  ['echo:participate', 'Submit and View Echo', 'echo'],
  ['echo:moderate', 'Moderate Assigned Echoes', 'echo'],
  ['achievement:submit', 'Submit Achievements', 'recognition'],
  ['achievement:verify', 'Verify Achievements', 'recognition'],
  ['honour-board:read', 'View Honour Board', 'recognition'],
  ['honour-board:manage', 'Manage Honour Board', 'recognition'],
  ['drop:manage', 'Manage The Drop', 'drop'],
  ['wall:read', 'View School and Class Walls', 'walls'],
  ['wall:submit', 'Submit Wall Content', 'walls'],
  ['wall:manage', 'Review and Publish Wall Content', 'walls'],
  ['announcements:manage', 'Manage Announcements', 'communications'],
  ['notifications:read', 'View Own Notifications', 'communications'],
  ['notifications:compose', 'Compose Teacher Notices', 'communications'],
  ['notifications:sent:read-own', 'View Own Sent Notices', 'communications'],
  ['notifications:sent:read-school', 'View School Sent Notices', 'communications'],
  ['planner:manage', 'Manage Own Planner', 'communications'],
  ['work-updates:manage-own', 'Manage Own Work Updates', 'teacher'],
  ['work-updates:read-shared', 'Read Shared Work Updates', 'teacher'],
  ['audit:view-own', 'View Own Audit Activity', 'audit'],
  ['audit:view-school', 'View School Audit Activity', 'audit'],
  ['viewing-as:manage', 'Start Read-only Viewing As Sessions', 'audit'],
]);

const ROLE_PERMISSION_SLUGS = Object.freeze({
  principal: DEFAULT_PERMISSIONS.map(([slug]) => slug).filter(
    (slug) => !['notifications:compose', 'notifications:sent:read-own'].includes(slug),
  ),
  'school-admin': DEFAULT_PERMISSIONS.map(([slug]) => slug).filter(
    (slug) =>
      ![
        'audit:view-school',
        'viewing-as:manage',
        'notifications:compose',
        'notifications:sent:read-own',
      ].includes(slug),
  ),
  teacher: [
    'school:profile:read',
    'academics:read',
    'growth:view-assigned',
    'observation:create',
    'quiz:manage',
    'resources:manage',
    'media:manage-own',
    'spark:moderate',
    'echo:moderate',
    'achievement:submit',
    'achievement:verify',
    'wall:read',
    'wall:submit',
    'notifications:read',
    'notifications:compose',
    'notifications:sent:read-own',
    'planner:manage',
    'work-updates:manage-own',
    'audit:view-own',
  ],
  student: [
    'school:profile:read',
    'academics:read',
    'growth:view-own',
    'quiz:participate',
    'resources:participate',
    'media:manage-own',
    'spark:participate',
    'echo:participate',
    'achievement:submit',
    'wall:read',
    'notifications:read',
  ],
});

const DEFAULT_GROWTH_STATES = Object.freeze([
  ['needs-support', 'Needs Support', 1.0, 2.5, '#EF4444', 1],
  ['building', 'Building', 2.6, 3.0, '#F59E0B', 2],
  ['steady', 'Steady', 3.1, 4.0, '#3B82F6', 3],
  ['advancing', 'Advancing', 4.1, 4.6, '#10B981', 4],
  ['thriving', 'Thriving', 4.7, 5.0, '#059669', 5],
]);

const DEFAULT_SKILLS = Object.freeze([
  ['Communication', 'Life Skills', 'Expresses ideas clearly and listens actively.', 10],
  ['Collaboration', 'Life Skills', 'Works constructively with peers.', 20],
  ['Critical Thinking', 'Thinking Skills', 'Evaluates information and solves problems.', 30],
  ['Creativity', 'Thinking Skills', 'Develops original ideas and approaches.', 40],
  ['Digital Literacy', 'Applied Skills', 'Uses digital tools safely and effectively.', 50],
]);

const DEFAULT_GROWTH_DIMENSIONS = Object.freeze([
  ['ACAD', 'Academic', 0.35, 'Quiz attempt rate and average scores', 1],
  ['ENGG', 'Engagement', 0.3, 'Quiz, resource, and Spark participation', 2],
  ['COND', 'Conduct & Observation', 0.2, 'Teacher observations and confirmed admin incidents', 3],
  ['PART', 'Participation & Growth', 0.15, 'Verified achievements and participation', 4],
]);

const DEFAULT_HOUSES = Object.freeze([
  ['Phoenix', '#EF4444'],
  ['Titan', '#3B82F6'],
  ['Griffin', '#8B5CF6'],
  ['Pegasus', '#10B981'],
]);

const DEFAULT_ACHIEVEMENT_CATEGORIES = Object.freeze([
  ['Academic', 'academic', 1, 20, 20, 10],
  ['Sports', 'sports', 1, 20, 20, 20],
  ['Arts & Culture', 'arts-culture', 1, 20, 20, 30],
  ['Leadership & Service', 'leadership-service', 1, 20, 20, 40],
  ['Innovation', 'innovation', 1, 20, 20, 50],
]);

const DEFAULT_DROP_CATEGORIES = Object.freeze([
  ['bullying-safety', 'Bullying & Safety', ['PRINCIPAL', 'VICE_PRINCIPAL'], true],
  ['teaching-quality', 'Teaching Quality', ['VICE_PRINCIPAL', 'SCHOOL_ADMIN'], true],
  ['facilities', 'Facilities', ['SCHOOL_ADMIN'], false],
  ['ideas', 'Ideas', ['SCHOOL_ADMIN'], false],
  ['mental-health', 'Mental Health', ['PRINCIPAL', 'COUNSELLOR'], true],
]);

const DEFAULT_OBSERVATION_TAGS = Object.freeze([
  ['PRAISE', 'Helpful', 'helpful', 1],
  ['PRAISE', 'Consistent', 'consistent', 2],
  ['PRAISE', 'Respectful', 'respectful', 3],
  ['PRAISE', 'Improved effort', 'improved-effort', 4],
  ['PRAISE', 'Leadership', 'leadership', 5],
  ['PRAISE', 'Creative thinking', 'creative-thinking', 6],
  ['PRAISE', 'Teamwork', 'teamwork', 7],
  ['PRAISE', 'Takes initiative', 'takes-initiative', 8],
  ['PRAISE', 'Shows curiosity', 'shows-curiosity', 9],
  ['PRAISE', 'Positive presence', 'positive-presence', 10],
  ['PRAISE', 'Academic improvement', 'academic-improvement', 11],
  ['PRAISE', 'Responsibility', 'responsibility', 12],
  ['PRAISE', 'Supports peers', 'supports-peers', 13],
  ['PRAISE', 'Persistent', 'persistent', 14],
  ['CONCERN', 'Disruptive', 'disruptive', 101],
  ['CONCERN', 'Homework concern', 'homework-concern', 102],
  ['CONCERN', 'Participation withdrawal', 'participation-withdrawal', 103],
  ['CONCERN', 'Unexplained absence', 'unexplained-absence', 104],
  ['CONCERN', 'Appears distressed', 'appears-distressed', 105],
  ['CONCERN', 'Peer relationship concern', 'peer-relationship-concern', 106],
  ['CONCERN', 'Academic decline', 'academic-decline', 107],
]);

const schoolCountSelect = {
  users: true,
  roles: true,
  permissions: true,
  configs: true,
  featureFlags: true,
  academicYears: true,
  gradeLevels: true,
  sections: true,
  classSections: true,
  subjects: true,
  growthCycles: true,
};

const schoolDetailInclude = {
  _count: { select: schoolCountSelect },
  users: { select: { kind: true } },
};

const toSchoolDetail = (record) => {
  const { _count, users, ...school } = record;
  return {
    school,
    setupProgress: buildSchoolSetupProgress({
      school,
      counts: _count,
      userKinds: users.map((user) => user.kind),
    }),
  };
};

const getSchoolDetail = async (schoolId) => {
  const record = await prisma.school.findUnique({
    where: { id: schoolId },
    include: schoolDetailInclude,
  });
  if (!record) throw new CustomError('School not found', 404);
  return toSchoolDetail(record);
};

const normalizeProfileUpdate = (data) =>
  Object.fromEntries(
    Object.entries(data).flatMap(([key, value]) => {
      if (key === 'timezone' && value === '') return [];
      return [[key, value === '' ? null : value]];
    }),
  );

const assertSystemAdmin = (actor) => {
  if (actor?.kind !== 'SYSTEM_ADMIN' && actor?.userType !== 'SYSTEM_ADMIN') {
    throw new CustomError('SystemAdmin access is required', 403);
  }
  return actor.id ?? actor.userId;
};

export const createTenantDefaults = async (tx, schoolId) => {
  const roles = [];
  for (const role of DEFAULT_ROLES) {
    roles.push(
      await tx.role.create({
        data: { schoolId, ...role, isSystem: true },
      }),
    );
  }

  const permissions = [];
  for (const [slug, name, module] of DEFAULT_PERMISSIONS) {
    permissions.push(
      await tx.permission.create({
        data: { schoolId, slug, name, module },
      }),
    );
  }

  const permissionsBySlug = new Map(permissions.map((permission) => [permission.slug, permission]));
  const rolePermissions = roles.flatMap((role) =>
    ROLE_PERMISSION_SLUGS[role.slug].map((slug) => ({
      roleId: role.id,
      permissionId: permissionsBySlug.get(slug).id,
    })),
  );
  await tx.rolePermission.createMany({ data: rolePermissions });

  const configRows = getDefaultConfigRows();
  assertGrowthWeightsSumToOne(configRows);
  await tx.configValue.createMany({
    data: configRows.map((row) => ({ ...row, schoolId })),
  });

  await tx.featureFlag.createMany({
    data: FEATURE_DEFINITIONS.map((feature) => ({
      schoolId,
      key: feature.key,
      enabled: feature.enabled,
      description: feature.description,
    })),
  });

  await tx.skillDefinition.createMany({
    data: DEFAULT_SKILLS.map(([name, category, description, sortOrder]) => ({
      schoolId,
      name,
      category,
      description,
      sortOrder,
    })),
  });

  await tx.house.createMany({
    data: DEFAULT_HOUSES.map(([name, color]) => ({ schoolId, name, color })),
  });

  await tx.achievementCategory.createMany({
    data: DEFAULT_ACHIEVEMENT_CATEGORIES.map(
      ([name, slug, minPoints, maxPoints, growthWeight, sortOrder]) => ({
        schoolId,
        name,
        slug,
        minPoints,
        maxPoints,
        growthWeight,
        sortOrder,
      }),
    ),
  });

  await tx.dropCategory.createMany({
    data: DEFAULT_DROP_CATEGORIES.map(([slug, label, routesTo, bypassClassTeacher]) => ({
      schoolId,
      slug,
      label,
      routesTo,
      bypassClassTeacher,
    })),
  });

  await tx.observationTag.createMany({
    data: DEFAULT_OBSERVATION_TAGS.map(([type, label, slug, sortOrder]) => ({
      schoolId,
      type,
      label,
      slug,
      sortOrder,
      minPoints: 0,
      maxPoints: 0,
    })),
  });

  for (const [code, label, minScore, maxScore, color, sortOrder] of DEFAULT_GROWTH_STATES) {
    await tx.growthState.upsert({
      where: { code },
      create: { code, label, minScore, maxScore, color, sortOrder },
      update: { label, minScore, maxScore, color, sortOrder },
    });
  }

  for (const [code, name, defaultWeight, source, sortOrder] of DEFAULT_GROWTH_DIMENSIONS) {
    await tx.growthDimension.upsert({
      where: { code },
      create: { code, name, defaultWeight, source, sortOrder },
      update: { name, defaultWeight, source, sortOrder },
    });
  }
};

const isUniqueConstraintError = (error) => error?.code === 'P2002';

export class OnboardingService {
  static async createSchoolTenant({ school }, { actor, idempotencyKey }) {
    const actorUserId = assertSystemAdmin(actor);
    const name = normalizeSchoolName(school.name);
    if (!idempotencyKey || idempotencyKey.length > 160) {
      throw new CustomError('A valid Idempotency-Key header is required', 400);
    }

    const requestHash = hashProvisioningRequest({ name });
    const existingRequest = await prisma.schoolProvisioningRequest.findUnique({
      where: { actorUserId_idempotencyKey: { actorUserId, idempotencyKey } },
    });
    if (existingRequest) {
      if (existingRequest.requestHash !== requestHash) {
        throw new CustomError('Idempotency-Key was already used for a different request', 409);
      }
      const replay = await this.getSchoolTenant(existingRequest.schoolId, actor);
      return { ...replay, idempotentReplay: true };
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const identifiers = createSchoolIdentifiers(name);
      try {
        const createdSchoolId = await prisma.$transaction(async (tx) => {
          const createdSchool = await tx.school.create({
            data: {
              name,
              code: identifiers.code,
              slug: identifiers.slug,
              status: 'TRIAL',
              timezone: 'Asia/Kolkata',
            },
          });

          await createTenantDefaults(tx, createdSchool.id);

          await tx.schoolProvisioningRequest.create({
            data: {
              actorUserId,
              idempotencyKey,
              requestHash,
              schoolId: createdSchool.id,
            },
          });

          await tx.auditLog.create({
            data: {
              schoolId: createdSchool.id,
              actorUserId,
              action: 'CREATE',
              entityType: 'School',
              entityId: createdSchool.id,
              after: {
                id: createdSchool.id,
                name: createdSchool.name,
                code: createdSchool.code,
                slug: createdSchool.slug,
                status: createdSchool.status,
              },
              metadata: { source: 'system-admin-minimal-provisioning' },
            },
          });

          return createdSchool.id;
        });

        return this.getSchoolTenant(createdSchoolId, actor);
      } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;

        const replayRequest = await prisma.schoolProvisioningRequest.findUnique({
          where: { actorUserId_idempotencyKey: { actorUserId, idempotencyKey } },
        });
        if (replayRequest) {
          if (replayRequest.requestHash !== requestHash) {
            throw new CustomError('Idempotency-Key was already used for a different request', 409);
          }
          const replay = await this.getSchoolTenant(replayRequest.schoolId, actor);
          return { ...replay, idempotentReplay: true };
        }

        if (attempt === 2) {
          throw new CustomError(
            'Unable to allocate unique school identifiers; retry the request',
            409,
          );
        }
      }
    }

    throw new CustomError('Unable to create school tenant', 500);
  }

  static async listSchoolTenants({ page, limit, search, status }, actor) {
    assertSystemAdmin(actor);
    const where = {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
              { slug: { contains: search, mode: 'insensitive' } },
              { contactEmail: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const skip = (page - 1) * limit;
    const [records, total] = await prisma.$transaction([
      prisma.school.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: schoolDetailInclude,
      }),
      prisma.school.count({ where }),
    ]);

    return {
      items: records.map((record) => {
        const detail = toSchoolDetail(record);
        return { ...detail.school, setupPercent: detail.setupProgress.percent };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasNext: skip + records.length < total,
        hasPrevious: page > 1,
      },
    };
  }

  static async getSchoolTenant(schoolId, actor) {
    assertSystemAdmin(actor);
    return getSchoolDetail(schoolId);
  }

  static async updateSchoolProfile(schoolId, school, actor, accessMode) {
    const access = authorizeSchoolAccess({
      actor,
      requestedSchoolId: schoolId,
      mode: accessMode,
    });
    schoolId = access.schoolId;
    const { actorUserId } = access;
    const auditSource = schoolAuditSource(accessMode, {
      systemAdmin: 'system-admin-school-profile',
      tenant: 'school-tenant-profile',
    });
    const existing = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!existing) throw new CustomError('School not found', 404);
    if (existing.status === 'ARCHIVED') {
      throw new CustomError('Archived schools cannot be edited', 409);
    }

    const updateData = normalizeProfileUpdate(school);
    const updated = await prisma.$transaction(async (tx) => {
      const schoolRecord = await tx.school.update({
        where: { id: schoolId },
        data: updateData,
      });
      await tx.auditLog.create({
        data: {
          schoolId,
          actorUserId,
          action: 'UPDATE',
          entityType: 'School',
          entityId: schoolId,
          before: Object.fromEntries(Object.keys(updateData).map((key) => [key, existing[key]])),
          after: Object.fromEntries(Object.keys(updateData).map((key) => [key, schoolRecord[key]])),
          metadata: { source: auditSource },
        },
      });
      return schoolRecord;
    });

    return getSchoolDetail(updated.id);
  }

  static async updateSchoolStatus(schoolId, status, actor) {
    const actorUserId = assertSystemAdmin(actor);
    await prisma.$transaction(async (tx) => {
      const existing = await tx.school.findUnique({
        where: { id: schoolId },
        select: { id: true, status: true },
      });
      if (!existing) throw new CustomError('School not found', 404);
      assertSchoolStatusTransition(existing.status, status);

      const updated = await tx.school.updateMany({
        where: { id: schoolId, status: existing.status },
        data: { status },
      });
      if (updated.count !== 1) {
        throw new CustomError('School status changed concurrently; retry the request', 409);
      }

      let revokedSessionCount = 0;
      if (status === 'SUSPENDED') {
        const revoked = await tx.userSession.updateMany({
          where: {
            revokedAt: null,
            user: { schoolId },
          },
          data: { revokedAt: new Date() },
        });
        revokedSessionCount = revoked.count;
      }

      await tx.auditLog.create({
        data: {
          schoolId,
          actorUserId,
          action: 'UPDATE',
          entityType: 'SchoolStatus',
          entityId: schoolId,
          before: { status: existing.status },
          after: { status },
          metadata: {
            source: 'system-admin-school-status',
            revokedSessionCount,
          },
        },
      });
    });

    return this.getSchoolTenant(schoolId, actor);
  }

  static async listSchoolUsers(schoolId, { page, limit, search, kind, status }, actor) {
    assertSystemAdmin(actor);
    return SchoolUserInvitationService.listSchoolUsers(schoolId, {
      page,
      limit,
      search,
      kind,
      status,
    });
  }

  static async inviteSchoolUser(schoolId, { user }, { actor, idempotencyKey, credentialDelivery }) {
    const actorUserId = assertSystemAdmin(actor);
    return SchoolUserInvitationService.inviteSchoolUser({
      schoolId,
      user,
      actorUserId,
      idempotencyKey,
      credentialDelivery,
      allowedKinds: ['PRINCIPAL', 'SCHOOL_ADMIN'],
      auditSource: 'system-admin-school-user-invitation',
    });
  }
}
