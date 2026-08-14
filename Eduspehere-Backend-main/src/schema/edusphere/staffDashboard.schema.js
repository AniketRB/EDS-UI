import { z } from 'zod';

const uuid = z.string().uuid();

export const staffDashboardClassParamsSchema = z.object({ classSectionId: uuid }).strict();

export const staffDashboardStudentParamsSchema = z.object({ studentId: uuid }).strict();

export const teacherGrowthStudentsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    filter: z
      .enum(['ALL', 'AT_RISK', 'MOMENTUM', 'NEEDS_ATTENTION', 'NEEDS_OBSERVATION'])
      .default('ALL'),
    search: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const teacherGrowthStudentDetailQuerySchema = z
  .object({
    activityLimit: z.coerce.number().int().min(1).max(30).default(10),
    observationLimit: z.coerce.number().int().min(1).max(30).default(10),
  })
  .strict();

export const staffActivityQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    search: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const alertClassTeacherSchema = z
  .object({ reason: z.string().trim().min(8).max(300) })
  .strict();

export const anomalyParamsSchema = z.object({ anomalyId: uuid }).strict();

export const listAnomaliesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    state: z.enum(['OPEN', 'RESOLVED', 'ALL']).default('OPEN'),
    type: z
      .enum([
        'OBSERVATION_CLASS_COVERAGE',
        'GROWTH_SCORE_JUMP',
        'ACHIEVEMENT_CYCLE_SPIKE',
        'ACHIEVEMENT_CONSECUTIVE_VERIFIER',
      ])
      .optional(),
  })
  .strict();

export const resolveAnomalySchema = z
  .object({ reason: z.string().trim().min(8).max(500) })
  .strict();
