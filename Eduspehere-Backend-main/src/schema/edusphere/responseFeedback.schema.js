import { z } from 'zod';

const uuid = z.string().uuid();
export const responseFeedbackTargetTypes = [
  'SPARK_RESPONSE',
  'QUIZ_QUESTION',
  'LEARNING_ACTIVITY',
];
export const responseFeedbackTags = [
  'EASY',
  'DIFFICULT',
  'FUN',
  'INTERESTING',
  'LOGICAL',
  'CONFUSING',
  'THOUGHT_PROVOKING',
];

export const saveResponseFeedbackSchema = z
  .object({
    feedback: z
      .object({
        targetType: z.enum(responseFeedbackTargetTypes),
        targetId: uuid,
        tags: z
          .array(z.enum(responseFeedbackTags))
          .min(1)
          .max(3)
          .refine((tags) => new Set(tags).size === tags.length, 'Feedback tags must be unique')
          .refine(
            (tags) => !(tags.includes('EASY') && tags.includes('DIFFICULT')),
            'Easy and Difficult cannot be selected together',
          ),
      })
      .strict(),
  })
  .strict();

export const responseFeedbackAnalyticsQuerySchema = z
  .object({
    targetType: z.enum(responseFeedbackTargetTypes).optional(),
    parentId: uuid.optional(),
    classSectionId: uuid.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .strict()
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'Feedback date range is invalid',
  });

export const ownResponseFeedbackQuerySchema = z
  .object({
    targetType: z.enum(responseFeedbackTargetTypes),
    targetId: uuid,
  })
  .strict();
