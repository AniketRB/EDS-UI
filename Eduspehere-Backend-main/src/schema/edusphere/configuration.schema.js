import { z } from 'zod';

export const schoolConfigurationParamsSchema = z.object({ schoolId: z.string().uuid() }).strict();
export const schoolAchievementCategoryParamsSchema = z
  .object({ schoolId: z.string().uuid(), categoryId: z.string().uuid() })
  .strict();

const configValueUpdate = z
  .object({
    key: z.string().trim().min(1).max(160),
    value: z.unknown().refine((value) => value !== undefined, 'value is required'),
  })
  .strict();

const featureUpdate = z
  .object({
    key: z.string().trim().min(1).max(120),
    enabled: z.boolean(),
    config: z.record(z.unknown()).nullable().optional(),
  })
  .strict();

export const updateSchoolConfigurationSchema = z
  .object({
    values: z.array(configValueUpdate).max(50).default([]),
    features: z.array(featureUpdate).max(25).default([]),
  })
  .strict()
  .superRefine((payload, ctx) => {
    if (payload.values.length === 0 && payload.features.length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'At least one change is required' });
    }
    for (const [field, items] of [
      ['values', payload.values],
      ['features', payload.features],
    ]) {
      const seen = new Set();
      items.forEach((item, index) => {
        if (seen.has(item.key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Keys must be unique within a configuration update',
            path: [field, index, 'key'],
          });
        }
        seen.add(item.key);
      });
    }
  });
