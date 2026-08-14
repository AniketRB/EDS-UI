import {
  tenantHomeworkReviewSchema,
  tenantResponseActivityTypes,
  tenantResourceFormSchema,
} from "../schemas/tenantResources.schemas.js";

export const tenantResourceTypeLabels = Object.freeze({
  REFLECTION: "Reflection",
  OPINION: "Opinion",
  OBSERVATION: "Observation",
  POLL: "Poll",
  SURVEY: "Survey",
  HOMEWORK: "Assignment",
  NOTE: "Learning note",
  LINK: "Link activity",
  VIDEO: "Video activity",
  FILE: "File activity",
});

export const tenantResourceTargetLabels = Object.freeze({
  WHOLE_CLASS: "Whole class",
  INDIVIDUAL_STUDENTS: "Individual students",
  ALL_MY_CLASSES: "All my mapped classes",
});

export const tenantHomeworkStatusLabels = Object.freeze({
  PENDING: "Pending",
  SUBMITTED: "Submitted",
  LATE: "Late",
  REVIEWED: "Reviewed",
});

export const tenantResourceFormDefaults = Object.freeze({
  type: "REFLECTION",
  targetType: "WHOLE_CLASS",
  classSectionId: "",
  classSubjectId: "",
  studentUserIds: [],
  title: "",
  body: "",
  pollOptionsText: "",
  attachmentAssetId: "",
  externalUrl: "",
  deadline: "",
});

export const buildTenantResourcePayload = (values) => {
  const parsed = tenantResourceFormSchema.parse(values);
  return {
    resource: {
      type: parsed.type,
      targetType: parsed.targetType,
      ...(parsed.classSectionId
        ? { classSectionId: parsed.classSectionId }
        : {}),
      ...(parsed.classSubjectId
        ? { classSubjectId: parsed.classSubjectId }
        : {}),
      studentUserIds:
        parsed.targetType === "INDIVIDUAL_STUDENTS"
          ? parsed.studentUserIds
          : [],
      title: parsed.title,
      ...(parsed.body ? { body: parsed.body } : {}),
      ...(parsed.type === "POLL"
        ? {
            pollOptions: parsed.pollOptionsText
              .split("\n")
              .map((option) => option.trim())
              .filter(Boolean),
          }
        : {}),
      ...(parsed.attachmentAssetId
        ? { attachmentAssetId: parsed.attachmentAssetId }
        : {}),
      ...(parsed.externalUrl ? { externalUrl: parsed.externalUrl } : {}),
      ...(tenantResponseActivityTypes.includes(parsed.type)
        ? { deadline: new Date(parsed.deadline).toISOString() }
        : {}),
    },
  };
};

export const buildTenantHomeworkReviewPayload = (values) => {
  const parsed = tenantHomeworkReviewSchema.parse(values);
  return {
    review: parsed.feedback ? { feedback: parsed.feedback } : {},
  };
};

export const buildTenantResourceSearchParams = (filters) => {
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    state: filters.state,
  });
  if (filters.type !== "ALL") params.set("type", filters.type);
  return params.toString();
};

export const buildTenantHomeworkSearchParams = (filters) => {
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    status: filters.status,
  });
  return params.toString();
};

export const normalizeTenantResourcePagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantResourceDate = (value, fallback = "Not set") => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantResourcesErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The resource request could not be completed.";

export const getTenantResourceCreatedNotice = (resource) => ({
  title: `${tenantResourceTypeLabels[resource?.type] || "Resource"} published`,
  message: `${Number(resource?._count?.audiences ?? 0)} assigned student${
    Number(resource?._count?.audiences ?? 0) === 1 ? "" : "s"
  } received the snapshotted audience record.`,
});

export const getTenantReminderNotice = (result) => ({
  title: result?.idempotentReplay ? "Reminder already sent" : "Reminder sent",
  message: `${Number(result?.recipientCount ?? 0)} pending recipient${
    Number(result?.recipientCount ?? 0) === 1 ? "" : "s"
  } ${result?.idempotentReplay ? "were already included" : "were notified"}.`,
});

export const getTenantHomeworkStatusVariant = (status) => {
  if (status === "REVIEWED") return "default";
  if (status === "LATE") return "destructive";
  if (status === "SUBMITTED") return "secondary";
  return "outline";
};

export const getTenantSafeExternalUrl = (value) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
};

export const projectTenantResource = (resource) => ({
  id: resource.id,
  classSectionId: resource.classSectionId ?? null,
  classSubjectId: resource.classSubjectId ?? null,
  type: resource.type,
  targetType: resource.targetType,
  title: resource.title,
  body: resource.body ?? null,
  pollOptions: Array.isArray(resource.pollOptions)
    ? resource.pollOptions
        .filter((option) => option?.id && option?.label)
        .map((option) => ({ id: option.id, label: option.label }))
    : [],
  attachmentUrl: getTenantSafeExternalUrl(resource.attachmentUrl),
  deadline: resource.deadline ?? null,
  archived: Boolean(resource.archived),
  createdAt: resource.createdAt,
  updatedAt: resource.updatedAt,
  classSection: resource.classSection ?? null,
  classSubject: resource.classSubject ?? null,
  _count: {
    audiences: Number(resource?._count?.audiences ?? 0),
    acknowledgements: Number(resource?._count?.acknowledgements ?? 0),
    submissions: Number(resource?._count?.submissions ?? 0),
  },
});
