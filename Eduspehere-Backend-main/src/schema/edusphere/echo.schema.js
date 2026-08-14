import { z } from 'zod';
import { ACCEPTED_ECHO_CATEGORIES } from '@/domain/echo/echoCategories.js';

const uuid = z.string().uuid();

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const listEchoFeedQuerySchema = z.object(pagination).strict();

export const listClassEchoFeedQuerySchema = z
  .object({
    ...pagination,
    classSectionId: uuid.optional(),
  })
  .strict();

export const listSchoolEchoModerationQuerySchema = z.object(pagination).strict();

export const listOwnEchoQuerySchema = z.object(pagination).strict();

export const listEchoModerationQuerySchema = z
  .object({
    ...pagination,
    state: z.enum(['PENDING', 'ALL']).default('PENDING'),
    classSectionId: uuid.optional(),
    overdueOnly: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .default('false'),
  })
  .strict();

export const createEchoSchema = z
  .object({
    echo: z
      .object({
        text: z.string().trim().min(10).max(3000),
        category: z.enum(ACCEPTED_ECHO_CATEGORIES).default('REFLECTION'),
      })
      .strict(),
  })
  .strict();

export const echoParamsSchema = z.object({ echoId: uuid }).strict();

export const moderateEchoSchema = z
  .object({
    moderation: z.discriminatedUnion('action', [
      z.object({ action: z.literal('PROMOTE_TO_WALL') }).strict(),
      z
        .object({
          action: z.literal('ARCHIVE'),
          reason: z.enum(['NOT_SUITABLE', 'NEEDS_SUPPORT', 'DUPLICATE', 'OTHER']),
          remark: z.string().trim().min(3).max(500),
        })
        .strict(),
    ]),
  })
  .strict();
