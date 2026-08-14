import { z } from 'zod';
import {
  CREATABLE_RESOURCE_ACTIVITY_TYPES,
  RESOURCE_ACTIVITY_TYPES,
  RESPONSE_ACTIVITY_TYPES,
} from '@/domain/resources/activityPolicy.js';

const uuid = z.string().uuid();
const webUrl = z
  .string()
  .url()
  .max(2000)
  .refine((value) => ['http:', 'https:'].includes(new URL(value).protocol));
export const resourceTypes = RESOURCE_ACTIVITY_TYPES;
export const responseActivityTypes = RESPONSE_ACTIVITY_TYPES;

export const listResourcesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    type: z.enum(resourceTypes).optional(),
    state: z.enum(['ACTIVE', 'ARCHIVED', 'ALL']).default('ACTIVE'),
  })
  .strict();

export const createResourceSchema = z
  .object({
    resource: z
      .object({
        type: z.enum(CREATABLE_RESOURCE_ACTIVITY_TYPES),
        targetType: z.enum(['WHOLE_CLASS', 'INDIVIDUAL_STUDENTS', 'ALL_MY_CLASSES']),
        classSectionId: uuid.nullable().optional(),
        classSubjectId: uuid.nullable().optional(),
        studentUserIds: z.array(uuid).max(250).default([]),
        title: z.string().trim().min(2).max(180),
        body: z.string().trim().max(10000).nullable().optional(),
        pollOptions: z.array(z.string().trim().min(1).max(160)).min(2).max(10).optional(),
        attachmentAssetId: uuid.nullable().optional(),
        externalUrl: webUrl.nullable().optional(),
        deadline: z.string().datetime({ offset: true }).nullable().optional(),
      })
      .strict(),
  })
  .strict()
  .superRefine(({ resource }, context) => {
    if (
      !resource.body &&
      !resource.attachmentAssetId &&
      !resource.externalUrl &&
      resource.type !== 'POLL'
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Body, an allowed external link, or a Media Vault attachment is required',
        path: ['resource'],
      });
    }
    if (resource.type === 'POLL') {
      if (!resource.pollOptions || resource.pollOptions.length < 2) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Poll activities require at least two options',
          path: ['resource', 'pollOptions'],
        });
      } else if (
        new Set(resource.pollOptions.map((option) => option.toLocaleLowerCase())).size !==
        resource.pollOptions.length
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Poll options must be unique',
          path: ['resource', 'pollOptions'],
        });
      }
    } else if (resource.pollOptions?.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Poll options are accepted only for Poll activities',
        path: ['resource', 'pollOptions'],
      });
    }
    if (resource.externalUrl && !['LINK', 'VIDEO'].includes(resource.type)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'External links are accepted only for Link or Video activities',
        path: ['resource', 'externalUrl'],
      });
    }
    if (resource.externalUrl && resource.attachmentAssetId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Choose either an external link or a Media Vault attachment',
        path: ['resource', 'externalUrl'],
      });
    }
    if (responseActivityTypes.includes(resource.type) && !resource.deadline) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Response-based learning activities require a deadline',
        path: ['resource', 'deadline'],
      });
    }
    if (!responseActivityTypes.includes(resource.type) && resource.deadline) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Only response-based learning activities accept a deadline',
        path: ['resource', 'deadline'],
      });
    }
    if (
      ['WHOLE_CLASS', 'INDIVIDUAL_STUDENTS'].includes(resource.targetType) &&
      !resource.classSectionId
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A class section is required for this target',
        path: ['resource', 'classSectionId'],
      });
    }
    if (resource.targetType === 'ALL_MY_CLASSES' && resource.classSectionId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'All-my-classes targeting derives classes from teacher assignments',
        path: ['resource', 'classSectionId'],
      });
    }
    if (resource.targetType === 'INDIVIDUAL_STUDENTS' && resource.studentUserIds.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one student is required',
        path: ['resource', 'studentUserIds'],
      });
    }
    if (resource.targetType !== 'INDIVIDUAL_STUDENTS' && resource.studentUserIds.length > 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Student targets are accepted only for individual targeting',
        path: ['resource', 'studentUserIds'],
      });
    }
    if (new Set(resource.studentUserIds).size !== resource.studentUserIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Student targets must be unique',
        path: ['resource', 'studentUserIds'],
      });
    }
  });

export const resourceParamsSchema = z.object({ resourceId: uuid }).strict();

export const homeworkSubmissionParamsSchema = z
  .object({ resourceId: uuid, submissionId: uuid })
  .strict();

export const listHomeworkSubmissionsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(['ALL', 'PENDING', 'SUBMITTED', 'LATE', 'REVIEWED']).default('ALL'),
  })
  .strict();

export const submitHomeworkSchema = z
  .object({
    submission: z
      .object({
        response: z.string().trim().max(10000).nullable().optional(),
        attachmentAssetId: uuid.nullable().optional(),
        pollOptionId: z.string().trim().min(1).max(80).nullable().optional(),
      })
      .strict()
      .refine((value) => value.response || value.attachmentAssetId || value.pollOptionId, {
        message: 'Response, poll option, or a Media Vault attachment is required',
      }),
  })
  .strict();

export const reviewHomeworkSchema = z
  .object({
    review: z.object({ feedback: z.string().trim().max(4000).nullable().optional() }).strict(),
  })
  .strict();
