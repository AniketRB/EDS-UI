export const tenantUserKindLabels = Object.freeze({
  PRINCIPAL: "Principal",
  SCHOOL_ADMIN: "School Admin",
  TEACHER: "Teacher",
  STUDENT: "Student",
});

export const tenantUserStatuses = Object.freeze([
  "INVITED",
  "ACTIVE",
  "INACTIVE",
  "LOCKED",
  "ARCHIVED",
]);

const invitationKindsByActor = Object.freeze({
  PRINCIPAL: Object.freeze(["SCHOOL_ADMIN", "TEACHER", "STUDENT"]),
  SCHOOL_ADMIN: Object.freeze(["TEACHER", "STUDENT"]),
});

export const getTenantInvitationKinds = (actorKind) =>
  invitationKindsByActor[actorKind] ?? [];

const normalizeOptional = (value, uppercase = false) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim().replace(/\s+/g, " ");
  if (!normalized) return undefined;
  return uppercase ? normalized.toUpperCase() : normalized;
};

const buildProfile = (kind, profile = {}) => {
  const normalized =
    kind === "TEACHER"
      ? {
          employeeNo: normalizeOptional(profile.employeeNo, true),
          title: normalizeOptional(profile.title),
        }
      : kind === "STUDENT"
        ? {
            admissionNo: normalizeOptional(profile.admissionNo, true),
            rollNo: normalizeOptional(profile.rollNo, true),
            guardianName: normalizeOptional(profile.guardianName),
            guardianPhone: normalizeOptional(profile.guardianPhone),
          }
        : {};
  const present = Object.fromEntries(
    Object.entries(normalized).filter(([, value]) => value !== undefined)
  );
  return Object.keys(present).length ? present : undefined;
};

export const buildTenantInvitationPayload = (values) => {
  const profile = buildProfile(values.kind, values.profile);
  return {
    user: {
      fullName: values.fullName.trim().replace(/\s+/g, " "),
      email: values.email.trim().toLowerCase(),
      kind: values.kind,
      ...(profile ? { profile } : {}),
    },
  };
};

export const getTenantInvitationFingerprint = (payload) =>
  JSON.stringify(payload.user);

export const formatTenantUserDate = (value) => {
  if (!value) return "Not yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not yet";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantUserProfileSummary = (user) => {
  const profile = user.profile ?? {};
  if (user.kind === "TEACHER") {
    return [profile.employeeNo, profile.title].filter(Boolean).join(" · ") || "No profile identifiers";
  }
  if (user.kind === "STUDENT") {
    return [profile.admissionNo, profile.studentCode].filter(Boolean).join(" · ") || "EduSphere student ID pending";
  }
  return profile.employeeNo || "Administrative account";
};

export const getTenantDeliveryNotice = (payload) => {
  const state = payload?.credentialDelivery?.state || "PENDING";
  const replay = payload?.idempotentReplay
    ? "The existing invitation was safely replayed. "
    : "";
  if (state === "QUEUED") {
    return {
      title: "User invited",
      message: `${replay}Temporary credentials are queued for email delivery.`,
      variant: "success",
    };
  }
  if (state === "FAILED") {
    return {
      title: "User created; email delivery failed",
      message: `${replay}No password was exposed. Credential delivery needs a backend retry.`,
      variant: "destructive",
    };
  }
  return {
    title: "User invited",
    message: `${replay}Credential email delivery is pending.`,
    variant: "pending",
  };
};

export const normalizeTenantPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const getTenantUsersErrorMessage = (error) =>
  error?.message || error?.error?.message || "School users could not be loaded.";
