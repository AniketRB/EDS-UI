import { z } from 'zod';

const uuid = z.string().uuid();
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Expected a real calendar date');
const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
const sparkOption = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z0-9_-]+$/),
    text: z.string().trim().min(1).max(300).optional(),
    imageAssetId: uuid.optional(),
  })
  .strict()
  .refine((value) => Boolean(value.text || value.imageAssetId), {
    message: 'Each option requires text, an image, or both',
  });
const sparkAudience = z.discriminatedUnion('scope', [
  z.object({ scope: z.literal('GLOBAL') }).strict(),
  z
    .object({
      scope: z.literal('CLASSES'),
      classSectionIds: z
        .array(uuid)
        .min(1)
        .max(50)
        .refine((values) => new Set(values).size === values.length, 'Classes must be unique'),
    })
    .strict(),
]);

export const createSparkPromptSchema = z
  .object({
    prompt: z
      .object({
        audience: sparkAudience,
        type: z.enum(['TEXT', 'MCQ', 'IMAGE']),
        promptText: z.string().trim().min(10).max(1000),
        imageAssetId: uuid.optional(),
        options: z.array(sparkOption).min(2).max(8).optional(),
        promptDate: isoDate,
      })
      .strict()
      .superRefine((value, context) => {
        if (value.type === 'TEXT' && (value.imageAssetId || value.options)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Plain-text Sparks cannot include an image or options',
            path: ['type'],
          });
        }
        if (value.type === 'MCQ' && !value.options) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'MCQ Sparks require at least two options',
            path: ['options'],
          });
        }
        if (value.type === 'IMAGE' && !value.imageAssetId) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Image Sparks require a prompt image',
            path: ['imageAssetId'],
          });
        }
        const optionIds = value.options?.map(({ id }) => id) ?? [];
        if (new Set(optionIds).size !== optionIds.length) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Option IDs must be unique',
            path: ['options'],
          });
        }
      }),
  })
  .strict();

const sparkLibraryOptions = z.array(z.string().trim().min(1).max(300)).max(8).default([]);

const sparkLibraryRow = z
  .object({
    rowId: z.string().trim().max(100).optional(),
    promptText: z.string().trim().max(1000),
    category: z.string().trim().max(80).optional(),
    gradeBand: z.string().trim().max(80).optional(),
    notes: z.string().trim().max(1000).optional(),
    options: sparkLibraryOptions,
  })
  .strict();

export const listSparkLibraryQuerySchema = z
  .object({
    ...pagination,
    status: z.enum(['ALL', 'DRAFT', 'READY', 'RETIRED']).default('ALL'),
    type: z.enum(['ALL', 'TEXT', 'MCQ']).default('ALL'),
    search: z.string().trim().max(120).default(''),
  })
  .strict();

export const importSparkLibrarySchema = z
  .object({
    import: z
      .object({
        type: z.enum(['TEXT', 'MCQ']),
        fileName: z.string().trim().max(180).optional(),
        rows: z.array(sparkLibraryRow).min(1).max(500),
      })
      .strict(),
  })
  .strict();

export const generateSparkLibrarySchema = z
  .object({
    generation: z
      .object({
        type: z.enum(['TEXT', 'MCQ']),
        count: z.coerce.number().int().min(1).max(10),
        theme: z.string().trim().min(2).max(160),
        gradeBand: z.string().trim().min(1).max(80),
        tone: z.string().trim().max(80).default('positive and age-appropriate'),
        context: z.string().trim().max(1000).default(''),
      })
      .strict(),
  })
  .strict();

export const sparkLibraryItemParamsSchema = z.object({ libraryItemId: uuid }).strict();

export const updateSparkLibraryItemSchema = z
  .object({
    item: z
      .object({
        promptText: z.string().trim().min(10).max(1000),
        category: z.string().trim().max(80).nullable().optional(),
        gradeBand: z.string().trim().max(80).nullable().optional(),
        notes: z.string().trim().max(1000).nullable().optional(),
        options: sparkLibraryOptions,
        status: z.enum(['DRAFT', 'READY', 'RETIRED']),
      })
      .strict(),
  })
  .strict();

export const updateSparkLibraryStatusSchema = z
  .object({
    update: z
      .object({
        itemIds: z
          .array(uuid)
          .min(1)
          .max(500)
          .refine((values) => new Set(values).size === values.length, 'Items must be unique'),
        status: z.enum(['DRAFT', 'READY', 'RETIRED']),
      })
      .strict(),
  })
  .strict();

export const scheduleSparkLibrarySchema = z
  .object({
    schedule: z
      .object({
        itemIds: z
          .array(uuid)
          .min(1)
          .max(250)
          .refine((values) => new Set(values).size === values.length, 'Items must be unique'),
        audience: sparkAudience,
        startDate: isoDate,
        weekdays: z
          .array(z.coerce.number().int().min(1).max(5))
          .min(1)
          .max(5)
          .refine((values) => new Set(values).size === values.length, 'Weekdays must be unique')
          .default([1, 2, 3, 4, 5]),
        excludedDates: z
          .array(isoDate)
          .max(100)
          .refine(
            (values) => new Set(values).size === values.length,
            'Excluded dates must be unique',
          )
          .default([]),
        commit: z.boolean().default(false),
      })
      .strict(),
  })
  .strict();

export const listSparkPromptsQuerySchema = z
  .object({
    ...pagination,
    from: isoDate,
    to: isoDate,
    classSectionId: uuid.optional(),
  })
  .strict()
  .refine((value) => value.from <= value.to, {
    path: ['to'],
    message: 'to must be on or after from',
  });

export const submitSparkResponseSchema = z
  .object({
    response: z
      .object({
        text: z.string().trim().min(2).max(2000).optional(),
        selectedOptionId: z.string().trim().min(1).max(64).optional(),
      })
      .strict()
      .refine((value) => Boolean(value.text) !== Boolean(value.selectedOptionId), {
        message: 'Submit either text or one selected option',
      }),
  })
  .strict();

export const sparkPromptParamsSchema = z.object({ promptId: uuid }).strict();
export const sparkResponseParamsSchema = z.object({ responseId: uuid }).strict();
export const sparkSelectionParamsSchema = z.object({ selectionId: uuid }).strict();

export const sparkPromptActivityQuerySchema = z
  .object({
    ...pagination,
    status: z
      .enum(['ALL', 'PENDING', 'APPROVED', 'SKIPPED', 'SELECTED_FOR_WALL', 'ARCHIVED'])
      .default('ALL'),
    classSectionId: uuid.optional(),
  })
  .strict();

export const listSparkModerationQuerySchema = z
  .object({
    ...pagination,
    status: z
      .enum(['ALL', 'PENDING', 'APPROVED', 'SKIPPED', 'SELECTED_FOR_WALL'])
      .default('PENDING'),
    classSectionId: uuid.optional(),
  })
  .strict();

export const moderateSparkResponseSchema = z
  .object({
    moderation: z.discriminatedUnion('action', [
      z.object({ action: z.literal('NOMINATE') }).strict(),
      z.object({ action: z.literal('APPROVE') }).strict(),
      z.object({ action: z.literal('SKIP') }).strict(),
    ]),
  })
  .strict();

export const sparkWallSelectionQuerySchema = z
  .object({ classSectionId: uuid, weekStart: isoDate })
  .strict();

export const upsertSparkWallSelectionSchema = z
  .object({
    selection: z
      .object({
        classSectionId: uuid,
        weekStart: isoDate,
        selectionTokens: z
          .array(z.string().regex(/^[a-f0-9]{64}$/))
          .min(1)
          .max(3)
          .refine(
            (values) => new Set(values).size === values.length,
            'Selection tokens must be unique',
          ),
      })
      .strict(),
  })
  .strict();
