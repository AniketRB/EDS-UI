import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";

export const tenantDropStatuses = Object.freeze([
  "REVIEWING",
  "ADDRESSED",
  "ESCALATED",
  "ARCHIVED",
]);

export const tenantDropStatusLabels = Object.freeze({
  REVIEWING: "Reviewing",
  ADDRESSED: "Addressed",
  ESCALATED: "Escalated",
  ARCHIVED: "Archived",
});

const transitionMap = Object.freeze({
  REVIEWING: Object.freeze(["ADDRESSED", "ESCALATED", "ARCHIVED"]),
  ESCALATED: Object.freeze(["ADDRESSED", "ARCHIVED"]),
  ADDRESSED: Object.freeze(["ARCHIVED"]),
  ARCHIVED: Object.freeze([]),
});

export const getTenantDropTransitions = (currentStatus) =>
  transitionMap[currentStatus] ?? [];

export const getTenantDropFeature = (context) =>
  context?.features?.find((feature) => feature.key === "drop.enabled") ?? null;

export const canManageTenantDrop = (context) => {
  const kind = context?.user?.kind;
  const feature = getTenantDropFeature(context);
  return (
    ["PRINCIPAL", "SCHOOL_ADMIN"].includes(kind) &&
    Array.isArray(context?.permissions) &&
    context.permissions.includes(PERMISSIONS.MANAGE_DROP) &&
    feature?.enabled === true &&
    feature?.launchReady === true
  );
};

export const buildTenantDropSearchParams = ({
  page,
  limit,
  status,
  categorySlug,
}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (status && status !== "ALL") params.set("status", status);
  if (categorySlug?.trim()) params.set("categorySlug", categorySlug.trim());
  return params.toString();
};

export const normalizeTenantDropPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantDropDate = (value) => {
  if (!value) return "Not yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not yet";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const formatTenantDropRoute = (value) =>
  String(value ?? "")
    .trim()
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/^./, (character) => character.toUpperCase());

export const getTenantDropConfirmation = (status) => {
  if (status === "ADDRESSED") {
    return {
      title: "Publish the accountability note?",
      description:
        "This marks the submission addressed and makes only the accountability note public. The anonymous source remains private.",
      confirmLabel: "Publish and mark addressed",
      destructive: false,
    };
  }
  if (status === "ESCALATED") {
    return {
      title: "Escalate this submission?",
      description:
        "This records a higher-priority internal follow-up. The anonymous source and internal notes remain private.",
      confirmLabel: "Confirm escalation",
      destructive: false,
    };
  }
  return {
    title: "Archive this submission?",
    description:
      "Archiving is terminal. No further status transition will be available after confirmation.",
    confirmLabel: "Archive submission",
    destructive: true,
  };
};

export const buildTenantDropUpdatePayload = (values) => ({
  status: values.status,
  ...(values.internalNotes !== undefined
    ? { internalNotes: values.internalNotes }
    : {}),
  ...(values.status === "ADDRESSED"
    ? { addressedPublicNote: values.addressedPublicNote }
    : {}),
});

export const getTenantDropSuccessNotice = (status) => {
  const messages = {
    ADDRESSED:
      "The submission is addressed. Only the accountability note is public.",
    ESCALATED:
      "The submission is escalated for internal follow-up. Its source remains private.",
    ARCHIVED: "The submission is archived and no further transition is available.",
  };
  return {
    title: `Drop marked ${tenantDropStatusLabels[status]?.toLowerCase() ?? "updated"}`,
    message: messages[status] ?? "The Drop submission was updated.",
  };
};

export const getTenantDropErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The Drop request could not be completed.";
