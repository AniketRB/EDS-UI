import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";
import {
  tenantEchoModerationFilterSchema,
  tenantEchoModerationSchema,
} from "../schemas/tenantEcho.schemas.js";

const allowedKinds = new Set(["TEACHER", "PRINCIPAL", "SCHOOL_ADMIN"]);

export const tenantEchoArchiveReasonLabels = Object.freeze({
  NOT_SUITABLE: "Not suitable for Class Echo",
  NEEDS_SUPPORT: "Needs supportive follow-up",
  DUPLICATE: "Duplicate reflection",
  OTHER: "Other reason",
});

export const getTenantEchoFeature = (context) =>
  context?.features?.find((feature) => feature.key === "echo.enabled") ?? null;

export const canAccessTenantEcho = (context) =>
  allowedKinds.has(context?.user?.kind) &&
  Array.isArray(context?.permissions) &&
  context.permissions.includes(PERMISSIONS.MODERATE_TENANT_ECHO) &&
  getTenantEchoFeature(context)?.enabled === true;

export const canScanTenantEchoOverdue = (context) =>
  canAccessTenantEcho(context) &&
  ["PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind);

export const canApproveTenantEchoForSchool = (context) =>
  canAccessTenantEcho(context) &&
  context?.features?.some(
    (feature) =>
      feature.key === "schoolWall.enabled" && feature.enabled === true,
  ) &&
  ["PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind);

export const canPromoteTenantEchoToClassWall = (context) =>
  canAccessTenantEcho(context) &&
  context?.features?.some(
    (feature) =>
      feature.key === "classWall.enabled" && feature.enabled === true,
  );

export const isTenantEchoTeacher = (context) =>
  canAccessTenantEcho(context) && context?.user?.kind === "TEACHER";

export const getTenantEchoClassTeacherClasses = (classes = []) =>
  classes.filter(
    (classSection) =>
      Array.isArray(classSection.roles) &&
      classSection.roles.includes("CLASS_TEACHER"),
  );

export const buildTenantEchoFeedSearchParams = ({ page, limit }) =>
  new URLSearchParams({ page: String(page), limit: String(limit) }).toString();

export const buildTenantEchoClassFeedSearchParams = ({
  page,
  limit,
  classSectionId,
}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (classSectionId) params.set("classSectionId", classSectionId);
  return params.toString();
};

export const buildTenantEchoModerationSearchParams = (filters) => {
  const parsed = tenantEchoModerationFilterSchema.parse({
    state: filters.state,
    classSectionId: filters.classSectionId,
    overdueOnly: filters.overdueOnly,
  });
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    state: parsed.state,
    overdueOnly: String(parsed.overdueOnly),
  });
  if (parsed.classSectionId) {
    params.set("classSectionId", parsed.classSectionId);
  }
  return params.toString();
};

export const buildTenantEchoModerationPayload = (values) => {
  const parsed = tenantEchoModerationSchema.parse(values);
  if (parsed.action === "PROMOTE_TO_WALL") {
    return { moderation: { action: "PROMOTE_TO_WALL" } };
  }
  return {
    moderation: {
      action: "ARCHIVE",
      reason: parsed.reason,
      remark: parsed.remark,
    },
  };
};

export const normalizeTenantEchoPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantEchoDate = (value, fallback = "Not available") => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantEchoReviewTiming = (echo) => {
  if (echo.overdue) return "Overdue by the 48-hour moderation window";
  const dueAt = new Date(
    new Date(echo.createdAt).getTime() + 48 * 60 * 60 * 1000,
  );
  return `Review by ${formatTenantEchoDate(dueAt)}`;
};

export const projectTenantEchoFeedItem = (echo) => ({
  id: echo.id,
  text: echo.text,
  status: echo.status,
  conductBonus: Number(echo.conductBonus ?? 0),
  createdAt: echo.createdAt,
  moderatedAt: echo.moderatedAt,
  student: {
    userId: echo.student?.userId ?? echo.student?.user?.id ?? null,
    kind: "STUDENT",
    fullName: echo.student?.user?.fullName || "School student",
  },
  classSection: echo.classSection
    ? { id: echo.classSection.id, displayName: echo.classSection.displayName }
    : null,
  remark: echo.remark
    ? {
        text: echo.remark.text,
        createdAt: echo.remark.createdAt,
        teacher: echo.remark.teacher
          ? {
              userId: echo.remark.teacher.id,
              kind: "TEACHER",
              fullName: echo.remark.teacher.fullName,
            }
          : null,
      }
    : null,
});

export const projectTenantEchoModerationItem = (echo) => ({
  id: echo.id,
  text: echo.text,
  status: echo.status,
  archiveReason: echo.archiveReason ?? null,
  moderationRemark: echo.moderationRemark ?? null,
  conductBonus: Number(echo.conductBonus ?? 0),
  createdAt: echo.createdAt,
  moderatedAt: echo.moderatedAt,
  overdue: Boolean(echo.overdue),
  student: {
    userId: echo.student?.userId ?? echo.student?.user?.id ?? null,
    kind: "STUDENT",
    fullName: echo.student?.user?.fullName || "School student",
  },
  classSection: echo.classSection
    ? { id: echo.classSection.id, displayName: echo.classSection.displayName }
    : null,
  remark: echo.remark
    ? {
        text: echo.remark.text,
        points: Number(echo.remark.points ?? 0),
        teacher: echo.remark.teacher
          ? {
              userId: echo.remark.teacher.id,
              kind: "TEACHER",
              fullName: echo.remark.teacher.fullName,
            }
          : null,
      }
    : null,
});

export const getTenantEchoModerationNotice = (result, action) => ({
  title: result?.idempotentReplay
    ? "Moderation outcome already saved"
    : action === "ARCHIVE"
      ? "Echo discarded"
      : "Echo promoted to the class wall",
  message:
    action === "PROMOTE_TO_WALL"
      ? "The reflection is visible on the class wall, received the configured class-promotion points, and is available for school-wall approval."
      : "The reflection stays private, its submission points were reversed, and the private remark was stored.",
});

export const getTenantEchoSchoolPublishNotice = (result) => ({
  title: result?.idempotentReplay
    ? "School-wall approval already saved"
    : "Echo promoted to the school wall",
  message:
    "The class-approved reflection is now visible school-wide and received the configured school-promotion points.",
});

export const getTenantEchoScanNotice = (result) => ({
  title: "Overdue scan completed",
  message: `${Number(result?.examinedCount ?? 0)} overdue item${
    Number(result?.examinedCount ?? 0) === 1 ? " was" : "s were"
  } examined; ${Number(result?.createdCount ?? 0)} administrator alert${
    Number(result?.createdCount ?? 0) === 1 ? " was" : "s were"
  } created and ${Number(result?.replayCount ?? 0)} already existed.`,
});

export const getTenantEchoErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The School Echo request could not be completed.";
