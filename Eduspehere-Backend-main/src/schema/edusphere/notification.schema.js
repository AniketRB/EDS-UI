import { z } from 'zod';

const subjectSchema = z
  .string()
  .trim()
  .min(2)
  .max(180)
  .refine((value) => !/[\u0000-\u001f\u007f]/u.test(value), {
    message: 'Subject must be plain text without control characters',
  });

const bodySchema = z
  .string()
  .trim()
  .min(1)
  .max(5000)
  .refine((value) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value), {
    message: 'Message body contains unsupported control characters',
  });

const teacherNoticeSchema = z
  .object({
    targetType: z.enum(['WHOLE_CLASS', 'INDIVIDUAL_STUDENTS', 'ALL_MY_CLASSES']),
    classSectionId: z.string().uuid().optional(),
    studentUserIds: z.array(z.string().uuid()).max(250).default([]),
    subject: subjectSchema,
    urgent: z.boolean().default(false),
    body: bodySchema,
  })
  .strict()
  .superRefine((notice, context) => {
    if (new Set(notice.studentUserIds).size !== notice.studentUserIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['studentUserIds'],
        message: 'Student targets must be unique',
      });
    }

    if (notice.targetType === 'WHOLE_CLASS') {
      if (!notice.classSectionId) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['classSectionId'],
          message: 'Whole-class notices require a class',
        });
      }
      if (notice.studentUserIds.length > 0) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['studentUserIds'],
          message: 'Whole-class notices cannot include individual student targets',
        });
      }
    }

    if (notice.targetType === 'INDIVIDUAL_STUDENTS') {
      if (!notice.classSectionId) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['classSectionId'],
          message: 'Individual notices require a class',
        });
      }
      if (notice.studentUserIds.length === 0) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['studentUserIds'],
          message: 'Select at least one student',
        });
      }
    }

    if (notice.targetType === 'ALL_MY_CLASSES') {
      if (notice.classSectionId) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['classSectionId'],
          message: 'All-classes notices cannot include a single class target',
        });
      }
      if (notice.studentUserIds.length > 0) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['studentUserIds'],
          message: 'All-classes notices cannot include individual student targets',
        });
      }
    }
  });

export const createTeacherNoticeSchema = z.object({ notice: teacherNoticeSchema }).strict();

export const listNotificationsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    category: z
      .enum(['ACADEMIC', 'SPARK_ECHO', 'SCHOOL_NOTICE', 'TEACHER_UPDATE', 'SYSTEM'])
      .optional(),
    readState: z.enum(['ALL', 'READ', 'UNREAD']).default('ALL'),
    urgent: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
  })
  .strict();

export const listSentTeacherNoticesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    urgent: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
    search: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const notificationRecipientParamsSchema = z
  .object({ recipientId: z.string().uuid() })
  .strict();
