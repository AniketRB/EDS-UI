import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";

export const tenantWorkUpdateModes = Object.freeze({
  OWN: "OWN",
  SHARED_ONLY: "SHARED_ONLY",
  NONE: "NONE",
});

export const getTenantWorkUpdateMode = (context) => {
  const kind = context?.user?.kind;
  const permissions = context?.permissions ?? [];
  if (
    kind === "TEACHER" &&
    permissions.includes(PERMISSIONS.MANAGE_OWN_WORK_UPDATES)
  ) {
    return tenantWorkUpdateModes.OWN;
  }
  if (
    ["PRINCIPAL", "SCHOOL_ADMIN"].includes(kind) &&
    permissions.includes(PERMISSIONS.READ_SHARED_WORK_UPDATES)
  ) {
    return tenantWorkUpdateModes.SHARED_ONLY;
  }
  return tenantWorkUpdateModes.NONE;
};

export const getTenantWorkUpdateFilterDefaults = (mode) =>
  mode === tenantWorkUpdateModes.SHARED_ONLY
    ? { teacherName: "", from: "", to: "" }
    : { completed: "ALL", from: "", to: "" };

export const buildTenantWorkUpdateSearchParams = ({ page, limit, ...filters }, mode) => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (mode === tenantWorkUpdateModes.SHARED_ONLY && filters.teacherName?.trim()) {
    params.set("teacherName", filters.teacherName.trim());
  }
  if (
    mode === tenantWorkUpdateModes.OWN &&
    ["true", "false"].includes(filters.completed)
  ) {
    params.set("completed", filters.completed);
  }
  if (filters.from) params.set("from", new Date(filters.from).toISOString());
  if (filters.to) params.set("to", new Date(filters.to).toISOString());
  return params.toString();
};

export const buildTenantWorkUpdatePayload = (values) => ({
  workUpdate: {
    text: values.text.trim(),
    sharedWithAdmin: values.sharedWithAdmin,
    completed: values.completed,
  },
});

export const normalizeTenantWorkUpdatePagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantWorkUpdateDate = (value) => {
  if (!value) return "Unknown time";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantWorkUpdateVisibility = (visibility) => {
  if (visibility === tenantWorkUpdateModes.SHARED_ONLY) {
    return {
      title: "Shared updates only",
      description:
        "The API returned only teacher updates explicitly shared with school administration; totals use this same restricted projection.",
    };
  }
  if (visibility === tenantWorkUpdateModes.OWN) {
    return {
      title: "Your work updates",
      description:
        "The API returned only updates owned by your teacher identity, including private entries.",
    };
  }
  return {
    title: "Work update visibility unavailable",
    description: "The API did not return a recognized work-update projection.",
  };
};

export const getTenantWorkUpdateErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The work update request could not be completed.";
