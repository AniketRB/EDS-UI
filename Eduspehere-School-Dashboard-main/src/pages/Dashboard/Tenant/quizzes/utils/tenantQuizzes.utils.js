import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";
import {
  tenantQuizFilterSchema,
  tenantQuizFormSchema,
} from "../schemas/tenantQuizzes.schemas.js";

export const tenantQuizLifecycleLabels = Object.freeze({
  DRAFT: "Draft",
  SCHEDULED: "Scheduled",
  ACTIVE: "Active",
  COMPLETED: "Completed",
  ARCHIVED: "Archived",
});

export const tenantQuizFormDefaults = Object.freeze({
  classSectionId: "",
  classSubjectId: "",
  title: "",
  description: "",
  instructions: "",
  availabilityMode: "IMMEDIATE",
  availableFrom: "",
  deadline: "",
  answerKeyUnlockAt: "",
  questions: [
    {
      type: "MULTIPLE_CHOICE",
      text: "",
      imageAssetId: "",
      explanation: "",
      points: 1,
      options: [
        { text: "", imageAssetId: "", isCorrect: true },
        { text: "", imageAssetId: "", isCorrect: false },
      ],
    },
  ],
});

export const newTenantQuizQuestion = () => ({
  type: "MULTIPLE_CHOICE",
  text: "",
  imageAssetId: "",
  explanation: "",
  points: 1,
  options: [
    { text: "", imageAssetId: "", isCorrect: true },
    { text: "", imageAssetId: "", isCorrect: false },
  ],
});

export const getTenantQuizFeature = (context) =>
  context?.features?.find((feature) => feature.key === "quiz.enabled") ?? null;

export const canAccessTenantQuizzes = (context) =>
  context?.user?.kind === "TEACHER" &&
  Array.isArray(context?.permissions) &&
  context.permissions.includes(PERMISSIONS.MANAGE_TENANT_QUIZZES) &&
  getTenantQuizFeature(context)?.enabled === true;

export const buildTenantQuizPayload = (values) => {
  const parsed = tenantQuizFormSchema.parse(values);
  return {
    quiz: {
      classSectionId: parsed.classSectionId,
      classSubjectId: parsed.classSubjectId,
      title: parsed.title,
      ...(parsed.description ? { description: parsed.description } : {}),
      ...(parsed.instructions ? { instructions: parsed.instructions } : {}),
      ...(parsed.availabilityMode === "SCHEDULED"
        ? { availableFrom: new Date(parsed.availableFrom).toISOString() }
        : {}),
      deadline: new Date(parsed.deadline).toISOString(),
      answerKeyUnlockAt: new Date(parsed.answerKeyUnlockAt).toISOString(),
      questions: parsed.questions.map((question) => ({
        type: question.type,
        text: question.text,
        ...(question.imageAssetId
          ? { imageAssetId: question.imageAssetId }
          : {}),
        ...(question.explanation ? { explanation: question.explanation } : {}),
        points: question.points,
        options: question.options.map((option) => ({
          text: option.text,
          ...(option.imageAssetId ? { imageAssetId: option.imageAssetId } : {}),
          isCorrect: option.isCorrect,
        })),
      })),
    },
  };
};

export const toTenantQuizDateTimeInput = (value) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

export const buildTenantQuizEditValues = (data) => {
  const quiz = data?.quiz;
  if (!quiz) return null;
  return {
    classSectionId: quiz.classSection?.id ?? "",
    classSubjectId: quiz.classSubjectId ?? "",
    title: quiz.title ?? "",
    description: quiz.description ?? "",
    instructions: quiz.instructions ?? "",
    availabilityMode:
      quiz.lifecycleState === "ACTIVE"
        ? "IMMEDIATE"
        : quiz.availableFrom
          ? "SCHEDULED"
          : "IMMEDIATE",
    availableFrom: toTenantQuizDateTimeInput(quiz.availableFrom),
    deadline: toTenantQuizDateTimeInput(quiz.deadline),
    answerKeyUnlockAt: toTenantQuizDateTimeInput(quiz.answerKeyUnlockAt),
    questions: (data.questionAnalytics ?? []).map((question) => ({
      type: question.type,
      text: question.text ?? "",
      imageAssetId: question.imageAsset?.id ?? "",
      explanation: question.explanation ?? "",
      points: Number(question.points) || 1,
      options: (question.options ?? []).map((option) => ({
        text: option.text ?? "",
        imageAssetId: option.imageAsset?.id ?? "",
        isCorrect: Boolean(option.isCorrect),
      })),
    })),
  };
};

export const buildTenantQuizUpdatePayload = (values, quiz) => {
  if (quiz?.editPolicy?.mode === "FULL") {
    return {
      update: {
        mode: "FULL",
        expectedUpdatedAt: quiz.updatedAt,
        quiz: buildTenantQuizPayload(values).quiz,
      },
    };
  }
  const parsed = tenantQuizFormSchema.parse(values);
  return {
    update: {
      mode: "ACTIVE_CONFIGURATION",
      expectedUpdatedAt: quiz.updatedAt,
      configuration: {
        title: parsed.title,
        description: parsed.description || null,
        instructions: parsed.instructions || null,
        deadline: new Date(parsed.deadline).toISOString(),
        answerKeyUnlockAt: new Date(parsed.answerKeyUnlockAt).toISOString(),
      },
    },
  };
};

export const buildTenantQuizSearchParams = (filters) => {
  const parsed = tenantQuizFilterSchema.parse({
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

export const normalizeTenantQuizPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantQuizDate = (value, fallback = "Not available") => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const getTenantQuizErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The quiz request could not be completed.";

export const getTenantQuizLifecycleVariant = (state) => {
  if (state === "ACTIVE") return "default";
  if (state === "ARCHIVED") return "outline";
  return "secondary";
};

export const getTenantQuizActionNotice = (action, result) => {
  if (action === "PUBLISH") {
    const scheduled =
      result?.availableFrom && new Date(result.availableFrom) > new Date();
    return {
      title: result?.idempotentReplay
        ? scheduled
          ? "Quiz already scheduled"
          : "Quiz already published"
        : scheduled
          ? "Quiz scheduled"
          : "Quiz published",
      message: scheduled
        ? `The quiz will become available ${formatTenantQuizDate(
            result.availableFrom,
          )}.`
        : "The quiz is now available to students in its mapped class.",
    };
  }
  if (action === "ARCHIVE") {
    return {
      title: result?.idempotentReplay
        ? "Quiz already archived"
        : "Quiz archived",
      message:
        "The record remains in history and is no longer visible to students.",
    };
  }
  return {
    title: result?.idempotentReplay ? "Reminder already sent" : "Reminder sent",
    message: `${Number(result?.recipientCount ?? 0)} current non-attempter${
      Number(result?.recipientCount ?? 0) === 1 ? "" : "s"
    } ${result?.idempotentReplay ? "were already included" : "were notified"}.`,
  };
};
