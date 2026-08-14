import { z } from "zod";

export const loginFormSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Enter your school-issued username")
    .max(160, "Username must be 160 characters or fewer"),
  password: z
    .string()
    .min(1, "Password is required")
    .max(256, "Password must be 256 characters or fewer"),
});
