export const DEMO_DATASET_VERSION = "F5-2026.07-v1";
export const DEMO_RESET_CONFIRMATION = "RESET_DEMO_DATASET";

export const DEMO_DATASET_SUMMARY = Object.freeze({
  principalAccounts: 1,
  teachers: 4,
  currentClasses: 4,
  students: 80,
  quizzes: 8,
  teacherNotices: 8,
  weeks: 2,
});

export const isDemoSchool = (school) => school?.isDemo === true;

export const getDemoSchoolFingerprint = (action, schoolId = "new") =>
  `demo-school:${action}:${schoolId}:${DEMO_DATASET_VERSION}`;

export const buildDemoResetPayload = () => ({
  confirmation: DEMO_RESET_CONFIRMATION,
});

const projectSchool = (school) => {
  if (!school || typeof school !== "object") return null;

  return {
    id: school.id ?? school.schoolId ?? null,
    name: school.name ?? "Managed demo school",
    code: school.code ?? null,
    slug: school.slug ?? null,
    status: school.status ?? null,
    isDemo: school.isDemo === true,
    demoDatasetVersion: school.demoDatasetVersion ?? null,
    demoProvisionedAt: school.demoProvisionedAt ?? null,
  };
};

export const projectDemoSchoolResult = (response) => {
  const payload = response?.data ?? response ?? {};
  const delivery = payload.credentialDelivery ?? {};
  const dataset = payload.dataset ?? {};

  return {
    school: projectSchool(payload.school),
    operation: payload.operation === "RESET" ? "RESET" : "CREATE",
    datasetVersion:
      payload.datasetVersion ??
      payload.school?.demoDatasetVersion ??
      DEMO_DATASET_VERSION,
    dataset: Object.fromEntries(
      Object.keys(DEMO_DATASET_SUMMARY).map((key) => [
        key,
        Number.isFinite(Number(dataset[key]))
          ? Number(dataset[key])
          : DEMO_DATASET_SUMMARY[key],
      ])
    ),
    credentialDelivery: {
      channel: "EMAIL",
      state: ["QUEUED", "PENDING", "FAILED"].includes(delivery.state)
        ? delivery.state
        : "PENDING",
      recipient: "SYSTEM_ADMIN_EMAIL",
    },
    idempotentReplay: payload.idempotentReplay === true,
  };
};

export const getDemoCredentialDeliveryNotice = (result) => {
  const state = result?.credentialDelivery?.state ?? "PENDING";
  const operation = result?.operation === "RESET" ? "reset" : "created";
  const replayPrefix = result?.idempotentReplay
    ? "The completed request was safely replayed. "
    : "";

  if (state === "QUEUED") {
    return {
      state,
      variant: "success",
      title: `Demo school ${operation}`,
      message: `${replayPrefix}Principal sign-in credentials were queued to your SystemAdmin email. No password is displayed here.`,
    };
  }

  if (state === "FAILED") {
    return {
      state,
      variant: "destructive",
      title: `Demo school ${operation}; credential email failed`,
      message: `${replayPrefix}The tenant is ready, but the Principal credential email was not queued. No password was exposed.`,
    };
  }

  return {
    state: "PENDING",
    variant: "pending",
    title: `Demo school ${operation}`,
    message: `${replayPrefix}Principal credential email delivery is pending. No password is displayed here.`,
  };
};

export const formatDemoProvisionedAt = (value) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};
