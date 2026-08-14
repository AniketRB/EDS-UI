import {
  tenantPlannerFilterSchema,
  tenantPlannerFormSchema,
} from "../schemas/tenantPlanner.schemas.js";

export const tenantPlannerEventTypeLabels = Object.freeze({
  EXTRA_CLASS: "Extra class",
  REMEDIAL: "Remedial session",
  SCHOOL_EVENT: "School event",
  STAFF_MEETING: "Staff meeting",
  OTHER: "Other",
});

const localDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const getTenantPlannerFilterDefaults = (now = new Date()) => {
  const to = new Date(now);
  to.setDate(to.getDate() + 30);
  return {
    from: localDate(now),
    to: localDate(to),
    eventType: "ALL",
    classSectionId: "",
  };
};

export const tenantPlannerFormDefaults = Object.freeze({
  eventType: "OTHER",
  title: "",
  description: "",
  startsAt: "",
  endsAt: "",
  classSectionId: "",
  notifiesStudents: false,
});

export const buildTenantPlannerPayload = (values) => {
  const parsed = tenantPlannerFormSchema.parse(values);
  return {
    event: {
      eventType: parsed.eventType,
      title: parsed.title,
      ...(parsed.description ? { description: parsed.description } : {}),
      startsAt: new Date(parsed.startsAt).toISOString(),
      ...(parsed.endsAt
        ? { endsAt: new Date(parsed.endsAt).toISOString() }
        : {}),
      ...(parsed.classSectionId
        ? { classSectionId: parsed.classSectionId }
        : {}),
      notifiesStudents: parsed.notifiesStudents,
    },
  };
};

export const getTenantPlannerFingerprint = (payload) =>
  JSON.stringify(payload.event);

export const buildTenantPlannerSearchParams = (filters) => {
  const parsed = tenantPlannerFilterSchema.parse({
    from: filters.from,
    to: filters.to,
    eventType: filters.eventType,
    classSectionId: filters.classSectionId,
  });
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    from: new Date(`${parsed.from}T00:00:00`).toISOString(),
    to: new Date(`${parsed.to}T23:59:59.999`).toISOString(),
  });
  if (parsed.eventType !== "ALL") params.set("eventType", parsed.eventType);
  if (parsed.classSectionId) {
    params.set("classSectionId", parsed.classSectionId);
  }
  return params.toString();
};

export const normalizeTenantPlannerPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantPlannerDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantPlannerErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The planner request could not be completed.";

export const getTenantPlannerSuccessNotice = (result) => {
  const recipientCount = Number(result?.notificationRecipientCount ?? 0);
  return {
    title: result?.idempotentReplay
      ? "Planner event already scheduled"
      : "Planner event scheduled",
    message: recipientCount
      ? `${recipientCount} student${
          recipientCount === 1 ? "" : "s"
        } received a snapshotted notification.`
      : "No student notification was created for this event.",
  };
};
