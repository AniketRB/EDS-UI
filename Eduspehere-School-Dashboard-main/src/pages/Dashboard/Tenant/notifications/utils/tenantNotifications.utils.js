export const tenantNotificationCategories = Object.freeze([
  "ACADEMIC",
  "SPARK_ECHO",
  "SCHOOL_NOTICE",
  "TEACHER_UPDATE",
  "SYSTEM",
]);

export const tenantNotificationCategoryLabels = Object.freeze({
  ACADEMIC: "Academic",
  SPARK_ECHO: "Spark & Echo",
  SCHOOL_NOTICE: "School notice",
  TEACHER_UPDATE: "Teacher update",
  SYSTEM: "System",
});

export const tenantNotificationReadStates = Object.freeze([
  "ALL",
  "READ",
  "UNREAD",
]);

export const buildTenantNotificationSearchParams = ({
  page,
  limit,
  category,
  readState,
  urgent,
}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    readState: readState || "ALL",
  });
  if (category && category !== "ALL") params.set("category", category);
  if (urgent === "true" || urgent === "false") params.set("urgent", urgent);
  return params.toString();
};

export const normalizeTenantNotificationPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantNotificationDate = (value) => {
  if (!value) return "Not yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not yet";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantNotificationErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The notification request could not be completed.";
