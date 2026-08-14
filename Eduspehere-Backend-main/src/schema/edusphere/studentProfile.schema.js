import { z } from 'zod';

export const ownStudentProfileQuerySchema = z
  .object({
    activityLimit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export const updateOwnStudentProfileSchema = z
  .object({
    profile: z
      .object({
        phone: z.string().trim().min(7).max(30).nullable().optional(),
        gender: z.enum(['FEMALE', 'MALE', 'OTHER', 'NOT_DISCLOSED']).nullable().optional(),
        dateOfBirth: z.coerce.date().max(new Date()).nullable().optional(),
        guardianName: z.string().trim().min(2).max(160).nullable().optional(),
        guardianPhone: z.string().trim().min(7).max(30).nullable().optional(),
        aspiration: z.string().trim().max(500).nullable().optional(),
        interests: z
          .array(z.string().trim().min(1).max(60))
          .max(12)
          .refine(
            (items) => new Set(items.map((item) => item.toLocaleLowerCase())).size === items.length,
            {
              message: 'Interests must be unique',
            },
          )
          .optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, 'At least one profile field is required'),
  })
  .strict();
