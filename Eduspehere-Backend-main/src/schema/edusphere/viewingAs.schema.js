import { z } from 'zod';

const uuid = z.string().uuid();

export const listViewingAsTargetsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().min(1).max(120).optional(),
    kind: z.enum(['TEACHER', 'STUDENT']).optional(),
  })
  .strict();

export const startViewingAsSessionSchema = z
  .object({
    session: z
      .object({
        targetUserId: uuid,
        reason: z.string().trim().min(10).max(500),
      })
      .strict(),
  })
  .strict();

export const viewingAsSessionParamsSchema = z.object({ sessionId: uuid }).strict();
