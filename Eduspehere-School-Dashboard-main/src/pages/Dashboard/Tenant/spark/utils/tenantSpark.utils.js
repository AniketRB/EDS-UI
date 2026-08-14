import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";
import {
  tenantSparkActivityFiltersSchema,
  tenantSparkModerationFiltersSchema,
  tenantSparkModerationSchema,
  tenantSparkPromptFiltersSchema,
  tenantSparkPromptSchema,
  tenantSparkWallQuerySchema,
  tenantSparkWallSelectionSchema,
} from "../schemas/tenantSpark.schemas.js";

const allowedStaffKinds = new Set(["TEACHER", "PRINCIPAL", "SCHOOL_ADMIN"]);
const allowedActions = new Set(["NOMINATE", "APPROVE", "SKIP"]);
const tokenPattern = /^[a-f0-9]{64}$/;

export const tenantSparkStatusLabels = Object.freeze({
  PENDING: "Awaiting Class Teacher review",
  APPROVED: "Included for weekly selection",
  SKIPPED: "Held outside this selection cycle",
  SELECTED_FOR_WALL: "Locked weekly selection",
  ARCHIVED: "Archived",
});

export const tenantSparkActionLabels = Object.freeze({
  NOMINATE: "Nominate for Class Teacher review",
  APPROVE: "Include for weekly selection",
  SKIP: "Hold from weekly selection",
});

const pad = (value) => String(value).padStart(2, "0");

export const toTenantSparkIsoDate = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const addTenantSparkDays = (isoDate, days) => {
  const date = new Date(`${isoDate}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toTenantSparkIsoDate(date);
};

export const getTenantSparkMonday = (value = new Date()) => {
  const date =
    value instanceof Date ? new Date(value) : new Date(`${value}T12:00:00`);
  const day = date.getDay();
  date.setDate(date.getDate() + (day === 0 ? -6 : 1 - day));
  return toTenantSparkIsoDate(date);
};

export const getTenantSparkPromptDefaults = (now = new Date()) => ({
  audienceScope: "GLOBAL",
  classSectionIds: [],
  type: "TEXT",
  promptText: "",
  imageAssetId: "",
  options: [],
  promptDate: addTenantSparkDays(toTenantSparkIsoDate(now), 1),
});

export const getTenantSparkPromptFilterDefaults = (now = new Date()) => {
  const from = getTenantSparkMonday(now);
  return {
    page: 1,
    limit: 20,
    from,
    to: addTenantSparkDays(from, 20),
    classSectionId: "",
  };
};

export const getTenantSparkModerationFilterDefaults = () => ({
  page: 1,
  limit: 20,
  status: "PENDING",
  classSectionId: "",
});

export const getTenantSparkWallDefaults = (classes, now = new Date()) => ({
  classSectionId: classes[0]?.id ?? "",
  weekStart: getTenantSparkMonday(now),
  selectionTokens: [],
});

export const getTenantSparkFeature = (context, key) =>
  context?.features?.find((feature) => feature.key === key) ?? null;

export const hasTenantSparkAuthority = (context) =>
  allowedStaffKinds.has(context?.user?.kind) &&
  Array.isArray(context?.permissions) &&
  context.permissions.includes(PERMISSIONS.MODERATE_TENANT_SPARK) &&
  getTenantSparkFeature(context, "spark.enabled")?.enabled === true;

export const isTenantSparkAdmin = (context) =>
  hasTenantSparkAuthority(context) &&
  ["PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind);

export const isTenantSparkTeacher = (context) =>
  hasTenantSparkAuthority(context) && context?.user?.kind === "TEACHER";

export const getTenantSparkClassTeacherClasses = (classes = []) =>
  classes.filter(
    (classSection) =>
      Array.isArray(classSection.roles) &&
      classSection.roles.includes("CLASS_TEACHER"),
  );

export const getTenantSparkMappedClasses = (classes = []) =>
  classes.filter((classSection) => {
    const roles = Array.isArray(classSection.roles) ? classSection.roles : [];
    if (roles.includes("CLASS_TEACHER") || roles.includes("SUBJECT_TEACHER")) {
      return true;
    }
    return (
      roles.length === 0 &&
      Array.isArray(classSection.subjects) &&
      classSection.subjects.length > 0
    );
  });

export const canEnterTenantSpark = (
  context,
  mappedClasses,
  teachingResolved,
) => {
  if (isTenantSparkAdmin(context)) return true;
  return (
    isTenantSparkTeacher(context) &&
    teachingResolved &&
    mappedClasses.length > 0
  );
};

export const canAuthorTenantSparkPrompt = (context, mappedClasses) =>
  isTenantSparkAdmin(context) ||
  (isTenantSparkTeacher(context) &&
    getTenantSparkFeature(context, "spark.perClass")?.enabled === true &&
    mappedClasses.length > 0);

export const canModerateTenantSpark = (context, mappedClasses) =>
  isTenantSparkTeacher(context) && mappedClasses.length > 0;

export const canSelectTenantSparkWall = (context, classTeacherClasses) =>
  isTenantSparkTeacher(context) &&
  getTenantSparkFeature(context, "classWall.enabled")?.enabled === true &&
  classTeacherClasses.length > 0;

export const canScanTenantSparkFallbacks = (context) =>
  isTenantSparkAdmin(context);

export const buildTenantSparkPromptPayload = (values, { teacher }) => {
  const parsed = tenantSparkPromptSchema.parse(values);
  if (teacher && parsed.audienceScope !== "CLASSES") {
    throw new Error("Teachers must select associated classes.");
  }
  return {
    prompt: {
      audience:
        parsed.audienceScope === "GLOBAL"
          ? { scope: "GLOBAL" }
          : {
              scope: "CLASSES",
              classSectionIds: parsed.classSectionIds,
            },
      type: parsed.type,
      promptText: parsed.promptText,
      ...(parsed.imageAssetId ? { imageAssetId: parsed.imageAssetId } : {}),
      ...(parsed.options.length
        ? {
            options: parsed.options.map((option) => ({
              id: option.id,
              ...(option.text ? { text: option.text } : {}),
              ...(option.imageAssetId
                ? { imageAssetId: option.imageAssetId }
                : {}),
            })),
          }
        : {}),
      promptDate: parsed.promptDate,
    },
  };
};

export const getTenantSparkPromptFingerprint = (payload) =>
  JSON.stringify(payload.prompt);

export const buildTenantSparkPromptSearchParams = (filters) => {
  const parsed = tenantSparkPromptFiltersSchema.parse({
    from: filters.from,
    to: filters.to,
    classSectionId: filters.classSectionId,
  });
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    from: parsed.from,
    to: parsed.to,
  });
  if (parsed.classSectionId)
    params.set("classSectionId", parsed.classSectionId);
  return params.toString();
};

export const buildTenantSparkModerationSearchParams = (filters) => {
  const parsed = tenantSparkModerationFiltersSchema.parse({
    status: filters.status,
    classSectionId: filters.classSectionId,
  });
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    status: parsed.status,
  });
  if (parsed.classSectionId)
    params.set("classSectionId", parsed.classSectionId);
  return params.toString();
};

export const buildTenantSparkActivitySearchParams = (filters) => {
  const parsed = tenantSparkActivityFiltersSchema.parse({
    status: filters.status,
    classSectionId: filters.classSectionId,
  });
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    status: parsed.status,
  });
  if (parsed.classSectionId)
    params.set("classSectionId", parsed.classSectionId);
  return params.toString();
};

export const buildTenantSparkModerationPayload = (values) => {
  const parsed = tenantSparkModerationSchema.parse(values);
  return { moderation: { action: parsed.action } };
};

export const buildTenantSparkWallSearchParams = (filters) => {
  const parsed = tenantSparkWallQuerySchema.parse(filters);
  return new URLSearchParams(parsed).toString();
};

export const buildTenantSparkWallSelectionPayload = (values) => {
  const parsed = tenantSparkWallSelectionSchema.parse(values);
  return {
    selection: {
      classSectionId: parsed.classSectionId,
      weekStart: parsed.weekStart,
      selectionTokens: parsed.selectionTokens,
    },
  };
};

export const projectTenantSparkPrompt = (prompt) => ({
  id: prompt?.id,
  promptText: String(prompt?.promptText ?? ""),
  promptDate: String(prompt?.promptDate ?? "").slice(0, 10),
  launchAt: prompt?.launchAt ?? null,
  deadlineAt: prompt?.deadlineAt ?? null,
  status: prompt?.status ?? "UNKNOWN",
  availability: prompt?.availability ?? "UNKNOWN",
  createdAt: prompt?.createdAt ?? null,
  classSection: prompt?.classSection
    ? {
        id: prompt.classSection.id,
        displayName: prompt.classSection.displayName,
      }
    : null,
  creator: prompt?.creator
    ? {
        userId: prompt.creator.id,
        fullName: prompt.creator.fullName,
        kind: prompt.creator.kind,
      }
    : null,
  responseCount: Number(prompt?._count?.responses ?? 0),
  type: prompt?.type ?? "TEXT",
  imageUrl: prompt?.imageUrl ?? null,
  options: Array.isArray(prompt?.options) ? prompt.options : [],
  audience:
    prompt?.audience?.scope === "CLASSES"
      ? {
          scope: "CLASSES",
          classSectionIds: Array.isArray(prompt.audience.classSectionIds)
            ? prompt.audience.classSectionIds
            : [],
          classes: Array.isArray(prompt.audience.classes)
            ? prompt.audience.classes
            : [],
        }
      : { scope: "GLOBAL", classSectionIds: [], classes: [] },
});

export const projectTenantSparkActivity = (activity) => ({
  prompt: projectTenantSparkPrompt(activity?.prompt),
  scope: {
    classSectionIds: Array.isArray(activity?.scope?.classSectionIds)
      ? activity.scope.classSectionIds
      : [],
    classes: Array.isArray(activity?.scope?.classes)
      ? activity.scope.classes.map((item) => ({
          id: item?.id,
          displayName: String(item?.displayName ?? "Class"),
        }))
      : [],
    visibility: activity?.scope?.visibility ?? "UNKNOWN",
  },
  summary: {
    eligible: Number(activity?.summary?.eligible ?? 0),
    responded: Number(activity?.summary?.responded ?? 0),
    notResponded: Number(activity?.summary?.notResponded ?? 0),
    responseRate: Number(activity?.summary?.responseRate ?? 0),
    statuses: activity?.summary?.statuses ?? {},
  },
  optionDistribution: Array.isArray(activity?.optionDistribution)
    ? activity.optionDistribution
    : [],
  respondents: Array.isArray(activity?.respondents)
    ? activity.respondents.map((respondent) => ({
        id: respondent?.id,
        student: {
          userId: respondent?.student?.userId ?? null,
          kind: "STUDENT",
          fullName: String(
            respondent?.student?.fullName ?? respondent?.studentName ?? "Student",
          ),
        },
        admissionNo: respondent?.admissionNo ?? null,
        classSection: respondent?.classSection
          ? {
              id: respondent.classSection.id,
              displayName: String(
                respondent.classSection.displayName ?? "Class",
              ),
            }
          : null,
        submittedAt: respondent?.submittedAt ?? null,
        status: respondent?.status ?? "UNKNOWN",
        selectedForWall: Boolean(respondent?.selectedForWall),
        response: {
          text: String(respondent?.response?.text ?? ""),
          selectedOption: respondent?.response?.selectedOption
            ? {
                id: respondent.response.selectedOption.id,
                text: respondent.response.selectedOption.text ?? null,
                imageUrl: respondent.response.selectedOption.imageUrl ?? null,
              }
            : null,
        },
      }))
    : [],
  pagination: {
    page: Number(activity?.pagination?.page ?? 1),
    limit: Number(activity?.pagination?.limit ?? 20),
    total: Number(activity?.pagination?.total ?? 0),
    totalPages: Math.max(1, Number(activity?.pagination?.totalPages ?? 1)),
    hasNext: Boolean(activity?.pagination?.hasNext),
    hasPrevious: Boolean(activity?.pagination?.hasPrevious),
  },
});

export const projectTenantSparkModerationItem = (response) => ({
  id: response?.id,
  text: String(response?.responseText ?? response?.text ?? ""),
  autoTag: response?.autoTag ?? "Unclassified",
  status: response?.status ?? "UNKNOWN",
  selectedForWall: Boolean(response?.selectedForWall),
  nominated: Boolean(response?.nominatedAt),
  submittedAt: response?.submittedAt ?? null,
  moderatedAt: response?.moderatedAt ?? null,
  allowedActions: Array.isArray(response?.allowedActions)
    ? response.allowedActions.filter((action) => allowedActions.has(action))
    : [],
  prompt: {
    text: String(response?.prompt?.promptText ?? ""),
    date: String(response?.prompt?.promptDate ?? "").slice(0, 10),
  },
  classSection: response?.classSection
    ? {
        id: response.classSection.id,
        displayName: response.classSection.displayName,
      }
    : null,
  student: {
    userId: response?.student?.userId ?? null,
    kind: "STUDENT",
    fullName: response?.student?.user?.fullName || "School student",
    admissionNo: response?.student?.admissionNo ?? null,
  },
  nominator: response?.nominator ?? null,
  moderator: response?.moderator ?? null,
});

export const projectTenantSparkBlindCandidate = (candidate) => {
  if (
    !tokenPattern.test(String(candidate?.selectionToken ?? "")) ||
    typeof candidate?.text !== "string"
  ) {
    return null;
  }
  return {
    selectionToken: candidate.selectionToken,
    text: candidate.text,
    autoTag: candidate.autoTag ?? "Unclassified",
    submittedAt: candidate.submittedAt ?? null,
    characterCount: Number(candidate.characterCount ?? candidate.text.length),
    nominated: Boolean(candidate.nominated),
  };
};

const projectRevealedResponse = (response) => ({
  text: String(response?.text ?? response?.responseText ?? ""),
  autoTag: response?.autoTag ?? "Unclassified",
  submittedAt: response?.submittedAt ?? null,
  nominated: Boolean(response?.nominated),
  student: {
    userId: response?.student?.userId ?? null,
    kind: "STUDENT",
    fullName: response?.student?.fullName || "School student",
    avatarUrl: response?.student?.avatarUrl ?? null,
  },
});

export const projectTenantSparkWallSelection = (selection) => {
  if (!selection) return null;
  const revealed = Boolean(
    selection.namesRevealed === true && selection.lockedAt,
  );
  return {
    id: selection.id,
    classSectionId: selection.classSectionId,
    weekStart: String(selection.weekStart ?? "").slice(0, 10),
    selectionTokens: revealed
      ? []
      : (selection.selectionTokens ?? []).filter((token) =>
          tokenPattern.test(token),
        ),
    namesRevealed: revealed,
    autoFeatured: Boolean(selection.autoFeatured),
    lockedAt: selection.lockedAt ?? null,
    responses: revealed
      ? (Array.isArray(selection.responses) ? selection.responses : []).map(
          projectRevealedResponse,
        )
      : [],
  };
};

export const projectTenantSparkWallPayload = (payload) => {
  const selection = projectTenantSparkWallSelection(payload?.selection);
  return {
    candidates:
      selection?.namesRevealed === true
        ? []
        : (Array.isArray(payload?.candidates) ? payload.candidates : [])
            .map(projectTenantSparkBlindCandidate)
            .filter(Boolean),
    selection,
    namesHidden: selection?.namesRevealed ? false : true,
  };
};

export const normalizeTenantSparkPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantSparkDateTime = (
  value,
  fallback = "Not available",
) => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantSparkErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The Spark request could not be completed.";

export const getTenantSparkPromptNotice = (result) => ({
  title: result?.idempotentReplay
    ? "Spark prompt already scheduled"
    : "Spark prompt scheduled",
  message:
    "The prompt is stored for the selected date and audience. This action does not score a student response.",
});

export const getTenantSparkModerationNotice = (action, result) => ({
  title: result?.idempotentReplay
    ? "Spark decision already saved"
    : action === "NOMINATE"
      ? "Response nominated"
      : action === "APPROVE"
        ? "Response included for selection"
        : "Response held from selection",
  message:
    action === "NOMINATE"
      ? "The current Class Teacher can consider the unchanged response within the mapped-class workflow."
      : "The bounded moderation state was saved without editing or deleting the response.",
});

export const getTenantSparkSelectionNotice = (result) => ({
  title: result?.idempotentReplay
    ? "Weekly selection already locked"
    : "Weekly selection locked",
  message:
    "Selected names are now visible to the Class Teacher. The later consent workflow remains separate.",
});

export const getTenantSparkFallbackNotice = (result) => ({
  title: "Fallback scan completed",
  message: `${Number(result?.examinedGroupCount ?? 0)} eligible class-week groups were examined; ${Number(result?.createdCount ?? 0)} locked fallback selections were created and ${Number(result?.skippedCount ?? 0)} existing groups were skipped.`,
});
