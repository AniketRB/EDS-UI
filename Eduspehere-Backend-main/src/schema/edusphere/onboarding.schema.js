import { z } from 'zod';

const currentYear = new Date().getFullYear();
const optionalText = (max) => z.string().trim().max(max).optional();
const optionalNullableUrl = z
  .union([z.string().trim().url().max(500), z.literal(''), z.null()])
  .optional();
const optionalNullableEmail = z
  .union([z.string().trim().email().max(160), z.literal(''), z.null()])
  .optional();
const optionalNullableText = (max) =>
  z.union([z.string().trim().max(max), z.literal(''), z.null()]).optional();

export const createSchoolSchema = z
  .object({
    school: z
      .object({
        name: z.string().trim().min(2).max(160),
      })
      .strict(),
  })
  .strict();

export const updateSchoolProfileSchema = z
  .object({
    school: z
      .object({
        name: z.string().trim().min(2).max(160).optional(),
        board: optionalNullableText(80),
        type: optionalNullableText(80),
        category: optionalNullableText(80),
        establishedYear: z.number().int().min(1000).max(currentYear).nullable().optional(),
        website: optionalNullableUrl,
        contactEmail: optionalNullableEmail,
        contactPhone: optionalNullableText(30),
        whatsappPhone: optionalNullableText(30),
        region: optionalNullableText(80),
        address: optionalNullableText(2000),
        addressJson: z.record(z.unknown()).nullable().optional(),
        logoUrl: optionalNullableUrl,
        faviconUrl: optionalNullableUrl,
        primaryColor: z
          .union([z.string().regex(/^#[0-9a-fA-F]{6}$/), z.literal(''), z.null()])
          .optional(),
        secondaryColor: z
          .union([z.string().regex(/^#[0-9a-fA-F]{6}$/), z.literal(''), z.null()])
          .optional(),
        defaultLanguage: optionalNullableText(40),
        publicWallEnabled: z.boolean().optional(),
        timezone: optionalText(64),
        profile: z.record(z.unknown()).nullable().optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, 'At least one school field is required'),
  })
  .strict();

export const schoolIdParamsSchema = z
  .object({
    schoolId: z.string().uuid(),
  })
  .strict();

export const listSchoolsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(160).optional(),
    status: z.enum(['ACTIVE', 'TRIAL', 'SUSPENDED', 'ARCHIVED']).optional(),
  })
  .strict();

export const listSchoolUsersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(160).optional(),
    kind: z.enum(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT']).optional(),
    status: z.enum(['INVITED', 'ACTIVE', 'INACTIVE', 'LOCKED', 'ARCHIVED']).optional(),
  })
  .strict();

export const inviteSchoolUserSchema = z
  .object({
    user: z
      .object({
        fullName: z.string().trim().min(2).max(160),
        email: z.string().trim().email().max(160),
        kind: z.enum(['PRINCIPAL', 'SCHOOL_ADMIN']),
      })
      .strict(),
  })
  .strict();

export const updateSchoolStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED']),
  })
  .strict();
