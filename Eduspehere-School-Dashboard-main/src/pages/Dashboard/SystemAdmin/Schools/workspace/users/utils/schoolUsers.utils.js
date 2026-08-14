export const schoolUserKindLabels = {
  PRINCIPAL: "Principal",
  SCHOOL_ADMIN: "School Admin",
};

export const schoolUserDirectoryKinds = Object.freeze([
  "PRINCIPAL",
  "SCHOOL_ADMIN",
  "TEACHER",
  "STUDENT",
]);

export const schoolUserDirectoryCopy = Object.freeze({
  PRINCIPAL: {
    tab: "Principals",
    title: "School principals",
    description: "School leadership with the highest tenant authority.",
    empty: "No principal found",
  },
  SCHOOL_ADMIN: {
    tab: "School admins",
    title: "School administration",
    description: "Administrators responsible for setup and daily operations.",
    empty: "No school admins found",
  },
  TEACHER: {
    tab: "Teachers",
    title: "Teaching team",
    description:
      "Faculty accounts created and managed inside the school workspace.",
    empty: "No teachers found",
  },
  STUDENT: {
    tab: "Students",
    title: "Student roster",
    description:
      "Student identities connected to the school's academic structure.",
    empty: "No students found",
  },
});

export const normalizeSchoolUserDirectoryKind = (value) =>
  schoolUserDirectoryKinds.includes(value) ? value : "PRINCIPAL";

export const getSchoolUserInitials = (fullName) => {
  const parts = String(fullName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "?";
  return `${parts[0][0] || ""}${parts.length > 1 ? parts.at(-1)[0] || "" : ""}`.toUpperCase();
};

export const schoolUserStatuses = [
  "INVITED",
  "ACTIVE",
  "INACTIVE",
  "LOCKED",
  "ARCHIVED",
];

export const formatSchoolUserDate = (value) => {
  if (!value) return "Not yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not yet";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getCredentialDeliveryNotice = (payload) => {
  const state = payload?.credentialDelivery?.state || "PENDING";
  const replayPrefix = payload?.idempotentReplay
    ? "The existing invitation was safely replayed. "
    : "";

  if (state === "QUEUED") {
    return {
      state,
      title: "User invited",
      message: `${replayPrefix}Temporary credentials are queued for email delivery.`,
      variant: "success",
    };
  }

  if (state === "FAILED") {
    return {
      state,
      title: "User created; email delivery failed",
      message: `${replayPrefix}No password was exposed. Credential delivery needs a backend retry before the user can sign in.`,
      variant: "destructive",
    };
  }

  return {
    state: "PENDING",
    title: "User invited",
    message: `${replayPrefix}Credential email delivery is pending and will continue through the delivery queue.`,
    variant: "pending",
  };
};
