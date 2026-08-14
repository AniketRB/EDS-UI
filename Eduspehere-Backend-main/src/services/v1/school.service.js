import { prisma } from '@/config/app.config.js';
import { CONFIG_DEFINITIONS, FEATURE_DEFINITIONS } from '@/config/edusphere/config.registry.js';
import {
  buildEffectivePermissions,
  isRoleAssignmentActive,
} from '@/domain/identity/effectivePermissions.js';
import { resolveConfigurationRows } from '@/domain/configuration/resolveConfiguration.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { SchoolUserBulkInvitationService } from '@/services/v1/schoolUserBulkInvitation.service.js';
import { SchoolUserInvitationService } from '@/services/v1/schoolUserInvitation.service.js';
import { StudentRosterService } from '@/services/v1/studentRoster.service.js';

const CONFIG_DEFINITIONS_BY_KEY = new Map(
  CONFIG_DEFINITIONS.map((definition) => [definition.key, definition]),
);
const FEATURE_DEFINITIONS_BY_KEY = new Map(
  FEATURE_DEFINITIONS.map((definition) => [definition.key, definition]),
);

export const TENANT_INVITATION_KINDS = Object.freeze({
  PRINCIPAL: Object.freeze(['SCHOOL_ADMIN', 'TEACHER', 'STUDENT']),
  SCHOOL_ADMIN: Object.freeze(['TEACHER', 'STUDENT']),
});

export const getTenantInvitationKinds = (actorKind) => TENANT_INVITATION_KINDS[actorKind] ?? [];

const assertTenantActor = (actor) => {
  const actorUserId = actor?.id ?? actor?.userId;
  if (!actorUserId || !actor.schoolId || actor.kind === 'SYSTEM_ADMIN') {
    throw new CustomError('A school tenant context is required', 403);
  }
  return {
    actorUserId,
    schoolId: actor.schoolId,
    kind: actor.kind,
  };
};

export const assertTenantInvitationAllowed = (actorKind, invitedKind) => {
  const allowedKinds = getTenantInvitationKinds(actorKind);
  if (!allowedKinds.includes(invitedKind)) {
    throw new CustomError('You may not invite this user kind', 403);
  }
  return allowedKinds;
};

const toPublicConfiguration = (row) => {
  const definition = CONFIG_DEFINITIONS_BY_KEY.get(row.key);
  return {
    key: row.key,
    scope: row.scope,
    value: row.isSecret ? null : row.value,
    isConfigured: row.isSecret ? row.value !== null && row.value !== undefined : true,
    valueType: row.valueType,
    description: definition?.description ?? row.description,
    featureDependency: definition?.featureDependency ?? null,
    editable: definition?.editable ?? false,
    audited: definition?.audited ?? false,
    resolvedFrom: row.resolvedFrom ?? 'SCHOOL',
  };
};

const toPublicFeature = (row) => {
  const definition = FEATURE_DEFINITIONS_BY_KEY.get(row.key);
  return {
    key: row.key,
    enabled: row.enabled,
    config: row.config,
    description: definition?.description ?? row.description,
    launchReady: definition?.launchReady ?? false,
  };
};

const tenantContextSelect = {
  id: true,
  schoolId: true,
  fullName: true,
  email: true,
  username: true,
  emailVerifiedAt: true,
  phone: true,
  avatarUrl: true,
  kind: true,
  status: true,
  mustChangePassword: true,
  lastLoginAt: true,
  school: {
    select: {
      id: true,
      name: true,
      code: true,
      slug: true,
      board: true,
      type: true,
      category: true,
      website: true,
      contactEmail: true,
      contactPhone: true,
      region: true,
      logoUrl: true,
      faviconUrl: true,
      primaryColor: true,
      secondaryColor: true,
      defaultLanguage: true,
      publicWallEnabled: true,
      status: true,
      timezone: true,
      roles: {
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          isSystem: true,
        },
        orderBy: { slug: 'asc' },
      },
      configs: {
        orderBy: { key: 'asc' },
      },
      featureFlags: {
        orderBy: { key: 'asc' },
      },
    },
  },
  roles: {
    select: {
      startsAt: true,
      endsAt: true,
      role: {
        select: {
          id: true,
          schoolId: true,
          slug: true,
          name: true,
          description: true,
          isSystem: true,
          permissions: {
            select: {
              permission: {
                select: {
                  id: true,
                  schoolId: true,
                  slug: true,
                  name: true,
                  module: true,
                },
              },
            },
          },
        },
      },
    },
  },
  permissionOverrides: {
    select: {
      allowed: true,
      permission: {
        select: {
          id: true,
          schoolId: true,
          slug: true,
          name: true,
          module: true,
        },
      },
    },
  },
};

export class SchoolService {
  static async getContext(actor) {
    const { actorUserId, schoolId } = assertTenantActor(actor);
    const record = await prisma.user.findFirst({
      where: { id: actorUserId, schoolId },
      select: tenantContextSelect,
    });
    if (!record?.school) throw new CustomError('School tenant context is unavailable', 403);

    const { school, roles: roleAssignments, permissionOverrides, ...user } = record;
    const platformConfigs = await prisma.configValue.findMany({
      where: { schoolId: null, scope: 'PLATFORM' },
    });
    const activeRoles = roleAssignments
      .filter(
        (assignment) =>
          isRoleAssignmentActive(assignment) && assignment.role.schoolId === record.schoolId,
      )
      .map(({ role }) => ({
        id: role.id,
        slug: role.slug,
        name: role.name,
        description: role.description,
        isSystem: role.isSystem,
      }));
    const permissions = buildEffectivePermissions({
      schoolId: record.schoolId,
      roles: roleAssignments,
      permissionOverrides,
    });
    const { roles: availableRoles, configs, featureFlags, ...publicSchool } = school;

    return {
      user,
      school: publicSchool,
      roles: activeRoles,
      permissions,
      availableRoles,
      features: featureFlags
        .filter((row) => FEATURE_DEFINITIONS_BY_KEY.has(row.key))
        .map(toPublicFeature),
      configuration: resolveConfigurationRows({
        definitions: CONFIG_DEFINITIONS,
        schoolRows: configs,
        platformRows: platformConfigs,
      }).map(toPublicConfiguration),
    };
  }

  static async listUsers(query, actor) {
    const { schoolId } = assertTenantActor(actor);
    return SchoolUserInvitationService.listSchoolUsers(schoolId, query);
  }

  static async inviteUser({ user }, { actor, idempotencyKey, credentialDelivery }) {
    const { actorUserId, schoolId, kind } = assertTenantActor(actor);
    if (user.kind === 'STUDENT') {
      throw new CustomError('Add students to the roster before issuing credentials', 409);
    }
    const allowedKinds = assertTenantInvitationAllowed(kind, user.kind);
    return SchoolUserInvitationService.inviteSchoolUser({
      schoolId,
      user,
      actorUserId,
      idempotencyKey,
      credentialDelivery,
      allowedKinds,
      auditSource: 'school-tenant-user-invitation',
    });
  }

  static async bulkInviteUsers(
    { import: bulkImport },
    { actor, idempotencyKey, credentialDelivery },
  ) {
    const { actorUserId, schoolId, kind: actorKind } = assertTenantActor(actor);
    if (bulkImport.kind === 'STUDENT') {
      throw new CustomError('Use the structured student roster import', 409);
    }
    const allowedKinds = assertTenantInvitationAllowed(actorKind, bulkImport.kind);
    return SchoolUserBulkInvitationService.inviteSchoolUsers({
      schoolId,
      actorUserId,
      kind: bulkImport.kind,
      users: bulkImport.users,
      allowedKinds,
      idempotencyKey,
      credentialDelivery,
    });
  }

  static async importStudents({ students }, actor) {
    const { actorUserId, schoolId, kind } = assertTenantActor(actor);
    assertTenantInvitationAllowed(kind, 'STUDENT');
    return StudentRosterService.importStudents({ schoolId, actorUserId, students });
  }

  static async issueStudentCredentials({ studentUserIds }, actor) {
    const { actorUserId, schoolId, kind } = assertTenantActor(actor);
    assertTenantInvitationAllowed(kind, 'STUDENT');
    return StudentRosterService.issueCredentials({ schoolId, actorUserId, studentUserIds });
  }

  static async rotateStudentCredential(studentUserId, { reason }, actor) {
    const { actorUserId, schoolId, kind } = assertTenantActor(actor);
    assertTenantInvitationAllowed(kind, 'STUDENT');
    return StudentRosterService.rotateCredential({
      schoolId,
      actorUserId,
      studentUserId,
      reason,
    });
  }
}
