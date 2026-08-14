export const getTenantTeachingClassLabel = (classSection) => {
  if (!classSection) return "Unknown class";
  const year = classSection.academicYear?.name;
  return [classSection.displayName, year].filter(Boolean).join(" · ");
};

export const getTenantTeachingClassSubjects = (classes, classSectionId) =>
  classes.find((item) => item.id === classSectionId)?.subjects ?? [];

export const getTenantTeachingStudentLabel = (student) => {
  const identifiers = [
    student.enrollment?.rollNo || student.rollNo,
    student.admissionNo,
  ].filter(Boolean);
  return `${student.user?.fullName || "Unknown student"}${
    identifiers.length ? ` · ${identifiers.join(" · ")}` : ""
  }`;
};

export const normalizeTenantTeachingPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const getTenantTeachingErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Teaching assignments could not be loaded.";
