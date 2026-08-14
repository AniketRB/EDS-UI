import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";
import {
  tenantAnomalyFilterSchema,
  tenantAnomalyResolutionSchema,
} from "../schemas/tenantAnomalies.schemas.js";

export const tenantAnomalyTypeLabels = Object.freeze({
  ALL: "All anomaly types",
  OBSERVATION_CLASS_COVERAGE: "Observation coverage",
  GROWTH_SCORE_JUMP: "Growth score jump",
  ACHIEVEMENT_CYCLE_SPIKE: "Achievement cycle spike",
  ACHIEVEMENT_CONSECUTIVE_VERIFIER: "Consecutive achievement verifier",
});

export const canViewTenantAnomalies = (context) =>
  context?.user?.kind === "PRINCIPAL" &&
  context?.permissions?.includes(PERMISSIONS.MANAGE_TENANT_GROWTH);

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const projectSubject = (subject) => {
  if (!subject || typeof subject !== "object") return null;
  if (subject.type === "STUDENT") {
    return {
      type: "STUDENT",
      studentId: subject.studentId,
      userId: subject.userId,
      fullName: subject.fullName || "School student",
      avatarUrl: subject.avatarUrl ?? null,
      admissionNo: subject.admissionNo ?? null,
      rollNo: subject.rollNo ?? null,
      class: subject.class
        ? { id: subject.class.id, displayName: subject.class.displayName }
        : null,
    };
  }
  if (subject.type === "TEACHER") {
    return {
      type: "TEACHER",
      userId: subject.userId,
      fullName: subject.fullName || "School teacher",
      avatarUrl: subject.avatarUrl ?? null,
      employeeNo: subject.employeeNo ?? null,
    };
  }
  return { type: subject.type || "SCHOOL" };
};

const projectEvidence = (type, evidence = {}) => {
  if (type === "OBSERVATION_CLASS_COVERAGE") {
    return {
      class: evidence.class
        ? { id: evidence.class.id, displayName: evidence.class.displayName }
        : null,
      observedStudents: numberOrNull(evidence.observedStudents),
      enrolledStudents: numberOrNull(evidence.enrolledStudents),
      coveragePercent: numberOrNull(evidence.coveragePercent),
      thresholdPercent: numberOrNull(evidence.thresholdPercent),
    };
  }
  if (type === "GROWTH_SCORE_JUMP") {
    return {
      previousScore: numberOrNull(evidence.previousScore),
      currentScore: numberOrNull(evidence.currentScore),
      absoluteJump: numberOrNull(evidence.absoluteJump),
      threshold: numberOrNull(evidence.threshold),
    };
  }
  if (type === "ACHIEVEMENT_CYCLE_SPIKE") {
    return {
      previousVerifiedCount: numberOrNull(evidence.previousVerifiedCount),
      currentVerifiedCount: numberOrNull(evidence.currentVerifiedCount),
      multiplier: numberOrNull(evidence.multiplier),
      thresholdMultiplier: numberOrNull(evidence.thresholdMultiplier),
    };
  }
  if (type === "ACHIEVEMENT_CONSECUTIVE_VERIFIER") {
    return {
      consecutiveVerifications: numberOrNull(evidence.consecutiveVerifications),
      verifier: evidence.verifier
        ? {
            type: "TEACHER",
            fullName: evidence.verifier.fullName || "School teacher",
            employeeNo: evidence.verifier.employeeNo ?? null,
          }
        : null,
      secondApprovalRequired: true,
    };
  }
  return {};
};

export const projectTenantAnomaly = (row = {}) => ({
  id: row.id,
  type: row.type,
  label: row.label || tenantAnomalyTypeLabels[row.type] || "Growth anomaly",
  severity: row.severity === "CRITICAL" ? "CRITICAL" : "WARNING",
  state: row.state === "RESOLVED" ? "RESOLVED" : "OPEN",
  subject: projectSubject(row.subject),
  evidence: projectEvidence(row.type, row.evidence),
  cycle: row.cycle
    ? {
        id: row.cycle.id,
        cycleNumber: Number(row.cycle.cycleNumber ?? 0),
        startsOn: row.cycle.startsOn,
        endsOn: row.cycle.endsOn,
        status: row.cycle.status,
      }
    : null,
  resolution: row.resolution
    ? {
        resolvedAt: row.resolution.resolvedAt,
        reason: row.resolution.reason,
        resolvedBy: row.resolution.resolvedBy
          ? {
              userId: row.resolution.resolvedBy.id,
              fullName: row.resolution.resolvedBy.fullName,
              kind: row.resolution.resolvedBy.kind,
            }
          : null,
      }
    : null,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export const buildTenantAnomalySearchParams = (filters) => {
  const parsed = tenantAnomalyFilterSchema.parse({
    state: filters.state ?? "OPEN",
    type: filters.type ?? "ALL",
  });
  const params = new URLSearchParams({
    page: String(filters.page ?? 1),
    limit: String(filters.limit ?? 25),
    state: parsed.state,
  });
  if (parsed.type !== "ALL") params.set("type", parsed.type);
  return params.toString();
};

export const buildTenantAnomalyResolutionPayload = (values) =>
  tenantAnomalyResolutionSchema.parse(values);

export const getTenantAnomalyEvidenceRows = (anomaly) => {
  const evidence = anomaly?.evidence ?? {};
  if (anomaly?.type === "OBSERVATION_CLASS_COVERAGE") {
    return [
      ["Class", evidence.class?.displayName || "Unavailable"],
      ["Observed students", evidence.observedStudents ?? "Unavailable"],
      ["Enrolled students", evidence.enrolledStudents ?? "Unavailable"],
      [
        "Coverage",
        evidence.coveragePercent === null
          ? "Unavailable"
          : `${evidence.coveragePercent}%`,
      ],
      [
        "Threshold",
        evidence.thresholdPercent === null
          ? "Unavailable"
          : `${evidence.thresholdPercent}%`,
      ],
    ];
  }
  if (anomaly?.type === "GROWTH_SCORE_JUMP") {
    return [
      ["Previous score", evidence.previousScore ?? "Unavailable"],
      ["Current score", evidence.currentScore ?? "Unavailable"],
      ["Absolute jump", evidence.absoluteJump ?? "Unavailable"],
      ["Threshold", evidence.threshold ?? "Unavailable"],
    ];
  }
  if (anomaly?.type === "ACHIEVEMENT_CYCLE_SPIKE") {
    return [
      ["Previous verified", evidence.previousVerifiedCount ?? "Unavailable"],
      ["Current verified", evidence.currentVerifiedCount ?? "Unavailable"],
      [
        "Multiplier",
        evidence.multiplier === null
          ? "Unavailable"
          : `${evidence.multiplier}×`,
      ],
      [
        "Threshold multiplier",
        evidence.thresholdMultiplier === null
          ? "Unavailable"
          : `${evidence.thresholdMultiplier}×`,
      ],
    ];
  }
  if (anomaly?.type === "ACHIEVEMENT_CONSECUTIVE_VERIFIER") {
    return [
      [
        "Consecutive verifications",
        evidence.consecutiveVerifications ?? "Unavailable",
      ],
      ["Verifier", evidence.verifier?.fullName || "Unavailable"],
      [
        "Second approval",
        evidence.secondApprovalRequired ? "Required" : "Not required",
      ],
    ];
  }
  return [];
};

export const normalizeTenantAnomalyPagination = (
  pagination,
  fallback = {},
) => ({
  page: Number(pagination?.page ?? fallback.page ?? 1),
  limit: Number(pagination?.limit ?? fallback.limit ?? 25),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const getTenantAnomalyErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Anomaly governance data could not be loaded. Please try again.";
