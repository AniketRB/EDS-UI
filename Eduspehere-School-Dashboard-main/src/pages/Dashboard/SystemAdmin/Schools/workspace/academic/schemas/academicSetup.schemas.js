import { z } from "zod";

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD format")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Enter a valid date");

const integerInput = (minimum, maximum, message) =>
  z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : Number(value)),
    z.number({ required_error: message }).int(message).min(minimum, message).max(maximum, message)
  );

const optionalIntegerInput = (minimum, maximum, message) =>
  z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : Number(value)),
    z.number().int(message).min(minimum, message).max(maximum, message).optional()
  );

const optionalText = (maximum) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().min(1).max(maximum).optional()
  );

const termSchema = z
  .object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1, "Term name is required").max(60),
    startsOn: dateOnlySchema,
    endsOn: dateOnlySchema,
    sortOrder: integerInput(0, 100, "Sort order must be between 0 and 100"),
  })
  .strict()
  .refine((term) => term.startsOn <= term.endsOn, {
    message: "Term end date must be on or after its start date",
    path: ["endsOn"],
  });

export const academicYearSchema = z
  .object({
    name: z.string().trim().min(2, "Academic year name is required").max(40),
    startsOn: dateOnlySchema,
    endsOn: dateOnlySchema,
    isCurrent: z.boolean(),
    terms: z.array(termSchema).max(12, "An academic year can have at most 12 terms"),
  })
  .strict()
  .superRefine((academicYear, context) => {
    if (academicYear.startsOn > academicYear.endsOn) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Academic year end date must be on or after its start date",
        path: ["endsOn"],
      });
    }

    const termNames = new Set();
    academicYear.terms.forEach((term, index) => {
      const normalizedName = term.name.toLowerCase();
      if (termNames.has(normalizedName)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Term names must be unique",
          path: ["terms", index, "name"],
        });
      }
      termNames.add(normalizedName);

      if (term.startsOn < academicYear.startsOn || term.endsOn > academicYear.endsOn) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Term dates must fall within the academic year",
          path: ["terms", index, "startsOn"],
        });
      }
    });
  });

export const gradeLevelSchema = z
  .object({
    name: z.string().trim().min(1, "Grade name is required").max(80),
    gradeNumber: integerInput(-2, 12, "Grade number must be between -2 and 12"),
    sortOrder: optionalIntegerInput(0, 100, "Sort order must be between 0 and 100"),
  })
  .strict();

export const sectionSchema = z
  .object({
    name: z.string().trim().min(1, "Section name is required").max(40),
    sortOrder: optionalIntegerInput(0, 100, "Sort order must be between 0 and 100"),
  })
  .strict();

export const subjectSchema = z
  .object({
    name: z.string().trim().min(1, "Subject name is required").max(120),
    code: optionalText(40),
    description: optionalText(2000),
  })
  .strict();

const uuidField = (message) => z.string().uuid(message);

export const classSectionSchema = z
  .object({
    academicYearId: uuidField("Select an academic year"),
    gradeLevelId: uuidField("Select a grade level"),
    sectionId: uuidField("Select a section"),
    displayName: optionalText(80),
    roomNo: optionalText(40),
    capacity: optionalIntegerInput(1, 500, "Capacity must be between 1 and 500"),
  })
  .strict();

export const classSubjectSchema = z
  .object({
    classSectionId: uuidField("Select a class section"),
    subjectId: uuidField("Select a subject"),
    isCore: z.boolean(),
    sortOrder: integerInput(0, 100, "Sort order must be between 0 and 100"),
  })
  .strict();

export const academicSetupSchemas = Object.freeze({
  academicYears: academicYearSchema,
  gradeLevels: gradeLevelSchema,
  sections: sectionSchema,
  subjects: subjectSchema,
  classSections: classSectionSchema,
  classSubjects: classSubjectSchema,
});
