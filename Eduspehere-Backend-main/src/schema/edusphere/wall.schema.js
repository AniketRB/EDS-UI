import { z } from 'zod';

const uuid = z.string().uuid();
const httpsUrl = z
  .string()
  .url()
  .max(2000)
  .refine((value) => new URL(value).protocol === 'https:', 'URL must use HTTPS');
const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
const contentType = z.enum([
  'SPARK_PICK',
  'ECHO_HIGHLIGHT',
  'ASK_A_RESPONSE',
  'ADMIN_POST',
  'TEACHER_POST',
  'PHOTO_GALLERY',
  'ACHIEVEMENT',
]);
const status = z.enum([
  'ALL',
  'PENDING_REVIEW',
  'REQUESTED_CHANGES',
  'DECLINED',
  'PUBLISHED',
  'ARCHIVED',
]);

const media = z
  .array(
    z
      .object({
        assetId: uuid,
        alt: z.string().trim().min(1).max(300),
      })
      .strict(),
  )
  .max(4)
  .default([]);

export const createWallPostSchema = z
  .object({
    post: z
      .object({
        scope: z.enum(['CLASS', 'SCHOOL']),
        classSectionId: uuid.nullable().optional(),
        contentType,
        title: z.string().trim().max(180).nullable().optional(),
        body: z.string().trim().min(2).max(5000).nullable().optional(),
        media,
        sourceId: uuid.optional(),
        studentUserIds: z
          .array(uuid)
          .max(20)
          .refine((values) => new Set(values).size === values.length, 'Students must be unique')
          .default([]),
        pinExpiry: z.coerce.date().optional(),
      })
      .strict(),
  })
  .strict()
  .superRefine(({ post }, context) => {
    if (post.scope === 'CLASS' && !post.classSectionId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A class is required for a Class Wall post',
        path: ['post', 'classSectionId'],
      });
    }
    if (post.scope === 'SCHOOL' && post.classSectionId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A School Wall post cannot set a class scope',
        path: ['post', 'classSectionId'],
      });
    }
    if (!post.title && !post.body && post.media.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Add a thought, caption, description, or image',
        path: ['post', 'body'],
      });
    }
  });

export const updateWallPostSchema = z
  .object({
    post: z
      .object({
        title: z.string().trim().max(180).nullable().optional(),
        body: z.string().trim().min(2).max(5000).nullable().optional(),
        media: media.optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, 'At least one post field is required'),
  })
  .strict();

export const reviewWallPostSchema = z
  .object({
    review: z.discriminatedUnion('action', [
      z.object({ action: z.literal('APPROVE') }).strict(),
      z
        .object({
          action: z.literal('REQUEST_CHANGES'),
          note: z.string().trim().min(2).max(1000),
        })
        .strict(),
      z
        .object({
          action: z.literal('DECLINE'),
          note: z.string().trim().min(2).max(1000),
        })
        .strict(),
    ]),
  })
  .strict();

export const createPublicationConsentSchema = z
  .object({
    consent: z
      .object({
        studentUserId: uuid,
        guardianName: z.string().trim().min(2).max(160),
        evidenceAssetId: uuid.optional(),
        grantedAt: z.coerce.date(),
        expiresAt: z.coerce.date().nullable().optional(),
      })
      .strict(),
  })
  .strict();

export const listPublicationConsentsQuerySchema = z
  .object({
    ...pagination,
    currentOnly: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .default(true),
    studentUserId: uuid.optional(),
  })
  .strict();

export const listWallPostsQuerySchema = z
  .object({
    ...pagination,
    status: status.default('ALL'),
    scope: z.enum(['ALL', 'CLASS', 'SCHOOL']).default('ALL'),
    classSectionId: uuid.optional(),
    contentType: contentType.optional(),
  })
  .strict();

export const listClassWallFeedQuerySchema = z
  .object({
    ...pagination,
    classSectionId: uuid.optional(),
  })
  .strict();

export const publicWallQuerySchema = z
  .object({
    ...pagination,
    contentType: contentType.optional(),
  })
  .strict();

export const wallPostParamsSchema = z.object({ postId: uuid }).strict();
export const consentParamsSchema = z.object({ consentId: uuid }).strict();
export const publicWallParamsSchema = z
  .object({
    schoolSlug: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9-]+$/),
  })
  .strict();
