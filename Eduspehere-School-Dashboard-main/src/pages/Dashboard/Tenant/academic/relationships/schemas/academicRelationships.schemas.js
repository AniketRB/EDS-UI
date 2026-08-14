import { z } from "zod";

const uuid = z.string().uuid("Select a valid canonical user or class record");
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a date in YYYY-MM-DD format")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Enter a valid date");
const optionalDate = z.preprocess(
  (value) => (value === "" ? undefined : value),
  dateOnly.optional()
);
const optionalRollNo = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().min(1).max(40).optional()
);

export const teacherAssignmentRoles = Object.freeze([
  "CLASS_TEACHER",
  "SUBJECT_TEACHER",
  "CO_TEACHER",
  "SUBSTITUTE",
]);

const validateWindow = (value, context) => {
  if (value.startsOn && value.endsOn && value.startsOn > value.endsOn) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endsOn"],
      message: "End date must be on or after the start date",
    });
  }
};

export const tenantTeacherAssignmentFormSchema = z
  .object({
    teacherUserId: uuid,
    role: z.enum(teacherAssignmentRoles),
    startsOn: optionalDate,
    endsOn: optionalDate,
  })
  .strict()
  .superRefine(validateWindow);

export const tenantSubjectTeacherMappingFormSchema = z
  .object({
    teacherUserId: uuid,
    classSubjectId: uuid,
    isPrimary: z.boolean(),
    startsOn: optionalDate,
    endsOn: optionalDate,
  })
  .strict()
  .superRefine(validateWindow);

export const tenantEnrollmentFormSchema = z
  .object({
    studentUserId: uuid,
    rollNo: optionalRollNo,
    joinedOn: optionalDate,
  })
  .strict();

export const tenantEnrollmentMovementFormSchema = z
  .object({
    studentUserId: uuid,
    joinedOn: dateOnly,
    rollNo: optionalRollNo,
  })
  .strict();
