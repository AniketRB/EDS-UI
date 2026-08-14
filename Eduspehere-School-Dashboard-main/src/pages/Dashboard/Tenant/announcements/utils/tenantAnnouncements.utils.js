export const tenantAnnouncementTargetLabels = Object.freeze({
  ALL: "Everyone",
  STUDENTS_ONLY: "Students only",
  TEACHERS_ONLY: "Teachers only",
  SPECIFIC_CLASS: "Specific classes",
});

export const tenantAnnouncementPriorityLabels = Object.freeze({
  NORMAL: "Normal",
  URGENT: "Urgent",
  FYI: "For information",
});

export const tenantAnnouncementFormDefaults = Object.freeze({
  target: "ALL",
  priority: "NORMAL",
  title: "",
  body: "",
  expiresAt: "",
  classSectionIds: [],
});

export const tenantAnnouncementFilterDefaults = Object.freeze({
  target: "ALL",
  priority: "ALL",
  state: "ALL",
});

export const buildTenantAnnouncementPayload = (values) => ({
  announcement: {
    target: values.target,
    priority: values.priority,
    title: values.title.trim(),
    body: values.body.trim(),
    ...(values.expiresAt
      ? { expiresAt: new Date(values.expiresAt).toISOString() }
      : {}),
    classSectionIds:
      values.target === "SPECIFIC_CLASS"
        ? [...values.classSectionIds].sort()
        : [],
  },
});

export const getTenantAnnouncementFingerprint = (payload) =>
  JSON.stringify({
    ...payload.announcement,
    expiresAt: payload.announcement.expiresAt ?? null,
    classSectionIds: [...payload.announcement.classSectionIds].sort(),
  });

export const buildTenantAnnouncementSearchParams = ({
  page,
  limit,
  target,
  priority,
  state,
}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    state,
  });
  if (target !== "ALL") params.set("target", target);
  if (priority !== "ALL") params.set("priority", priority);
  return params.toString();
};

const projectAuthor = (author) =>
  author
    ? { id: author.id, fullName: author.fullName, kind: author.kind }
    : null;

const projectClassTarget = (target) => ({
  id: target?.id,
  displayName: target?.displayName,
  academicYear: target?.academicYear
    ? { id: target.academicYear.id, name: target.academicYear.name }
    : null,
});

export const projectTenantAnnouncement = (item = {}) => ({
  id: item.id,
  target: item.target,
  priority: item.priority,
  title: item.title,
  body: item.body,
  requiresAck: Boolean(item.requiresAck),
  expiresAt: item.expiresAt ?? null,
  publishedAt: item.publishedAt ?? null,
  createdAt: item.createdAt ?? null,
  recipientCount: Number(item.recipientCount ?? 0),
  state: item.state,
  author: projectAuthor(item.author),
  classTargets: Array.isArray(item.classTargets)
    ? item.classTargets.map(projectClassTarget)
    : [],
});

export const normalizeTenantAnnouncementPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantAnnouncementDate = (value, fallback = "No expiry") => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantAnnouncementDeliveryText = (announcement) => {
  return `${announcement.recipientCount} inbox ${
    announcement.recipientCount === 1 ? "recipient" : "recipients"
  }.`;
};

export const getTenantAnnouncementPublishNotice = (result) => ({
  title: result.idempotentReplay
    ? "Existing publication recovered safely"
    : "Announcement published",
  message: result.idempotentReplay
    ? "The retry returned the original publication; no duplicate announcement or recipient rows were created."
    : `Published to ${result.recipientCount} inbox ${
        result.recipientCount === 1 ? "recipient" : "recipients"
      }.`,
});

export const getTenantAnnouncementErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The announcement request could not be completed.";
