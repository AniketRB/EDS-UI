const optionalFields = (values, keys) =>
  Object.fromEntries(
    keys.flatMap((key) => {
      const value = values[key];
      if (value === undefined || value === null || value === "") return [];
      return [[key, typeof value === "string" ? value.trim() : value]];
    })
  );

export const buildTenantTeacherAssignmentPayload = (values, classSectionId) => ({
  assignment: {
    teacherUserId: values.teacherUserId,
    classSectionId,
    role: values.role,
    isPrimary: values.role === "CLASS_TEACHER",
    ...optionalFields(values, ["startsOn", "endsOn"]),
  },
});

export const buildTenantSubjectTeacherMappingPayload = (values) => ({
  mapping: {
    teacherUserId: values.teacherUserId,
    classSubjectId: values.classSubjectId,
    isPrimary: values.isPrimary,
    ...optionalFields(values, ["startsOn", "endsOn"]),
  },
});

export const buildTenantEnrollmentPayload = (values, classSectionId) => ({
  enrollment: {
    studentUserId: values.studentUserId,
    classSectionId,
    ...optionalFields(
      {
        ...values,
        rollNo: values.rollNo?.toUpperCase(),
      },
      ["rollNo", "joinedOn"]
    ),
  },
});

export const buildTenantEnrollmentMovementPayload = (values, classSectionId) => ({
  movement: {
    studentUserId: values.studentUserId,
    toClassSectionId: classSectionId,
    joinedOn: values.joinedOn,
    ...optionalFields(
      { rollNo: values.rollNo?.toUpperCase() },
      ["rollNo"]
    ),
  },
});

export const formatRelationshipDate = (value) => {
  if (!value) return "Open-ended";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Open-ended";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
};

export const formatTeacherRole = (value) =>
  String(value ?? "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^./, (character) => character.toUpperCase());

export const getAcademicRelationshipErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The academic relationship could not be saved.";
