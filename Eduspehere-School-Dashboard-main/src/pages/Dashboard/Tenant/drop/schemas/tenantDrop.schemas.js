import { z } from "zod";
import { getTenantDropTransitions } from "../utils/tenantDrop.utils.js";

const internalNotesSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? null : value,
  z
    .string()
    .trim()
    .max(4000, "Internal notes must be 4000 characters or fewer")
    .nullable()
    .optional()
);

const transitionSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("ADDRESSED"),
      internalNotes: internalNotesSchema,
      addressedPublicNote: z
        .string()
        .trim()
        .min(5, "Public accountability note must be at least 5 characters")
        .max(500, "Public accountability note must be 500 characters or fewer"),
    })
    .strict(),
  z
    .object({
      status: z.literal("ESCALATED"),
      internalNotes: internalNotesSchema,
    })
    .strict(),
  z
    .object({
      status: z.literal("ARCHIVED"),
      internalNotes: internalNotesSchema,
    })
    .strict(),
]);

const normalizeComparableText = (value) =>
  String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

export const createTenantDropTransitionSchema = (currentStatus, sourceText) =>
  transitionSchema.superRefine((values, context) => {
    if (!getTenantDropTransitions(currentStatus).includes(values.status)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["status"],
        message: `Cannot change a ${currentStatus} Drop to ${values.status}`,
      });
    }

    if (values.status !== "ADDRESSED") return;
    const source = normalizeComparableText(sourceText);
    const publicNote = normalizeComparableText(values.addressedPublicNote);
    if (source && (publicNote === source || publicNote.includes(source))) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["addressedPublicNote"],
        message: "The public note must not reproduce the anonymous source",
      });
    }
  });
