export const academicSetupResources = Object.freeze({
  academicYears: "academic-years",
  gradeLevels: "grade-levels",
  sections: "sections",
  subjects: "subjects",
  classSections: "class-sections",
  classSubjects: "class-subjects",
});

export const formatAcademicDate = (value) => {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
};

export const getAcademicSetupPrerequisites = (setup = {}) => {
  const unlockedYears = (setup.academicYears ?? []).filter((year) => !year.isLocked);
  const gradeLevels = setup.gradeLevels ?? [];
  const sections = setup.sections ?? [];
  const classSections = setup.classSections ?? [];
  const editableClassSections = classSections.filter(
    (classSection) => classSection.academicYear?.isLocked !== true
  );
  const subjects = setup.subjects ?? [];

  const classSectionMissing = [
    unlockedYears.length ? null : "an unlocked academic year",
    gradeLevels.length ? null : "a grade level",
    sections.length ? null : "a section",
  ].filter(Boolean);
  const classSubjectMissing = [
    editableClassSections.length
      ? null
      : "a class section in an unlocked academic year",
    subjects.length ? null : "a subject",
  ].filter(Boolean);

  return {
    unlockedYears,
    editableClassSections,
    classSections: {
      ready: classSectionMissing.length === 0,
      missing: classSectionMissing,
    },
    classSubjects: {
      ready: classSubjectMissing.length === 0,
      missing: classSubjectMissing,
    },
  };
};

export const getAcademicStructureCounts = (setup = {}) => ({
  academicYears: setup.academicYears?.length ?? 0,
  gradeLevels: setup.gradeLevels?.length ?? 0,
  sections: setup.sections?.length ?? 0,
  subjects: setup.subjects?.length ?? 0,
  classSections: setup.classSections?.length ?? 0,
  classSubjects: (setup.classSections ?? []).reduce(
    (total, classSection) => total + (classSection.classSubjects?.length ?? 0),
    0
  ),
});

export const joinRequirementNames = (items) => {
  if (items.length <= 1) return items[0] ?? "the required records";
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
};
