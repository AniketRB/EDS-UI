import { z } from 'zod';

const uuid = z.string().uuid();
const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const createAchievementSchema = z
  .object({
    achievement: z
      .object({
        studentUserId: uuid.optional(),
        title: z.string().trim().min(2).max(180),
        categoryId: uuid,
        description: z.string().trim().max(4000).nullable().optional(),
        evidenceAssetId: uuid,
      })
      .strict(),
  })
  .strict();

export const listOwnAchievementsQuerySchema = z
  .object({
    ...pagination,
    status: z
      .enum(['ALL', 'SUBMITTED', 'VERIFIED', 'DECLINED', 'NEEDS_SECOND_APPROVAL'])
      .default('ALL'),
  })
  .strict();

export const listAchievementVerificationQuerySchema = z
  .object({
    ...pagination,
    status: z
      .enum(['ALL', 'SUBMITTED', 'NEEDS_SECOND_APPROVAL', 'VERIFIED', 'DECLINED'])
      .default('SUBMITTED'),
    classSectionId: uuid.optional(),
  })
  .strict();

export const achievementParamsSchema = z.object({ achievementId: uuid }).strict();

export const achievementCategoryParamsSchema = z.object({ categoryId: uuid }).strict();

export const listAchievementCategoriesQuerySchema = z
  .object({
    includeInactive: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .default('false'),
  })
  .strict();

const achievementCategoryFields = {
  name: z.string().trim().min(2).max(120),
  minPoints: z.coerce.number().int().min(0).max(10000),
  maxPoints: z.coerce.number().int().min(1).max(10000),
  growthWeight: z.coerce.number().gt(0).max(100),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
};

export const createAchievementCategorySchema = z
  .object({ category: z.object(achievementCategoryFields).strict() })
  .strict()
  .superRefine((payload, ctx) => {
    if (payload.category.maxPoints < payload.category.minPoints) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['category', 'maxPoints'],
        message: 'Maximum points must be at least minimum points',
      });
    }
  });

export const updateAchievementCategorySchema = z
  .object({
    category: z
      .object({
        name: achievementCategoryFields.name.optional(),
        minPoints: achievementCategoryFields.minPoints.optional(),
        maxPoints: achievementCategoryFields.maxPoints.optional(),
        growthWeight: achievementCategoryFields.growthWeight.optional(),
        sortOrder: achievementCategoryFields.sortOrder.optional(),
        isActive: z.boolean().optional(),
      })
      .strict(),
  })
  .strict()
  .refine(
    (payload) => Object.keys(payload.category).length > 0,
    'At least one category change is required',
  );

export const reviewAchievementSchema = z
  .object({
    review: z.discriminatedUnion('action', [
      z
        .object({
          action: z.literal('APPROVE'),
          awardedPoints: z.coerce.number().int().min(0).max(10000).optional(),
        })
        .strict(),
      z
        .object({
          action: z.literal('DECLINE'),
          reason: z.enum(['INSUFFICIENT_EVIDENCE', 'DUPLICATE', 'NOT_APPLICABLE', 'OTHER']),
        })
        .strict(),
    ]),
  })
  .strict();
