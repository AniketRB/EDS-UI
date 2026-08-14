import { z } from "zod";

export const loginFormSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address"),
    password: z.string().min(8, "Password must be at least 8 characters long"),
  })
  .strict();

export const forgotPasswordFormSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address"),
  })
  .strict();

export const resetPasswordFormSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address"),
    token: z.string().trim().min(1, "Reset token is required"),
    password: z.string().min(8, "Password must be at least 8 characters long"),
    confirmPassword: z
      .string()
      .min(8, "Password must be at least 8 characters long"),
  })
  .strict()
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
