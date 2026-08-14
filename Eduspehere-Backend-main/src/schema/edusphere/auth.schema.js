import { z } from 'zod';

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3).max(160).optional(),
    email: z.string().trim().email().max(160).optional(),
    password: z.string().min(1).max(256),
    schoolId: z.string().uuid().optional(),
    schoolSlug: z.string().trim().min(1).max(80).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.identifier) !== Boolean(value.email), {
    message: 'Provide exactly one login identifier',
    path: ['identifier'],
  })
  .refine((value) => !(value.schoolId && value.schoolSlug), {
    message: 'Provide schoolId or schoolSlug, not both',
  });

export const refreshSchema = z.object({}).passthrough();

const strongPassword = z.string().min(8, 'Password must be at least 8 characters').max(256);

export const requestRecoveryEmailSchema = z
  .object({ email: z.string().trim().email().max(160) })
  .strict();

export const verifyRecoveryEmailSchema = z.object({ token: z.string().min(32).max(256) }).strict();

export const forgotPasswordSchema = z
  .object({ username: z.string().trim().min(3).max(80) })
  .strict();

export const resetPasswordSchema = z
  .object({ token: z.string().min(32).max(256), newPassword: strongPassword })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: strongPassword,
  })
  .strict()
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  });
