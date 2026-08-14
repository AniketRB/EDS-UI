import { prisma } from '@/config/app.config.js';
import {
  CONFIG_DEFINITIONS,
  FEATURE_DEFINITIONS,
  assertGrowthWeightsSumToOne,
  validateConfigValue,
} from '@/config/edusphere/config.registry.js';
import { resolveConfigurationRows } from '@/domain/configuration/resolveConfiguration.js';
import { loadSchoolConfigurationReadiness } from '@/domain/configuration/schoolConfigurationReadiness.js';
import { authorizeSchoolAccess, schoolAuditSource } from '@/domain/tenant/schoolAccess.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const featureDefinitions = new Map(FEATURE_DEFINITIONS.map((feature) => [feature.key, feature]));

const resolveConfigurationAccess = (schoolId, actor, mode) => {
  const access = authorizeSchoolAccess({ actor, requestedSchoolId: schoolId, mode });
  return {
    ...access,
    auditSource: schoolAuditSource(mode, {
      systemAdmin: 'system-admin-school-configuration',
      tenant: 'school-tenant-configuration',
    }),
  };
};

const getSchool = async (tx, schoolId) => {
  const school = await tx.school.findUnique({
    where: { id: schoolId },
    select: { id: true, name: true, status: true },
  });
  if (!school) throw new CustomError('School not found', 404);
  if (school.status === 'ARCHIVED') {
    throw new CustomError('Archived schools cannot be configured', 409);
  }
  return school;
};

const toPublicConfig = (row, definition, readiness) => ({
  key: row.key,
  scope: row.scope,
  value: row.isSecret ? null : row.value,
  isConfigured: row.isSecret ? row.value !== null && row.value !== undefined : true,
  valueType: row.valueType,
  description: definition?.description ?? row.description,
  featureDependency: definition?.featureDependency ?? null,
  optionSource: definition?.optionSource ?? null,
  options: definition?.optionSource === 'CURRENT_CLASS_GRADES' ? readiness.gradeOptions : undefined,
  selectionValid:
    definition?.optionSource === 'CURRENT_CLASS_GRADES'
      ? readiness.gradeOptions.some((option) => option.value === Number(row.value))
      : undefined,
  setupRequired:
    definition?.optionSource === 'CURRENT_CLASS_GRADES' && readiness.gradeOptions.length === 0,
  editable: definition?.editable ?? false,
  audited: definition?.audited ?? false,
  resolvedFrom: row.resolvedFrom ?? 'SCHOOL',
});

const readSchoolConfiguration = async (schoolId) => {
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: {
      id: true,
      name: true,
      status: true,
      featureFlags: { orderBy: { key: 'asc' } },
    },
  });
  if (!school) throw new CustomError('School not found', 404);

  const [schoolConfigs, platformConfigs] = await Promise.all([
    prisma.configValue.findMany({ where: { schoolId, scope: 'SCHOOL' } }),
    prisma.configValue.findMany({ where: { schoolId: null, scope: 'PLATFORM' } }),
  ]);
  const definitions = new Map(CONFIG_DEFINITIONS.map((definition) => [definition.key, definition]));
  const resolvedConfigs = resolveConfigurationRows({
    definitions: CONFIG_DEFINITIONS,
    schoolRows: schoolConfigs,
    platformRows: platformConfigs,
  });
  const minimumEchoGrade = resolvedConfigs.find(
    (row) => row.key === 'echo.participation.minimumGrade',
  )?.value;
  const readiness = await loadSchoolConfigurationReadiness(
    prisma,
    schoolId,
    Number(minimumEchoGrade),
  );
  return {
    school: { id: school.id, name: school.name, status: school.status },
    readiness: readiness.summary,
    values: resolvedConfigs.map((row) => toPublicConfig(row, definitions.get(row.key), readiness)),
    features: school.featureFlags
      .filter((row) => featureDefinitions.has(row.key))
      .map((row) => {
        const definition = featureDefinitions.get(row.key);
        const dataReadiness = readiness.features[row.key] ?? {
          ready: true,
          requirements: [],
          missing: [],
        };
        return {
          key: row.key,
          enabled: row.enabled,
          config: row.config,
          description: definition?.description ?? row.description,
          launchReady: definition?.launchReady ?? false,
          dataReady: dataReadiness.ready,
          canEnable: Boolean(definition?.launchReady),
          readiness: dataReadiness,
        };
      }),
  };
};

export class ConfigurationService {
  static async getSchoolConfiguration(schoolId, actor, accessMode) {
    const access = resolveConfigurationAccess(schoolId, actor, accessMode);
    return readSchoolConfiguration(access.schoolId);
  }

  static async updateSchoolConfiguration(schoolId, changes, actor, accessMode) {
    const access = resolveConfigurationAccess(schoolId, actor, accessMode);
    schoolId = access.schoolId;
    const { actorUserId, auditSource } = access;
    const featureChanges = [...changes.features];
    if (
      featureChanges.some((item) => item.key === 'spark.enabled' && item.enabled === false) &&
      !featureChanges.some((item) => item.key === 'spark.perClass')
    ) {
      featureChanges.push({ key: 'spark.perClass', enabled: false });
    }

    for (const item of changes.values) {
      const definition = validateConfigValue(item.key, item.value);
      if (!definition.editable)
        throw new CustomError(`Configuration key is read-only: ${item.key}`, 409);
    }
    for (const item of featureChanges) {
      const definition = featureDefinitions.get(item.key);
      if (!definition) throw new CustomError(`Unsupported feature key: ${item.key}`, 400);
      if (item.enabled && !definition.launchReady) {
        throw new CustomError(`Feature is not launch-ready: ${item.key}`, 409);
      }
    }

    await prisma.$transaction(async (tx) => {
      await getSchool(tx, schoolId);
      const currentConfigs = await tx.configValue.findMany({
        where: { schoolId, scope: 'SCHOOL' },
      });
      const platformConfigs = await tx.configValue.findMany({
        where: { schoolId: null, scope: 'PLATFORM' },
      });
      const desiredConfigs = new Map(
        resolveConfigurationRows({
          definitions: CONFIG_DEFINITIONS,
          schoolRows: currentConfigs,
          platformRows: platformConfigs,
        }).map((row) => [row.key, row.value]),
      );
      changes.values.forEach((item) => desiredConfigs.set(item.key, item.value));
      assertGrowthWeightsSumToOne([...desiredConfigs].map(([key, value]) => ({ key, value })));
      const readiness = await loadSchoolConfigurationReadiness(
        tx,
        schoolId,
        Number(desiredConfigs.get('echo.participation.minimumGrade')),
      );
      if (
        changes.values.some((item) => item.key === 'echo.participation.minimumGrade') &&
        !readiness.gradeOptions.some(
          (option) =>
            option.value === Number(desiredConfigs.get('echo.participation.minimumGrade')),
        )
      ) {
        throw new CustomError(
          'Echo minimum grade must be selected from grades used by a current active class',
          409,
        );
      }

      const currentFeatures = await tx.featureFlag.findMany({ where: { schoolId } });
      const desiredFeatures = new Map(
        currentFeatures.map((row) => [row.key, { enabled: row.enabled, config: row.config }]),
      );
      featureChanges.forEach((item) =>
        desiredFeatures.set(item.key, { enabled: item.enabled, config: item.config ?? null }),
      );
      if (
        desiredFeatures.get('spark.perClass')?.enabled &&
        !desiredFeatures.get('spark.enabled')?.enabled
      ) {
        throw new CustomError('spark.perClass requires spark.enabled', 409);
      }
      for (const item of changes.values) {
        const definition = validateConfigValue(item.key, item.value);
        const existing = currentConfigs.find((row) => row.key === item.key);
        const updated = await tx.configValue.upsert({
          where: {
            schoolId_scope_key: { schoolId, scope: 'SCHOOL', key: item.key },
          },
          create: {
            schoolId,
            scope: 'SCHOOL',
            key: item.key,
            value: item.value,
            valueType: definition.valueType,
            description: definition.description,
          },
          update: { value: item.value },
        });
        await tx.auditLog.create({
          data: {
            schoolId,
            actorUserId,
            action: 'UPDATE',
            entityType: 'ConfigValue',
            entityId: updated.id,
            before: {
              key: item.key,
              value: existing?.isSecret ? '[REDACTED]' : (existing?.value ?? null),
            },
            after: { key: item.key, value: item.value },
            metadata: { source: auditSource },
          },
        });
      }

      for (const item of featureChanges) {
        const existing = currentFeatures.find((row) => row.key === item.key);
        const updated = await tx.featureFlag.upsert({
          where: { schoolId_key: { schoolId, key: item.key } },
          create: {
            schoolId,
            key: item.key,
            enabled: item.enabled,
            config: item.config ?? null,
            description: featureDefinitions.get(item.key).description,
          },
          update: { enabled: item.enabled, config: item.config ?? null },
        });
        await tx.auditLog.create({
          data: {
            schoolId,
            actorUserId,
            action: 'UPDATE',
            entityType: 'FeatureFlag',
            entityId: updated.id,
            before: {
              key: item.key,
              enabled: existing?.enabled ?? false,
              config: existing?.config ?? null,
            },
            after: { key: item.key, enabled: item.enabled, config: item.config ?? null },
            metadata: { source: auditSource },
          },
        });
      }
    });

    return readSchoolConfiguration(schoolId);
  }
}
