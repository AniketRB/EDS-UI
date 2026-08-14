const requirement = (key, label, ready) => Object.freeze({ key, label, ready });
const featureState = (...requirements) => ({
  ready: requirements.every((item) => item.ready),
  requirements,
  missing: requirements.filter((item) => !item.ready).map((item) => item.label),
});

export const buildSchoolConfigurationReadiness = ({
  classSections = [],
  minimumEchoGrade = 9,
  activeHouseCount = 0,
  activeDropCategoryCount = 0,
} = {}) => {
  const gradeUsage = new Map();
  let curricularClassCount = 0;

  for (const classSection of classSections) {
    const grade = classSection.gradeLevel;
    if (!grade || !Number.isInteger(grade.gradeNumber)) continue;
    const existing = gradeUsage.get(grade.gradeNumber) ?? {
      value: grade.gradeNumber,
      label: grade.name || `Grade ${grade.gradeNumber}`,
      classSectionCount: 0,
    };
    existing.classSectionCount += 1;
    gradeUsage.set(grade.gradeNumber, existing);
    if (Number(classSection.classSubjectCount) > 0) curricularClassCount += 1;
  }

  const gradeOptions = [...gradeUsage.values()]
    .sort((left, right) => left.value - right.value)
    .map((grade) => ({
      value: grade.value,
      label: `${grade.label} · ${grade.classSectionCount} class${
        grade.classSectionCount === 1 ? '' : 'es'
      }`,
      classSectionCount: grade.classSectionCount,
    }));

  const hasClassCombination = classSections.length > 0;
  const hasCurriculumCombination = curricularClassCount > 0;
  const eligibleEchoClassCount = classSections.filter(
    (classSection) => classSection.gradeLevel.gradeNumber >= minimumEchoGrade,
  ).length;

  const currentClassRequirement = requirement(
    'current-class-combination',
    'Create a current active academic year with an active grade, section, and class combination.',
    hasClassCombination,
  );
  const currentCurriculumRequirement = requirement(
    'current-class-curriculum',
    'Map at least one active subject into a current class curriculum.',
    hasCurriculumCombination,
  );
  const echoGradeRequirement = requirement(
    'echo-eligible-grade',
    `Create a current active class at Grade ${minimumEchoGrade} or above.`,
    eligibleEchoClassCount > 0,
  );
  const housesRequirement = requirement(
    'active-houses',
    'Keep at least two active houses in House master data.',
    activeHouseCount >= 2,
  );
  const dropCategoryRequirement = requirement(
    'active-drop-category',
    'Keep at least one active Drop routing category in master data.',
    activeDropCategoryCount > 0,
  );

  return {
    gradeOptions,
    summary: {
      currentClassCount: classSections.length,
      curricularClassCount,
      eligibleEchoClassCount,
      activeHouseCount,
      activeDropCategoryCount,
    },
    features: {
      'growth.enabled': featureState(currentClassRequirement),
      'spark.enabled': featureState(currentClassRequirement),
      'spark.perClass': featureState(currentClassRequirement),
      'echo.enabled': featureState(echoGradeRequirement),
      'quiz.enabled': featureState(currentCurriculumRequirement),
      'classWall.enabled': featureState(currentClassRequirement),
      'schoolWall.enabled': featureState(),
      'houseCup.enabled': featureState(housesRequirement),
      'drop.enabled': featureState(dropCategoryRequirement),
      'skillsMatrix.enabled': featureState(),
    },
  };
};

export const loadSchoolConfigurationReadiness = async (client, schoolId, minimumEchoGrade) => {
  const [classSections, activeHouseCount, activeDropCategoryCount] = await Promise.all([
    client.classSection.findMany({
      where: {
        schoolId,
        isActive: true,
        academicYear: { isCurrent: true },
        gradeLevel: { isActive: true },
        section: { isActive: true },
      },
      orderBy: [{ gradeLevel: { gradeNumber: 'asc' } }, { displayName: 'asc' }],
      select: {
        id: true,
        displayName: true,
        gradeLevel: { select: { id: true, name: true, gradeNumber: true } },
        _count: {
          select: {
            classSubjects: { where: { subject: { isActive: true } } },
          },
        },
      },
    }),
    client.house.count({ where: { schoolId, isActive: true } }),
    client.dropCategory.count({
      where: { isActive: true, OR: [{ schoolId }, { schoolId: null }] },
    }),
  ]);
  return buildSchoolConfigurationReadiness({
    classSections: classSections.map(({ _count, ...classSection }) => ({
      ...classSection,
      classSubjectCount: _count.classSubjects,
    })),
    minimumEchoGrade,
    activeHouseCount,
    activeDropCategoryCount,
  });
};
