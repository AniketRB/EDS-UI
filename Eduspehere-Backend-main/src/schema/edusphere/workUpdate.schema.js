import { z } from 'zod';

const dateTime = z.string().datetime({ offset: true });

export const listWorkUpdatesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    teacherName: z.string().trim().min(1).max(160).optional(),
    from: dateTime.optional(),
    to: dateTime.optional(),
    completed: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
  })
  .strict()
  .refine(({ from, to }) => !from || !to || from <= to, {
    message: 'The from timestamp must be on or before the to timestamp',
    path: ['to'],
  });

export const createWorkUpdateSchema = z
  .object({
    workUpdate: z
      .object({
        text: z.string().trim().min(1).max(4000),
        sharedWithAdmin: z.boolean().default(false),
        completed: z.boolean().default(true),
      })
      .strict(),
  })
  .strict();

export const updateWorkUpdateSchema = z
  .object({
    workUpdate: z
      .object({
        text: z.string().trim().min(1).max(4000).optional(),
        sharedWithAdmin: z.boolean().optional(),
        completed: z.boolean().optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, 'At least one field is required'),
  })
  .strict();

export const workUpdateParamsSchema = z.object({ workUpdateId: z.string().uuid() }).strict();
