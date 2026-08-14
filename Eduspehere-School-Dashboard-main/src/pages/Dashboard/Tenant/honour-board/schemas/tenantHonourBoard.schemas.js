import { z } from "zod";

export const tenantHousePointsSchema = z
  .object({
    points: z.coerce
      .number({ invalid_type_error: "Enter a whole-number point value." })
      .int("House points must be a whole number.")
      .min(1, "Add at least 1 point.")
      .max(10_000, "A single action can add at most 10,000 points."),
    reason: z
      .string()
      .trim()
      .min(3, "Explain the culture contribution in at least 3 characters.")
      .max(500, "Keep the reason within 500 characters."),
  })
  .strict();

export const tenantGrowthLeaderFeatureSchema = z
  .object({
    cycleId: z.string().uuid("A current Growth cycle is required."),
  })
  .strict();
