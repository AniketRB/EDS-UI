import { z } from "zod";

const normalizedName = z
  .string()
  .trim()
  .min(2, "Full name must be at least 2 characters")
  .max(160, "Full name must be 160 characters or fewer")
  .transform((value) => value.replace(/\s+/g, " "));

const normalizedEmail = z
  .string()
  .trim()
  .email("Enter a valid email address")
  .max(160, "Email must be 160 characters or fewer")
  .transform((value) => value.toLowerCase());

const optionalText = (maximum) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z.string().trim().min(1).max(maximum).optional(),
  );

const commonFields = {
  fullName: normalizedName,
  email: normalizedEmail,
};

const teacherProfileSchema = z
  .object({
    employeeNo: optionalText(60),
    title: optionalText(120),
  })
  .strict();

const studentProfileSchema = z
  .object({
    admissionNo: optionalText(60),
    rollNo: optionalText(40),
    guardianName: optionalText(160),
    guardianPhone: optionalText(30),
  })
  .strict();

export const tenantInvitationFormSchema = z.discriminatedUnion("kind", [
  z.object({ ...commonFields, kind: z.literal("SCHOOL_ADMIN") }).strict(),
  z
    .object({
      ...commonFields,
      kind: z.literal("TEACHER"),
      profile: teacherProfileSchema.optional(),
    })
    .strict(),
  z
    .object({
      ...commonFields,
      kind: z.literal("STUDENT"),
      profile: studentProfileSchema.optional(),
    })
    .strict(),
]);

export const createTenantInvitationFormSchema = (allowedKinds) =>
  tenantInvitationFormSchema.superRefine((values, context) => {
    if (!allowedKinds.includes(values.kind)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "You cannot invite this user type",
        path: ["kind"],
      });
    }
  });

const csvFileSchema = z
  .unknown()
  .refine(
    (value) =>
      value && typeof value.name === "string" && typeof value.size === "number",
    "Choose a CSV file",
  )
  .refine(
    (value) => !value || value.name.toLowerCase().endsWith(".csv"),
    "The selected file must use the .csv extension",
  )
  .refine(
    (value) => !value || value.size <= 512 * 1024,
    "The CSV file must be 512 KB or smaller",
  );

export const createTenantBulkImportFormSchema = (allowedKinds) =>
  z
    .object({
      kind: z.enum(["TEACHER", "STUDENT"]),
      file: csvFileSchema,
    })
    .strict()
    .superRefine((values, context) => {
      if (!allowedKinds.includes(values.kind)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "You cannot import this user type",
          path: ["kind"],
        });
      }
    });
