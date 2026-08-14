import { z } from "zod";

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(256, "Password must be 256 characters or fewer");

export const forcedPasswordChangeFormSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Current password is required")
      .max(256, "Current password must be 256 characters or fewer"),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.currentPassword === value.newPassword) {
      context.addIssue({
        code: "custom",
        message: "New password must be different from the current password",
        path: ["newPassword"],
      });
    }

    if (value.newPassword !== value.confirmPassword) {
      context.addIssue({
        code: "custom",
        message: "Password confirmation does not match",
        path: ["confirmPassword"],
      });
    }
  });

export const toChangePasswordRequest = ({ currentPassword, newPassword }) => ({
  currentPassword,
  newPassword,
});
