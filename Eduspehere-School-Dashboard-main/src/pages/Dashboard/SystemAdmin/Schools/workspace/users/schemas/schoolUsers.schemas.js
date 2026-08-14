import { z } from "zod";

export const schoolUserKinds = ["PRINCIPAL", "SCHOOL_ADMIN"];

export const inviteSchoolUserSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(160, "Full name must be 160 characters or fewer"),
    email: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .max(160, "Email must be 160 characters or fewer"),
    kind: z.enum(schoolUserKinds, {
      message: "Select Principal or School Admin",
    }),
  })
  .strict();
