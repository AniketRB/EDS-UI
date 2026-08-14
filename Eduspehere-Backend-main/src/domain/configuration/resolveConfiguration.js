export const resolveConfigurationRows = ({ definitions, schoolRows = [], platformRows = [] }) => {
  const schoolByKey = new Map(schoolRows.map((row) => [row.key, row]));
  const platformByKey = new Map(platformRows.map((row) => [row.key, row]));

  return definitions.map((definition) => {
    const school = schoolByKey.get(definition.key);
    const platform = platformByKey.get(definition.key);
    const selected = school ?? platform;
    return {
      id: selected?.id ?? null,
      schoolId: school?.schoolId ?? null,
      scope: school ? 'SCHOOL' : platform ? 'PLATFORM' : definition.scope,
      key: definition.key,
      value: selected?.value ?? definition.defaultValue,
      valueType: selected?.valueType ?? definition.valueType,
      description: selected?.description ?? definition.description,
      isSecret: selected?.isSecret ?? false,
      resolvedFrom: school ? 'SCHOOL' : platform ? 'PLATFORM' : 'DEFAULT',
    };
  });
};
