import { z } from "zod";

export const strongStaffPasswordSchema = z
  .string()
  .min(15, "Password must be at least 15 characters")
  .max(256, "Password must be 256 characters or fewer");

export const forcedPasswordChangeSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Enter your temporary password")
      .max(256, "Password must be 256 characters or fewer"),
    newPassword: strongStaffPasswordSchema,
    confirmPassword: z
      .string()
      .min(1, "Confirm your new password")
      .max(256, "Password must be 256 characters or fewer"),
  })
  .strict()
  .superRefine((values, context) => {
    if (values.newPassword === values.currentPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "New password must be different from the current password",
        path: ["newPassword"],
      });
    }
    if (values.confirmPassword !== values.newPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Passwords do not match",
        path: ["confirmPassword"],
      });
    }
  });
