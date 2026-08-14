import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";
import { tenantStaffActivityFilterSchema } from "../schemas/tenantStaffActivity.schemas.js";

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

export const canViewTenantStaffActivity = (context) =>
  ["PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind) &&
  context?.permissions?.includes(PERMISSIONS.VIEW_TENANT_ACADEMICS);

export const buildTenantStaffActivitySearchParams = (filters) => {
  const parsed = tenantStaffActivityFilterSchema.parse({
    search: filters.search ?? "",
  });
  const params = new URLSearchParams({
    page: String(filters.page ?? 1),
    limit: String(filters.limit ?? 25),
  });
  if (parsed.search) params.set("search", parsed.search);
  return params.toString();
};

export const projectTenantStaffActivity = (payload = {}, fallback = {}) => ({
  items: Array.isArray(payload.items)
    ? payload.items.map((row) => ({
        teacher: {
          fullName: row.teacher?.fullName || "Teacher",
          avatarUrl: row.teacher?.avatarUrl ?? null,
          employeeNo: row.teacher?.employeeNo ?? null,
          title: row.teacher?.title ?? null,
        },
        mappedClassCount: Number(row.mappedClassCount ?? 0),
        metrics: {
          averageStudentGrowth: numberOrNull(row.metrics?.averageStudentGrowth),
          resourcesShared: Number(row.metrics?.resourcesShared ?? 0),
          echoReviewSpeedMinutes: numberOrNull(
            row.metrics?.echoReviewSpeedMinutes,
          ),
          achievementVerifications: Number(
            row.metrics?.achievementVerifications ?? 0,
          ),
          wallPosts: Number(row.metrics?.wallPosts ?? 0),
          atRiskActions: Number(row.metrics?.atRiskActions ?? 0),
          quizzesCreated: Number(row.metrics?.quizzesCreated ?? 0),
        },
      }))
    : [],
  pagination: {
    page: Number(payload.pagination?.page ?? fallback.page ?? 1),
    limit: Number(payload.pagination?.limit ?? fallback.limit ?? 25),
    total: Number(payload.pagination?.total ?? 0),
    totalPages: Math.max(1, Number(payload.pagination?.totalPages ?? 1)),
    hasNext: Boolean(payload.pagination?.hasNext),
    hasPrevious: Boolean(payload.pagination?.hasPrevious),
  },
  periodStart: payload.periodStart ?? null,
  periodEnd: payload.periodEnd ?? null,
  privacy:
    payload.privacy ||
    "Staff activity uses school-system events only; private Work Update text and totals are excluded.",
});

export const getTenantStaffActivityErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Staff activity could not be loaded. Please try again.";
