import { z } from "zod";

const uuid = z.string().uuid();

export const tenantEchoModerationActions = Object.freeze([
  "PROMOTE_TO_WALL",
  "ARCHIVE",
]);

export const tenantEchoArchiveReasons = Object.freeze([
  "NOT_SUITABLE",
  "NEEDS_SUPPORT",
  "DUPLICATE",
  "OTHER",
]);

export const tenantEchoModerationSchema = z
  .object({
    action: z.enum(tenantEchoModerationActions),
    reason: z.enum(tenantEchoArchiveReasons).optional(),
    remark: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.action !== "ARCHIVE") return;
    if (!value.reason) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "Choose a discard reason.",
      });
    }
    if (!value.remark || value.remark.trim().length < 3) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["remark"],
        message: "Add a private remark of at least 3 characters.",
      });
    }
  });

export const tenantEchoModerationFilterSchema = z
  .object({
    state: z.enum(["PENDING", "ALL"]),
    classSectionId: z.union([z.literal(""), uuid]),
    overdueOnly: z.boolean(),
  })
  .strict();
