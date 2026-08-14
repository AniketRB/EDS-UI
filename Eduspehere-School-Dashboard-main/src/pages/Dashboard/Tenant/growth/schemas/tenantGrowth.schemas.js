import { z } from "zod";

const uuid = z.string().uuid();
const reason = (maximum) =>
  z
    .string()
    .trim()
    .min(8, "Enter at least 8 characters so the audit reason is meaningful.")
    .max(maximum, `Keep the reason within ${maximum} characters.`);

export const tenantGrowthStudentFilterSchema = z
  .object({
    search: z.string().trim().max(120),
    filter: z.enum([
      "ALL",
      "AT_RISK",
      "MOMENTUM",
      "NEEDS_ATTENTION",
      "NEEDS_OBSERVATION",
    ]),
  })
  .strict();

export const tenantGrowthAlertSchema = z
  .object({ reason: reason(300) })
  .strict();

export const tenantGrowthRecalculationSchema = z
  .object({ reason: reason(500) })
  .strict();

export const tenantGrowthCycleReasonSchema = z
  .object({ reason: reason(500) })
  .strict();

export const tenantGrowthCycleCreateSchema = z
  .object({
    academicYearId: uuid,
    academicTermId: z.union([uuid, z.literal("")]),
    startsOn: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid cycle start date."),
  })
  .strict();

export const tenantGrowthObservationSchema = z
  .object({
    studentId: uuid,
    tagIds: z
      .array(uuid)
      .min(1, "Select at least one observation tag.")
      .max(10, "Select no more than 10 observation tags."),
    feedback: z
      .string()
      .trim()
      .min(3, "Add feedback describing what you observed.")
      .max(1000),
    rating: z.number().int().min(0).max(10),
  })
  .strict();
