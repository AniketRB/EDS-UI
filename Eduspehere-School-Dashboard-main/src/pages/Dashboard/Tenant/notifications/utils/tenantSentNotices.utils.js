import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";

const SCHOOL_READER_KINDS = new Set(["PRINCIPAL", "SCHOOL_ADMIN"]);

export const tenantSentNoticeTargetLabels = Object.freeze({
  WHOLE_CLASS: "Whole class",
  INDIVIDUAL_STUDENTS: "Selected students",
  ALL_MY_CLASSES: "All assigned classes",
});

export const getTenantSentNoticeAccess = (tenantContext) => {
  const kind = tenantContext?.user?.kind;
  const permissions = Array.isArray(tenantContext?.permissions)
    ? tenantContext.permissions
    : [];
  if (
    SCHOOL_READER_KINDS.has(kind) &&
    permissions.includes(PERMISSIONS.VIEW_SCHOOL_SENT_TENANT_NOTIFICATIONS)
  ) {
    return { canView: true, scope: "SCHOOL", label: "School sent notices" };
  }
  if (
    kind === "TEACHER" &&
    permissions.includes(PERMISSIONS.VIEW_OWN_SENT_TENANT_NOTIFICATIONS)
  ) {
    return { canView: true, scope: "OWN", label: "Sent by me" };
  }
  return { canView: false, scope: null, label: "Sent notices" };
};

export const buildTenantSentNoticeSearchParams = ({
  page,
  limit,
  urgent,
  search,
}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (urgent === "true" || urgent === "false") params.set("urgent", urgent);
  const normalizedSearch = String(search ?? "").trim();
  if (normalizedSearch) params.set("search", normalizedSearch);
  return params.toString();
};
