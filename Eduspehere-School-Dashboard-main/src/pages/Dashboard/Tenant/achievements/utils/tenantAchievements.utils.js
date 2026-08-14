import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";
import {
  tenantAchievementFilterSchema,
  tenantAchievementReviewSchema,
  tenantAchievementSubmissionSchema,
} from "../schemas/tenantAchievements.schemas.js";

export const tenantAchievementStatusLabels = Object.freeze({
  SUBMITTED: "Awaiting Class Teacher review",
  NEEDS_SECOND_APPROVAL: "Independent co-sign required",
  VERIFIED: "Verified",
  DECLINED: "Not verified",
});

export const tenantAchievementDeclineReasonLabels = Object.freeze({
  INSUFFICIENT_EVIDENCE: "Insufficient evidence",
  DUPLICATE: "Duplicate achievement",
  NOT_APPLICABLE: "Not applicable to this portfolio",
  OTHER: "Other verification reason",
});

export const tenantAchievementSubmissionDefaults = Object.freeze({
  classSectionId: "",
  studentUserId: "",
  title: "",
  categoryId: "",
  description: "",
  evidenceAssetId: "",
});

export const hasTenantAchievementAuthority = (context) =>
  ["TEACHER", "PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind) &&
  Array.isArray(context?.permissions) &&
  context.permissions.includes(PERMISSIONS.VERIFY_TENANT_ACHIEVEMENTS);

export const isTenantAchievementAdmin = (context) =>
  hasTenantAchievementAuthority(context) &&
  ["PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind);

export const isTenantAchievementTeacher = (context) =>
  hasTenantAchievementAuthority(context) && context?.user?.kind === "TEACHER";

export const getTenantAchievementClassTeacherClasses = (classes = []) =>
  classes.filter(
    (classSection) =>
      Array.isArray(classSection.roles) &&
      classSection.roles.includes("CLASS_TEACHER"),
  );

export const canEnterTenantAchievements = (
  context,
  classTeacherClasses,
  teachingResolved,
) => {
  if (isTenantAchievementAdmin(context)) return true;
  return (
    isTenantAchievementTeacher(context) &&
    teachingResolved &&
    classTeacherClasses.length > 0
  );
};

export const canSubmitTenantAchievement = (context) =>
  isTenantAchievementTeacher(context) &&
  context.permissions.includes(PERMISSIONS.SUBMIT_TENANT_ACHIEVEMENTS);

export const canReviewTenantAchievement = (
  achievement,
  context,
  assignedClassIds,
) => {
  if (!achievement || !hasTenantAchievementAuthority(context)) return false;
  if (isTenantAchievementAdmin(context)) {
    return achievement.status === "NEEDS_SECOND_APPROVAL";
  }
  if (
    !assignedClassIds.has(achievement.classSection?.id) ||
    !["SUBMITTED", "NEEDS_SECOND_APPROVAL"].includes(achievement.status)
  ) {
    return false;
  }
  return !(
    achievement.status === "NEEDS_SECOND_APPROVAL" &&
    String(achievement.verifiedByUserId) === String(context.user.id)
  );
};

export const getTenantAchievementVisibleQueueItems = (
  items,
  context,
  assignedClassIds,
) => {
  if (!Array.isArray(items) || !hasTenantAchievementAuthority(context)) {
    return [];
  }
  if (isTenantAchievementAdmin(context)) {
    return items.filter(
      (achievement) => achievement.status === "NEEDS_SECOND_APPROVAL",
    );
  }
  if (!isTenantAchievementTeacher(context)) return [];
  return items.filter((achievement) =>
    assignedClassIds.has(achievement.classSection?.id),
  );
};

export const buildTenantAchievementSubmissionPayload = (values) => {
  const parsed = tenantAchievementSubmissionSchema.parse(values);
  return {
    achievement: {
      studentUserId: parsed.studentUserId,
      title: parsed.title,
      categoryId: parsed.categoryId,
      ...(parsed.description ? { description: parsed.description } : {}),
      evidenceAssetId: parsed.evidenceAssetId,
    },
  };
};

export const getTenantAchievementFingerprint = (payload) =>
  JSON.stringify(payload.achievement);

export const buildTenantAchievementReviewPayload = (values) => {
  const parsed = tenantAchievementReviewSchema.parse(values);
  return parsed.action === "APPROVE"
    ? {
        review: {
          action: "APPROVE",
          ...(parsed.awardedPoints === undefined
            ? {}
            : { awardedPoints: parsed.awardedPoints }),
        },
      }
    : {
        review: { action: "DECLINE", reason: parsed.reason },
      };
};

export const buildTenantAchievementVerificationSearchParams = (filters) => {
  const parsed = tenantAchievementFilterSchema.parse({
    status: filters.status,
    classSectionId: filters.classSectionId,
  });
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    status: parsed.status,
  });
  if (parsed.classSectionId) {
    params.set("classSectionId", parsed.classSectionId);
  }
  return params.toString();
};

export const getTenantAchievementSafeEvidenceUrl = (value) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
};

export const projectTenantAchievement = (achievement) => ({
  id: achievement.id,
  title: achievement.title,
  category: achievement.category,
  categoryId: achievement.categoryId ?? null,
  pointRange:
    achievement.categoryMinPoints === null ||
    achievement.categoryMinPoints === undefined
      ? null
      : {
          min: Number(achievement.categoryMinPoints),
          max: Number(achievement.categoryMaxPoints),
        },
  growthWeight:
    achievement.categoryGrowthWeight === null ||
    achievement.categoryGrowthWeight === undefined
      ? null
      : Number(achievement.categoryGrowthWeight),
  awardedPoints:
    achievement.awardedPoints === null ||
    achievement.awardedPoints === undefined
      ? null
      : Number(achievement.awardedPoints),
  description: achievement.description ?? null,
  evidenceUrl: getTenantAchievementSafeEvidenceUrl(achievement.evidenceUrl),
  status: achievement.status,
  createdAt: achievement.createdAt,
  updatedAt: achievement.updatedAt,
  verifiedAt: achievement.verifiedAt,
  student: {
    userId: achievement.student?.userId ?? null,
    kind: "STUDENT",
    fullName: achievement.student?.user?.fullName || "School student",
    admissionNo: achievement.student?.admissionNo ?? null,
  },
  classSection: achievement.classSection
    ? {
        id: achievement.classSection.id,
        displayName: achievement.classSection.displayName,
      }
    : null,
  submittedBy: achievement.submittedBy
    ? {
        userId: achievement.submittedBy.id,
        fullName: achievement.submittedBy.fullName,
        kind: achievement.submittedBy.kind,
      }
    : null,
  loggedByName: achievement.loggedBy?.user?.fullName ?? null,
  verifiedByName: achievement.verifiedBy?.user?.fullName ?? null,
  verifiedByUserId: achievement.verifiedBy?.user?.id ?? null,
  secondApproverName: achievement.secondApprover?.fullName ?? null,
});

export const normalizeTenantAchievementPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantAchievementDate = (value, fallback = "Not yet") => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantAchievementSubmissionNotice = (result) => ({
  title: result?.idempotentReplay
    ? "Achievement already submitted"
    : "Achievement submitted",
  message:
    "The evidence-backed record is ready in the assigned Class Teacher verification queue.",
});

export const getTenantAchievementReviewNotice = (result) => {
  const status = result?.achievement?.status;
  return {
    title: result?.idempotentReplay
      ? "Review outcome already saved"
      : status === "VERIFIED"
        ? "Achievement verified"
        : status === "NEEDS_SECOND_APPROVAL"
          ? "Independent co-sign requested"
          : "Achievement not verified",
    message:
      status === "NEEDS_SECOND_APPROVAL"
        ? "The four-consecutive-verification guard forwarded this record for an independent approval."
        : status === "VERIFIED"
          ? `The verified award added ${result?.achievement?.awardedPoints ?? 0} scoped points to the student registry and will contribute through its snapshotted category weight.`
          : "The selected reason tag was recorded without deleting the evidence record.",
  };
};

export const getTenantAchievementErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The Achievement request could not be completed.";
