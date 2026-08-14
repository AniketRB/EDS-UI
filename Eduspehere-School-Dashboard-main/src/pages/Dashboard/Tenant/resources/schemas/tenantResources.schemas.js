import { z } from "zod";

const uuid = z.string().uuid();
const optionalUuid = z.union([z.literal(""), uuid]);
const hasHttpProtocol = (value) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};
const optionalUrl = z.union([
  z.literal(""),
  z
    .string()
    .url()
    .max(2000)
    .refine(hasHttpProtocol, {
      message: "Enter a valid http:// or https:// URL.",
    }),
]);

export const tenantResourceTypes = Object.freeze([
  "NOTE",
  "HOMEWORK",
  "LINK",
  "VIDEO",
  "FILE",
  "REFLECTION",
  "OPINION",
  "OBSERVATION",
  "POLL",
  "SURVEY",
]);
export const tenantCreatableResourceTypes = Object.freeze([
  "NOTE",
  "HOMEWORK",
  "REFLECTION",
  "OPINION",
  "OBSERVATION",
  "POLL",
  "SURVEY",
]);
export const tenantResponseActivityTypes = Object.freeze([
  "HOMEWORK",
  "REFLECTION",
  "OPINION",
  "OBSERVATION",
  "POLL",
  "SURVEY",
]);

export const tenantResourceTargets = Object.freeze([
  "WHOLE_CLASS",
  "INDIVIDUAL_STUDENTS",
  "ALL_MY_CLASSES",
]);

export const tenantResourceFormSchema = z
  .object({
    type: z.enum(tenantCreatableResourceTypes),
    targetType: z.enum(tenantResourceTargets),
    classSectionId: optionalUuid,
    classSubjectId: optionalUuid,
    studentUserIds: z
      .array(uuid)
      .max(250)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Each student can be selected only once.",
      }),
    title: z.string().trim().min(2).max(180),
    body: z.string().trim().max(10000),
    pollOptionsText: z.string().max(1610).default(""),
    attachmentAssetId: optionalUuid,
    externalUrl: optionalUrl,
    deadline: z.string(),
  })
  .strict()
  .superRefine((values, context) => {
    if (
      !values.body &&
      !values.attachmentAssetId &&
      !values.externalUrl &&
      values.type !== "POLL"
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Add body text, an allowed link, or a Media Vault attachment.",
        path: ["body"],
      });
    }
    const pollOptions = values.pollOptionsText
      .split("\n")
      .map((option) => option.trim())
      .filter(Boolean);
    if (values.type === "POLL") {
      if (pollOptions.length < 2 || pollOptions.length > 10) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Add between 2 and 10 poll options, one per line.",
          path: ["pollOptionsText"],
        });
      } else if (pollOptions.some((option) => option.length > 160)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Each poll option must be 160 characters or fewer.",
          path: ["pollOptionsText"],
        });
      } else if (
        new Set(pollOptions.map((option) => option.toLocaleLowerCase()))
          .size !== pollOptions.length
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Poll options must be unique.",
          path: ["pollOptionsText"],
        });
      }
    } else if (pollOptions.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Poll options are available only for Poll activities.",
        path: ["pollOptionsText"],
      });
    }
    if (values.externalUrl && !["LINK", "VIDEO"].includes(values.type)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "External links are available only for Link or Video activities.",
        path: ["externalUrl"],
      });
    }
    if (values.externalUrl && values.attachmentAssetId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Choose either an external link or a Media Vault attachment.",
        path: ["externalUrl"],
      });
    }
    if (
      ["WHOLE_CLASS", "INDIVIDUAL_STUDENTS"].includes(values.targetType) &&
      !values.classSectionId
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select a mapped class.",
        path: ["classSectionId"],
      });
    }
    if (
      values.targetType === "ALL_MY_CLASSES" &&
      (values.classSectionId || values.classSubjectId)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "All mapped classes cannot be combined with one class.",
        path: ["classSectionId"],
      });
    }
    if (
      values.targetType === "INDIVIDUAL_STUDENTS" &&
      values.studentUserIds.length === 0
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select at least one student.",
        path: ["studentUserIds"],
      });
    }
    if (
      values.targetType !== "INDIVIDUAL_STUDENTS" &&
      values.studentUserIds.length > 0
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Individual students are valid only for that audience type.",
        path: ["studentUserIds"],
      });
    }
    if (tenantResponseActivityTypes.includes(values.type)) {
      const deadline = new Date(values.deadline);
      if (!values.deadline || Number.isNaN(deadline.getTime())) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "This learning activity requires a deadline.",
          path: ["deadline"],
        });
      } else if (deadline <= new Date()) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "The learning activity deadline must be in the future.",
          path: ["deadline"],
        });
      }
    } else if (values.deadline) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Only response-based learning activities accept a deadline.",
        path: ["deadline"],
      });
    }
  });

export const tenantHomeworkReviewSchema = z
  .object({ feedback: z.string().trim().max(4000) })
  .strict();

export const tenantResourceFilterSchema = z
  .object({
    type: z.enum(["ALL", ...tenantResourceTypes]),
    state: z.enum(["ACTIVE", "ARCHIVED", "ALL"]),
  })
  .strict();
