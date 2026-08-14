import { z } from 'zod';

const uuid = z.string().uuid();
const reason = z.string().trim().min(8).max(500);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected an ISO calendar date');

export const growthCycleParamsSchema = z.object({ cycleId: uuid }).strict();
export const growthEscalationParamsSchema = z.object({ escalationId: uuid }).strict();

export const listGrowthCyclesQuerySchema = z.object({ academicYearId: uuid.optional() }).strict();

export const createGrowthCycleSchema = z
  .object({
    academicYearId: uuid,
    academicTermId: uuid.optional(),
    startsOn: isoDate,
  })
  .strict();

export const growthLifecycleReasonSchema = z.object({ reason }).strict();

export const createObservationSchema = z
  .object({
    studentId: uuid,
    tagIds: z
      .array(uuid)
      .min(1)
      .max(10)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: 'Observation tags must be unique',
      }),
    feedback: z.string().trim().min(3).max(1000),
    rating: z.number().int().min(0).max(10),
  })
  .strict();

export const createGrowthIncidentSchema = z
  .object({
    escalationId: uuid,
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(8).max(4000),
  })
  .strict();

export const ownGrowthQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const ownPointHistoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const ownObservationsQuerySchema = ownPointHistoryQuerySchema;
