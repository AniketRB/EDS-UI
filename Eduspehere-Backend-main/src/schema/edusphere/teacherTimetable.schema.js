import { z } from 'zod';

const uuid = z.string().uuid();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must use 24-hour HH:mm format');

export const teacherTimetableWeekdays = Object.freeze([
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
]);

export const createTeacherTimetablePeriodSchema = z
  .object({
    period: z
      .object({
        classSectionId: uuid,
        classSubjectId: uuid,
        teacherUserId: uuid,
        weekday: z.enum(teacherTimetableWeekdays),
        startTime: time,
        endTime: time,
      })
      .strict(),
  })
  .strict()
  .superRefine(({ period }, context) => {
    if (period.endTime <= period.startTime) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['period', 'endTime'],
        message: 'End time must be after start time',
      });
    }
  });

export const listTeacherTimetablePeriodsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(100),
    state: z.enum(['ACTIVE', 'ARCHIVED', 'ALL']).default('ACTIVE'),
    weekday: z.enum(teacherTimetableWeekdays).optional(),
    classSectionId: uuid.optional(),
    teacherUserId: uuid.optional(),
  })
  .strict();

export const teacherTimetablePeriodParamsSchema = z.object({ periodId: uuid }).strict();
