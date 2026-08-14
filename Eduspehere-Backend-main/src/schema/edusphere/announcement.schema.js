import { z } from 'zod';

export const createAnnouncementSchema = z
  .object({
    announcement: z
      .object({
        target: z.enum(['ALL', 'STUDENTS_ONLY', 'TEACHERS_ONLY', 'SPECIFIC_CLASS']),
        priority: z.enum(['NORMAL', 'URGENT', 'FYI']).default('NORMAL'),
        title: z.string().trim().min(2).max(180),
        body: z.string().trim().min(1).max(5000),
        expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
        classSectionIds: z.array(z.string().uuid()).max(25).default([]),
      })
      .strict(),
  })
  .strict()
  .superRefine(({ announcement }, context) => {
    const uniqueClassIds = new Set(announcement.classSectionIds);
    if (uniqueClassIds.size !== announcement.classSectionIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Class section targets must be unique',
        path: ['announcement', 'classSectionIds'],
      });
    }
    if (announcement.target === 'SPECIFIC_CLASS' && announcement.classSectionIds.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one class section is required',
        path: ['announcement', 'classSectionIds'],
      });
    }
    if (announcement.target !== 'SPECIFIC_CLASS' && announcement.classSectionIds.length > 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Class sections are supported only for a specific-class announcement',
        path: ['announcement', 'classSectionIds'],
      });
    }
  });

export const listAnnouncementsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    target: z.enum(['ALL', 'STUDENTS_ONLY', 'TEACHERS_ONLY', 'SPECIFIC_CLASS']).optional(),
    priority: z.enum(['NORMAL', 'URGENT', 'FYI']).optional(),
    state: z.enum(['ALL', 'ACTIVE', 'EXPIRED']).default('ALL'),
  })
  .strict();
