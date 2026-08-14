import { z } from "zod";

export const tenantAnomalyStates = Object.freeze(["OPEN", "RESOLVED", "ALL"]);
export const tenantAnomalyTypes = Object.freeze([
  "ALL",
  "OBSERVATION_CLASS_COVERAGE",
  "GROWTH_SCORE_JUMP",
  "ACHIEVEMENT_CYCLE_SPIKE",
  "ACHIEVEMENT_CONSECUTIVE_VERIFIER",
]);

export const tenantAnomalyFilterSchema = z
  .object({
    state: z.enum(tenantAnomalyStates),
    type: z.enum(tenantAnomalyTypes),
  })
  .strict();

export const tenantAnomalyResolutionSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(8, "Enter at least 8 characters so the resolution is auditable.")
      .max(500, "Keep the resolution within 500 characters."),
  })
  .strict();
