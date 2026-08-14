import { z } from "zod";

const uuid = z.string().uuid();
const optionalUuid = z.union([z.literal(""), uuid]);
const optionalDateTime = z
  .string()
  .trim()
  .refine((value) => !value || !Number.isNaN(new Date(value).getTime()), {
    message: "Choose a valid date and time.",
  });

export const tenantWallContentTypes = Object.freeze([
  "SPARK_PICK",
  "ECHO_HIGHLIGHT",
  "ASK_A_RESPONSE",
  "ADMIN_POST",
  "TEACHER_POST",
  "PHOTO_GALLERY",
  "ACHIEVEMENT",
]);

export const tenantWallStatuses = Object.freeze([
  "ALL",
  "PENDING_REVIEW",
  "REQUESTED_CHANGES",
  "DECLINED",
  "PUBLISHED",
  "ARCHIVED",
]);

export const tenantWallSourceTypes = Object.freeze([
  "SPARK_PICK",
  "ECHO_HIGHLIGHT",
  "ASK_A_RESPONSE",
  "ACHIEVEMENT",
]);

export const tenantWallMediaSchema = z
  .object({
    assetId: uuid,
    url: z.string().url().optional(),
    alt: z.string().trim().min(1).max(300),
  })
  .strict();

export const tenantWallPostSchema = z
  .object({
    scope: z.enum(["CLASS", "SCHOOL"]),
    contentType: z.enum(tenantWallContentTypes),
    title: z.string().trim().max(180),
    body: z.string().trim().max(5000),
    media: z.array(tenantWallMediaSchema).max(4),
    sourceId: optionalUuid,
    studentUserIds: z
      .array(uuid)
      .max(20)
      .refine((values) => new Set(values).size === values.length, {
        message: "Each student may be selected once.",
      }),
    classSectionId: optionalUuid,
    sourceWeekStart: z.string().trim(),
    pinExpiry: optionalDateTime,
  })
  .strict()
  .superRefine((values, context) => {
    if (values.scope === "CLASS" && !values.classSectionId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["classSectionId"],
        message: "Select an associated class.",
      });
    }
    if (!values.title && !values.body && values.media.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["body"],
        message: "Add a thought, caption, description, or image.",
      });
    }
    const sourceBacked = tenantWallSourceTypes.includes(values.contentType);
    if (sourceBacked && !values.sourceId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sourceId"],
        message: "Select a canonical source record.",
      });
    }
    if (!sourceBacked && values.sourceId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sourceId"],
        message: "This post type does not accept a source record.",
      });
    }
    if (sourceBacked && values.studentUserIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["studentUserIds"],
        message:
          "Source-backed posts derive featured students from the source.",
      });
    }
    if (values.contentType === "PHOTO_GALLERY" && values.media.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["media"],
        message: "Choose at least one image from your Media Vault.",
      });
    }
    if (values.pinExpiry && new Date(values.pinExpiry) <= new Date()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pinExpiry"],
        message: "Pin expiry must be in the future.",
      });
    }
  });

export const tenantWallRevisionSchema = z
  .object({
    title: z.string().trim().max(180),
    body: z.string().trim().max(5000),
    media: z.array(tenantWallMediaSchema).max(4),
  })
  .strict();

export const tenantWallReviewSchema = z
  .object({
    action: z.enum(["APPROVE", "REQUEST_CHANGES", "DECLINE"]),
    note: z.string().trim().max(1000),
  })
  .strict()
  .superRefine((values, context) => {
    if (values.action !== "APPROVE" && values.note.length < 2) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["note"],
        message: "Add a review note of at least two characters.",
      });
    }
  });

export const tenantWallConsentSchema = z
  .object({
    studentUserId: uuid,
    guardianName: z.string().trim().min(2).max(160),
    evidenceAssetId: z.union([z.literal(""), uuid]),
    grantedAt: optionalDateTime.refine(Boolean, "Grant date is required."),
    expiresAt: optionalDateTime,
  })
  .strict()
  .superRefine((values, context) => {
    const grantedAt = new Date(values.grantedAt);
    if (grantedAt > new Date()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["grantedAt"],
        message: "Consent grant time cannot be in the future.",
      });
    }
    if (values.expiresAt) {
      const expiresAt = new Date(values.expiresAt);
      if (expiresAt <= grantedAt || expiresAt <= new Date()) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["expiresAt"],
          message:
            "Consent expiry must be after the grant time and in the future.",
        });
      }
    }
  });

export const tenantWallPostFiltersSchema = z
  .object({
    status: z.enum(tenantWallStatuses),
    scope: z.enum(["ALL", "CLASS", "SCHOOL"]),
    classSectionId: optionalUuid,
    contentType: z.union([z.literal(""), z.enum(tenantWallContentTypes)]),
  })
  .strict();

export const tenantWallConsentFiltersSchema = z
  .object({
    currentOnly: z.boolean(),
    studentUserId: optionalUuid,
  })
  .strict();
