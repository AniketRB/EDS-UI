import { z } from "zod";

const uuid = z.string().uuid();
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:mm time.");

export const tenantTimetableWeekdays = Object.freeze([
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
]);

export const tenantTimetablePeriodFormSchema = z
  .object({
    classSectionId: uuid,
    classSubjectId: uuid,
    teacherUserId: uuid,
    weekday: z.enum(tenantTimetableWeekdays),
    startTime: time,
    endTime: time,
  })
  .strict()
  .superRefine((values, context) => {
    if (values.endTime <= values.startTime) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endTime"],
        message: "End time must be after start time.",
      });
    }
  });

export const tenantTimetableFiltersSchema = z
  .object({
    state: z.enum(["ACTIVE", "ARCHIVED", "ALL"]),
  })
  .strict();
