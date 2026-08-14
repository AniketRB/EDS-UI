import { z } from 'zod';

export const publicDropSchoolParamsSchema = z
  .object({ schoolSlug: z.string().trim().min(1).max(80) })
  .strict();

export const publicDropReceiptParamsSchema = publicDropSchoolParamsSchema.extend({
  submissionId: z.string().uuid(),
});

export const createDropSubmissionSchema = z
  .object({
    categorySlug: z.string().trim().min(1).max(80),
    text: z.string().trim().min(10).max(2000),
  })
  .strict();

export const listDropReceiptsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const listSchoolDropsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(['REVIEWING', 'ADDRESSED', 'ESCALATED', 'ARCHIVED']).optional(),
    categorySlug: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const schoolDropParamsSchema = z.object({ submissionId: z.string().uuid() }).strict();

export const updateSchoolDropSchema = z
  .object({
    status: z.enum(['ADDRESSED', 'ESCALATED', 'ARCHIVED']),
    internalNotes: z.string().trim().max(4000).nullable().optional(),
    addressedPublicNote: z.string().trim().min(5).max(500).nullable().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.status === 'ADDRESSED' && !value.addressedPublicNote) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['addressedPublicNote'],
        message: 'A public accountability note is required when a Drop is addressed',
      });
    }
  });
