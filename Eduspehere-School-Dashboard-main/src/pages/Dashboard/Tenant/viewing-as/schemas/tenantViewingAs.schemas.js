import { z } from "zod";

export const tenantViewingAsTargetKinds = Object.freeze([
  "TEACHER",
  "STUDENT",
]);

export const tenantViewingAsFiltersSchema = z
  .object({
    search: z.string().trim().max(120, "Search is limited to 120 characters."),
    kind: z.enum(["ALL", ...tenantViewingAsTargetKinds]),
  })
  .strict();

export const tenantViewingAsReasonSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(10, "Explain the support reason in at least 10 characters.")
      .max(500, "The support reason is limited to 500 characters."),
  })
  .strict();
