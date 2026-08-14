import { z } from 'zod';

const nullableTrimmed = (maximum) => z.string().trim().max(maximum).nullable().optional();

export const staffUserParamsSchema = z.object({ staffUserId: z.string().uuid() }).strict();

export const updateOwnStaffProfileSchema = z
  .object({
    phone: nullableTrimmed(30),
    title: nullableTrimmed(120),
    experience: nullableTrimmed(120),
    education: nullableTrimmed(4000),
    bio: nullableTrimmed(4000),
    years: z.number().int().min(0).max(80).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one editable profile field is required',
  });
