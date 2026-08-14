import { z } from "zod";

const uuid = z.string().uuid();
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "Choose a real calendar date.");
const classSectionFilter = z.union([z.literal(""), uuid]);
const selectionToken = z.string().regex(/^[a-f0-9]{64}$/);

export const tenantSparkModerationStatuses = Object.freeze([
  "ALL",
  "PENDING",
  "APPROVED",
  "SKIPPED",
  "SELECTED_FOR_WALL",
]);

export const tenantSparkActivityStatuses = Object.freeze([
  ...tenantSparkModerationStatuses,
  "ARCHIVED",
]);

export const tenantSparkModerationActions = Object.freeze([
  "NOMINATE",
  "APPROVE",
  "SKIP",
]);

export const tenantSparkPromptSchema = z
  .object({
    audienceScope: z.enum(["GLOBAL", "CLASSES"]),
    classSectionIds: z.array(uuid).max(50),
    type: z.enum(["TEXT", "MCQ", "IMAGE"]),
    promptText: z.string().trim().min(10).max(1000),
    imageAssetId: z.union([z.literal(""), uuid]),
    options: z
      .array(
        z
          .object({
            id: z
              .string()
              .min(1)
              .max(64)
              .regex(/^[A-Za-z0-9_-]+$/),
            text: z.string().trim().max(300),
            imageAssetId: z.union([z.literal(""), uuid]),
          })
          .strict(),
      )
      .max(8),
    promptDate: isoDate,
  })
  .strict()
  .superRefine((value, context) => {
    if (
      value.audienceScope === "CLASSES" &&
      value.classSectionIds.length === 0
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["classSectionIds"],
        message: "Select at least one class.",
      });
    }
    if (value.type === "TEXT" && (value.imageAssetId || value.options.length)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["type"],
        message: "Plain-text Sparks cannot include images or options.",
      });
    }
    if (value.type === "MCQ" && value.options.length < 2) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message: "Add at least two MCQ options.",
      });
    }
    if (value.type === "IMAGE" && !value.imageAssetId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["imageAssetId"],
        message: "Choose an image from your Media Vault.",
      });
    }
    if (
      new Set(value.options.map(({ id }) => id)).size !== value.options.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message: "Each option must have a unique ID.",
      });
    }
    value.options.forEach((option, index) => {
      if (!option.text && !option.imageAssetId) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["options", index],
          message: "Each option needs text, an image, or both.",
        });
      }
    });
  });

export const tenantSparkPromptFiltersSchema = z
  .object({
    from: isoDate,
    to: isoDate,
    classSectionId: classSectionFilter,
  })
  .strict()
  .refine((value) => value.from <= value.to, {
    path: ["to"],
    message: "End date must be on or after start date.",
  });

export const tenantSparkModerationFiltersSchema = z
  .object({
    status: z.enum(tenantSparkModerationStatuses),
    classSectionId: classSectionFilter,
  })
  .strict();

export const tenantSparkActivityFiltersSchema = z
  .object({
    status: z.enum(tenantSparkActivityStatuses),
    classSectionId: classSectionFilter,
  })
  .strict();

export const tenantSparkModerationSchema = z
  .object({ action: z.enum(tenantSparkModerationActions) })
  .strict();

export const tenantSparkWallQuerySchema = z
  .object({ classSectionId: uuid, weekStart: isoDate })
  .strict()
  .refine(
    (value) => new Date(`${value.weekStart}T00:00:00.000Z`).getUTCDay() === 1,
    { path: ["weekStart"], message: "Week start must be a Monday." },
  );

export const tenantSparkWallSelectionSchema = z
  .object({
    classSectionId: uuid,
    weekStart: isoDate,
    selectionTokens: z
      .array(selectionToken)
      .min(1, "Select at least one anonymous response.")
      .max(3, "Select no more than three anonymous responses.")
      .refine((values) => new Set(values).size === values.length, {
        message: "Each anonymous response may be selected once.",
      }),
  })
  .strict()
  .refine(
    (value) => new Date(`${value.weekStart}T00:00:00.000Z`).getUTCDay() === 1,
    { path: ["weekStart"], message: "Week start must be a Monday." },
  );
