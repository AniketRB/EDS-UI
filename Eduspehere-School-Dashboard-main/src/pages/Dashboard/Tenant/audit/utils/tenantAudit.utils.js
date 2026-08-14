const sensitiveAuditKey = (key) => {
  const normalized = String(key).replace(/[^a-z0-9]/gi, "").toLowerCase();
  return (
    [
      "body",
      "payload",
      "request",
      "requestbody",
      "rawbody",
      "authorization",
      "cookie",
      "text",
      "sourcetext",
      "submissiontext",
      "anonymoussourcetext",
      "internalnotes",
    ].includes(normalized) ||
    normalized.includes("password") ||
    normalized.includes("credential") ||
    normalized.includes("secret") ||
    normalized.includes("token") ||
    normalized.includes("session") ||
    normalized.includes("device") ||
    normalized.includes("hash") ||
    [
      "ip",
      "ipaddress",
      "clientip",
      "remoteip",
      "remoteaddress",
      "xforwardedfor",
    ].includes(normalized)
  );
};

export const defensivelyRedactAuditValue = (value, depth = 0) => {
  if (value === null || value === undefined) return value ?? null;
  if (depth >= 5) return "[TRUNCATED]";
  if (Array.isArray(value)) {
    return value
      .slice(0, 50)
      .map((item) => defensivelyRedactAuditValue(item, depth + 1));
  }
  if (typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, nested]) =>
      sensitiveAuditKey(key)
        ? []
        : [[key, defensivelyRedactAuditValue(nested, depth + 1)]]
    )
  );
};

export const buildTenantAuditSearchParams = ({
  page,
  limit,
  action,
  entityType,
  from,
  to,
}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (action && action !== "ALL") params.set("action", action);
  if (entityType?.trim()) params.set("entityType", entityType.trim());
  if (from) params.set("from", new Date(from).toISOString());
  if (to) params.set("to", new Date(to).toISOString());
  return params.toString();
};

export const normalizeTenantAuditPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantAuditDate = (value) => {
  if (!value) return "Unknown time";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantAuditVisibility = (visibility) => {
  if (visibility === "SCHOOL") {
    return {
      title: "School-wide activity",
      description:
        "The API confirmed that this response includes activity across the school.",
    };
  }
  if (visibility === "OWN") {
    return {
      title: "Your activity only",
      description:
        "The API limited this response to audit records attributed to your identity.",
    };
  }
  return {
    title: "Audit visibility unavailable",
    description: "The API did not return a recognized visibility scope.",
  };
};

export const getTenantAuditErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Audit activity could not be loaded.";
