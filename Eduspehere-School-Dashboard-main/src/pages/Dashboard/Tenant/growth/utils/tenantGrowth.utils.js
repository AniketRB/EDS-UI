import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";
import {
  tenantGrowthAlertSchema,
  tenantGrowthCycleCreateSchema,
  tenantGrowthCycleReasonSchema,
  tenantGrowthObservationSchema,
  tenantGrowthRecalculationSchema,
  tenantGrowthStudentFilterSchema,
} from "../schemas/tenantGrowth.schemas.js";

export const tenantGrowthFilters = Object.freeze({
  ALL: "All students",
  AT_RISK: "At risk",
  MOMENTUM: "Positive momentum",
  NEEDS_ATTENTION: "Needs attention",
  NEEDS_OBSERVATION: "Needs an observation",
});

export const tenantGrowthDirectionLabels = Object.freeze({
  UP: "Improving",
  STEADY: "Steady",
  NEEDS_ATTENTION: "Needs attention",
});

export const tenantGrowthScoreBands = Object.freeze({
  GREEN: { label: "On track", className: "bg-emerald-500" },
  AMBER: { label: "Watch", className: "bg-amber-500" },
  RED: { label: "At risk", className: "bg-red-500" },
  UNAVAILABLE: { label: "Not calculated", className: "bg-slate-300" },
});

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const safeText = (value, fallback = "") =>
  typeof value === "string" && value.trim() ? value.trim() : fallback;

export const isTenantTeacherGrowth = (context) =>
  context?.user?.kind === "TEACHER" &&
  context?.permissions?.includes(PERMISSIONS.VIEW_ASSIGNED_GROWTH);

export const isTenantAdminGrowth = (context) =>
  ["PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind) &&
  context?.permissions?.includes(PERMISSIONS.VIEW_TENANT_ACADEMICS);

export const canManageTenantGrowth = (context) =>
  ["PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind) &&
  context?.permissions?.includes(PERMISSIONS.MANAGE_TENANT_GROWTH);

const dateOnly = (value) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)
    ? value.slice(0, 10)
    : null;

export const tenantGrowthCycleStatusContent = Object.freeze({
  PLANNED: {
    label: "Scheduled",
    className: "border-sky-200 bg-sky-50 text-sky-800",
  },
  OPEN: {
    label: "Open",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  FROZEN: {
    label: "Ready to calculate",
    className: "border-amber-200 bg-amber-50 text-amber-900",
  },
  COMPUTED: {
    label: "Calculated",
    className: "border-violet-200 bg-violet-50 text-violet-800",
  },
  LOCKED: {
    label: "Locked",
    className: "border-slate-200 bg-slate-100 text-slate-700",
  },
});

export const projectTenantGrowthCycle = (cycle = {}) => ({
  id: cycle.id,
  academicYearId: cycle.academicYearId,
  academicTermId: cycle.academicTermId ?? null,
  cycleNumber: Math.max(1, Number(cycle.cycleNumber ?? 1)),
  startsOn: dateOnly(cycle.startsOn),
  endsOn: dateOnly(cycle.endsOn),
  status: tenantGrowthCycleStatusContent[cycle.status]
    ? cycle.status
    : "PLANNED",
  effectiveStatus: tenantGrowthCycleStatusContent[cycle.effectiveStatus]
    ? cycle.effectiveStatus
    : tenantGrowthCycleStatusContent[cycle.status]
      ? cycle.status
      : "PLANNED",
  lastRecalculatedAt: cycle.lastRecalculatedAt ?? null,
  lockedAt: cycle.lockedAt ?? null,
});

export const getTenantGrowthCycleActions = (
  cycle,
  today = new Date().toISOString().slice(0, 10),
) => ({
  open:
    cycle.status === "PLANNED" &&
    Boolean(cycle.startsOn && cycle.endsOn) &&
    today >= cycle.startsOn &&
    today <= cycle.endsOn,
  freeze:
    cycle.status === "OPEN" && Boolean(cycle.endsOn) && today > cycle.endsOn,
  recalculate: ["FROZEN", "COMPUTED"].includes(cycle.status),
  lock:
    cycle.status === "COMPUTED" &&
    Boolean(cycle.endsOn) &&
    today > cycle.endsOn,
});

export const buildTenantGrowthCycleCreatePayload = (values) => {
  const parsed = tenantGrowthCycleCreateSchema.parse(values);
  return {
    academicYearId: parsed.academicYearId,
    ...(parsed.academicTermId ? { academicTermId: parsed.academicTermId } : {}),
    startsOn: parsed.startsOn,
  };
};

export const buildTenantGrowthCycleReasonPayload = (values) =>
  tenantGrowthCycleReasonSchema.parse(values);

export const getTenantGrowthCycleEndDate = (startsOn) => {
  if (!startsOn) return null;
  const date = new Date(`${startsOn}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() + 14);
  return date.toISOString().slice(0, 10);
};

export const projectTenantGrowthStudent = (student = {}) => ({
  studentId: student.studentId,
  studentUserId: student.studentUserId,
  fullName: safeText(student.fullName, "School student"),
  avatarUrl: student.avatarUrl ?? null,
  rollNo: student.rollNo ?? null,
  admissionNo: student.admissionNo ?? null,
  score: numberOrNull(student.score),
  state: student.state ?? null,
  direction: tenantGrowthDirectionLabels[student.direction]
    ? student.direction
    : "STEADY",
  scoreBand: tenantGrowthScoreBands[student.scoreBand]
    ? student.scoreBand
    : "UNAVAILABLE",
  atRisk: Boolean(student.atRisk),
  positiveMomentum: Boolean(student.positiveMomentum),
  observationCount: Math.max(0, Number(student.observationCount ?? 0)),
  lastObservationAt: student.lastObservationAt ?? null,
  priorityReason: [
    "AT_RISK",
    "NEEDS_ATTENTION",
    "NEEDS_OBSERVATION",
    "POSITIVE_MOMENTUM",
    "ON_TRACK",
  ].includes(student.priorityReason)
    ? student.priorityReason
    : "ON_TRACK",
  ...(student.classSectionId
    ? {
        classSectionId: student.classSectionId,
        className: safeText(student.className, "Mapped class"),
      }
    : {}),
});

export const projectTenantTeacherGrowthInsights = (insights = {}) => ({
  totalStudents: Math.max(0, Number(insights.totalStudents ?? 0)),
  calculatedCount: Math.max(0, Number(insights.calculatedCount ?? 0)),
  atRiskCount: Math.max(0, Number(insights.atRiskCount ?? 0)),
  momentumCount: Math.max(0, Number(insights.momentumCount ?? 0)),
  needsAttentionCount: Math.max(0, Number(insights.needsAttentionCount ?? 0)),
  onTrackCount: Math.max(0, Number(insights.onTrackCount ?? 0)),
  observedStudentCount: Math.max(0, Number(insights.observedStudentCount ?? 0)),
  observationCoveragePercent: Math.max(
    0,
    Math.min(100, Number(insights.observationCoveragePercent ?? 0)),
  ),
  recentObservationCount: Math.max(
    0,
    Number(insights.recentObservationCount ?? 0),
  ),
  dimensions: Array.isArray(insights.dimensions)
    ? insights.dimensions.map((dimension) => ({
        code: dimension.code,
        name: safeText(dimension.name, "Growth dimension"),
        averageScore: numberOrNull(dimension.averageScore),
        averagePercent: numberOrNull(dimension.averagePercent),
      }))
    : [],
  priorities: Array.isArray(insights.priorities)
    ? insights.priorities.map(projectTenantGrowthStudent)
    : [],
});

export const tenantGrowthPriorityContent = Object.freeze({
  AT_RISK: {
    label: "Needs support",
    action: "Review the Growth dimensions and record a focused observation.",
  },
  NEEDS_ATTENTION: {
    label: "Recent decline",
    action: "Check recent activity and add context from the classroom.",
  },
  NEEDS_OBSERVATION: {
    label: "Needs evidence",
    action: "Record a current observation to strengthen the Growth picture.",
  },
  POSITIVE_MOMENTUM: {
    label: "Improving",
    action: "Review the progress and acknowledge what is working.",
  },
  ON_TRACK: {
    label: "On track",
    action: "Continue regular observation and review.",
  },
});

const projectSubject = (subject = {}) => ({
  id: subject.id,
  name: safeText(subject.name, "Subject"),
  code: subject.code ?? null,
});

export const projectTenantGrowthClass = (classSection = {}) => ({
  id: classSection.id ?? classSection.classSectionId,
  displayName: safeText(classSection.displayName, "Mapped class"),
  roomNo: classSection.roomNo ?? null,
  academicYear: classSection.academicYear
    ? {
        id: classSection.academicYear.id,
        name: classSection.academicYear.name,
        isCurrent: Boolean(classSection.academicYear.isCurrent),
      }
    : null,
  gradeLevel: classSection.gradeLevel
    ? {
        id: classSection.gradeLevel.id,
        name: classSection.gradeLevel.name,
        gradeNumber: numberOrNull(classSection.gradeLevel.gradeNumber),
      }
    : null,
  section: classSection.section
    ? { id: classSection.section.id, name: classSection.section.name }
    : null,
  roles: Array.isArray(classSection.roles)
    ? classSection.roles.filter((role) => typeof role === "string")
    : [],
  primary: Boolean(classSection.primary),
  subjects: Array.isArray(classSection.subjects)
    ? classSection.subjects.map((item) => ({
        id: item.id,
        subject: projectSubject(item.subject),
      }))
    : [],
  studentCount: Math.max(0, Number(classSection.studentCount ?? 0)),
  averageGrowthScore: numberOrNull(classSection.averageGrowthScore),
  direction: tenantGrowthDirectionLabels[classSection.direction]
    ? classSection.direction
    : "STEADY",
  atRiskCount: Math.max(0, Number(classSection.atRiskCount ?? 0)),
});

export const normalizeTenantGrowthPagination = (pagination, fallback = {}) => ({
  page: Number(pagination?.page ?? fallback.page ?? 1),
  limit: Number(pagination?.limit ?? fallback.limit ?? 25),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const buildTenantGrowthStudentSearchParams = (filters) => {
  const parsed = tenantGrowthStudentFilterSchema.parse({
    search: filters.search ?? "",
    filter: filters.filter ?? "ALL",
  });
  const params = new URLSearchParams({
    page: String(filters.page ?? 1),
    limit: String(filters.limit ?? 25),
    filter: parsed.filter,
  });
  if (parsed.search) params.set("search", parsed.search);
  return params.toString();
};

export const projectTenantTeacherGrowthDetail = (payload = {}) => ({
  student: projectTenantGrowthStudent(payload.student),
  class: projectTenantGrowthClass(payload.class),
  dimensions: Array.isArray(payload.dimensions)
    ? payload.dimensions.map((dimension) => ({
        code: dimension.code,
        name: safeText(dimension.name, "Growth dimension"),
        weight: numberOrNull(dimension.weight),
        value: numberOrNull(dimension.value),
        insight: dimension.insight ?? null,
        actionableTip: dimension.actionableTip ?? null,
      }))
    : [],
  recentActivity: Array.isArray(payload.recentActivity)
    ? payload.recentActivity.map((activity) => ({
        type: activity.type,
        label: safeText(activity.label, "Growth activity recorded"),
        createdAt: activity.createdAt,
      }))
    : [],
  ownObservations: Array.isArray(payload.ownObservations)
    ? payload.ownObservations.map((observation) => ({
        id: observation.id,
        type: observation.type,
        note: observation.note ?? null,
        rating: numberOrNull(observation.rating),
        weighted: Boolean(observation.weighted),
        createdAt: observation.createdAt,
        tag: observation.tag
          ? {
              slug: observation.tag.slug,
              label: observation.tag.label,
              type: observation.tag.type,
            }
          : null,
        tags: Array.isArray(observation.tags)
          ? observation.tags.map(({ tag }) => ({
              slug: tag.slug,
              label: tag.label,
              type: tag.type,
            }))
          : observation.tag
            ? [
                {
                  slug: observation.tag.slug,
                  label: observation.tag.label,
                  type: observation.tag.type,
                },
              ]
            : [],
      }))
    : [],
  subjectPerformance: Array.isArray(payload.subjectPerformance)
    ? payload.subjectPerformance.map((row) => ({
        classSubjectId: row.classSubjectId ?? null,
        subject: projectSubject(row.subject),
        attempts: Math.max(0, Number(row.attempts ?? 0)),
        averagePercent: numberOrNull(row.averagePercent),
      }))
    : [],
  positiveMomentum: Boolean(payload.positiveMomentum),
  allowedActions: {
    addObservation: Boolean(payload.allowedActions?.addObservation),
    logAchievement: Boolean(payload.allowedActions?.logAchievement),
    viewQuizAnalytics: Boolean(payload.allowedActions?.viewQuizAnalytics),
  },
});

export const projectTenantAdminGrowth = (payload = {}) => ({
  dimensions: Array.isArray(payload.dimensions)
    ? payload.dimensions.map((dimension) => ({
        code: dimension.code,
        name: safeText(dimension.name, "Growth dimension"),
        weightPercent: numberOrNull(dimension.weightPercent),
        averageScore: numberOrNull(dimension.averageScore),
        averagePercent: numberOrNull(dimension.averagePercent),
      }))
    : [],
  interventions: {
    total: Number(payload.interventions?.total ?? 0),
    items: Array.isArray(payload.interventions?.items)
      ? payload.interventions.items.map(projectTenantGrowthStudent)
      : [],
    availableActions: Array.isArray(payload.interventions?.availableActions)
      ? payload.interventions.availableActions.filter(
          (action) => action === "ALERT_CLASS_TEACHER",
        )
      : [],
  },
  topPerformers: {
    total: Number(payload.topPerformers?.total ?? 0),
    items: Array.isArray(payload.topPerformers?.items)
      ? payload.topPerformers.items.map(projectTenantGrowthStudent)
      : [],
    autoPublished: false,
    availableActions: [],
  },
});

export const buildTenantGrowthAlertPayload = (values) =>
  tenantGrowthAlertSchema.parse(values);

export const buildTenantGrowthRecalculationPayload = (values) =>
  tenantGrowthRecalculationSchema.parse(values);

export const buildTenantGrowthObservationPayload = (values) => {
  const parsed = tenantGrowthObservationSchema.parse(values);
  return {
    studentId: parsed.studentId,
    tagIds: parsed.tagIds,
    feedback: parsed.feedback,
    rating: parsed.rating,
  };
};

export const formatTenantGrowthScore = (value) => {
  const number = numberOrNull(value);
  return number === null ? "Not calculated" : `${number.toFixed(2)} / 5`;
};

export const formatTenantGrowthDate = (value, fallback = "Not yet") => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantGrowthErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Growth data could not be loaded. Please try again.";
