import { z } from 'zod';

export const teachingClassParamsSchema = z.object({ classSectionId: z.string().uuid() }).strict();

export const listTeachingClassStudentsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    search: z.string().trim().min(1).max(120).optional(),
  })
  .strict();
