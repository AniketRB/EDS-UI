import { z } from "zod";

const uuid = z.string().uuid();
const optionalUuid = z.union([z.literal(""), uuid]);

export const tenantPlannerEventTypes = Object.freeze([
  "EXTRA_CLASS",
  "REMEDIAL",
  "SCHOOL_EVENT",
  "STAFF_MEETING",
  "OTHER",
]);

export const tenantPlannerFormSchema = z
  .object({
    eventType: z.enum(tenantPlannerEventTypes),
    title: z.string().trim().min(2).max(180),
    description: z.string().trim().max(4000),
    startsAt: z.string().min(1, "Select a start date and time."),
    endsAt: z.string(),
    classSectionId: optionalUuid,
    notifiesStudents: z.boolean(),
  })
  .strict()
  .superRefine((values, context) => {
    const startsAt = new Date(values.startsAt);
    const endsAt = values.endsAt ? new Date(values.endsAt) : null;
    if (Number.isNaN(startsAt.getTime())) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select a valid start date and time.",
        path: ["startsAt"],
      });
    } else {
      if (startsAt <= new Date()) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Planner events must start in the future.",
          path: ["startsAt"],
        });
      }
      const maximum = new Date(Date.now() + 2 * 366 * 24 * 60 * 60 * 1000);
      if (startsAt > maximum) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Planner events cannot be more than two years ahead.",
          path: ["startsAt"],
        });
      }
    }
    if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= startsAt)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "The end must be after the start.",
        path: ["endsAt"],
      });
    }
    if (
      ["EXTRA_CLASS", "REMEDIAL"].includes(values.eventType) &&
      !values.classSectionId
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Extra and remedial classes require a mapped class.",
        path: ["classSectionId"],
      });
    }
    if (values.notifiesStudents && !values.classSectionId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Student notifications require a mapped class.",
        path: ["classSectionId"],
      });
    }
    if (
      values.eventType === "STAFF_MEETING" &&
      (values.classSectionId || values.notifiesStudents)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Staff meetings cannot target or notify a student class.",
        path: ["classSectionId"],
      });
    }
  });

export const tenantPlannerFilterSchema = z
  .object({
    from: z.string().min(1),
    to: z.string().min(1),
    eventType: z.enum(["ALL", ...tenantPlannerEventTypes]),
    classSectionId: optionalUuid,
  })
  .strict()
  .superRefine((values, context) => {
    const from = new Date(`${values.from}T00:00:00`);
    const to = new Date(`${values.to}T23:59:59.999`);
    if (
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      from > to
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "The end date must be on or after the start date.",
        path: ["to"],
      });
    } else if (to.getTime() - from.getTime() > 366 * 24 * 60 * 60 * 1000) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Planner ranges cannot exceed 366 days.",
        path: ["to"],
      });
    }
  });
