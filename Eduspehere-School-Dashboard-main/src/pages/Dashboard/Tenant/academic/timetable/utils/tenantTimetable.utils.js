import {
  tenantTimetableFiltersSchema,
  tenantTimetablePeriodFormSchema,
} from "../schemas/tenantTimetable.schemas.js";

export const tenantTimetableWeekdayLabels = Object.freeze({
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
});

export const tenantTimetablePeriodDefaults = Object.freeze({
  classSectionId: "",
  classSubjectId: "",
  teacherUserId: "",
  weekday: "MONDAY",
  startTime: "09:00",
  endTime: "09:45",
});

const localDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const isCurrentTimetableMapping = (mapping, now = new Date()) => {
  const today = localDateKey(now);
  return (
    mapping?.teacher?.status === "ACTIVE" &&
    (!mapping.startsOn || mapping.startsOn.slice(0, 10) <= today) &&
    (!mapping.endsOn || mapping.endsOn.slice(0, 10) > today)
  );
};

export const getCurrentTimetableClasses = (setup) =>
  (Array.isArray(setup?.classSections) ? setup.classSections : []).filter(
    (classSection) =>
      classSection?.isActive !== false &&
      classSection?.academicYear?.isCurrent === true,
  );

export const getTimetableSubjectOptions = (relationships, now = new Date()) =>
  (Array.isArray(relationships?.classSubjects)
    ? relationships.classSubjects
    : []
  )
    .map((classSubject) => ({
      ...classSubject,
      teacherMappings: (classSubject.teacherMappings ?? []).filter((mapping) =>
        isCurrentTimetableMapping(mapping, now),
      ),
    }))
    .filter((classSubject) => classSubject.teacherMappings.length > 0);

export const getTimetableTeacherOptions = (subjectOptions, classSubjectId) => {
  const mappings =
    subjectOptions.find(({ id }) => id === classSubjectId)?.teacherMappings ??
    [];
  return [
    ...new Map(
      mappings.map(({ teacher }) => [teacher.userId, teacher]),
    ).values(),
  ].sort((left, right) => left.fullName.localeCompare(right.fullName));
};

export const buildTenantTimetablePeriodPayload = (values) => ({
  period: tenantTimetablePeriodFormSchema.parse(values),
});

export const buildTenantTimetableSearchParams = ({ page, limit, state }) => {
  const filters = tenantTimetableFiltersSchema.parse({ state });
  return new URLSearchParams({
    page: String(page),
    limit: String(limit),
    state: filters.state,
  }).toString();
};

export const normalizeTenantTimetablePagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const getTenantTimetableErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The regular timetable request could not be completed.";

export const getTenantTimetableCreatedNotice = (period) => ({
  title: "Regular period added",
  message: `${tenantTimetableWeekdayLabels[period.weekday]} ${period.startTime}–${period.endTime} now appears in ${period.teacher.fullName}'s weekly timetable.`,
});

export const getTenantTimetableArchivedNotice = (result) => ({
  title: result?.idempotentReplay
    ? "Period already archived"
    : "Period archived",
  message:
    "The historical row is retained and no longer appears in the teacher's live timetable.",
});
