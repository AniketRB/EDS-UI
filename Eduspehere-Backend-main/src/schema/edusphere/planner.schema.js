import { z } from 'zod';

const uuid = z.string().uuid();
const dateTime = z.string().datetime({ offset: true });
const plannerEventType = z.enum([
  'EXTRA_CLASS',
  'REMEDIAL',
  'SCHOOL_EVENT',
  'STAFF_MEETING',
  'OTHER',
]);

export const listPlannerEventsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    from: dateTime,
    to: dateTime,
    eventType: plannerEventType.optional(),
    classSectionId: uuid.optional(),
  })
  .strict()
  .superRefine(({ from, to }, context) => {
    const start = new Date(from);
    const end = new Date(to);
    if (start > end) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The from timestamp must be on or before the to timestamp',
        path: ['to'],
      });
    }
    if (end.getTime() - start.getTime() > 366 * 24 * 60 * 60 * 1000) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Planner ranges cannot exceed 366 days',
        path: ['to'],
      });
    }
  });

export const createPlannerEventSchema = z
  .object({
    event: z
      .object({
        eventType: plannerEventType,
        title: z.string().trim().min(2).max(180),
        description: z.string().trim().max(4000).nullable().optional(),
        startsAt: dateTime,
        endsAt: dateTime.nullable().optional(),
        classSectionId: uuid.nullable().optional(),
        notifiesStudents: z.boolean().default(false),
      })
      .strict(),
  })
  .strict()
  .superRefine(({ event }, context) => {
    if (event.endsAt && new Date(event.endsAt) <= new Date(event.startsAt)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The event end must be after its start',
        path: ['event', 'endsAt'],
      });
    }
    if (['EXTRA_CLASS', 'REMEDIAL'].includes(event.eventType) && !event.classSectionId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Extra and remedial classes require a class section',
        path: ['event', 'classSectionId'],
      });
    }
    if (event.notifiesStudents && !event.classSectionId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Student notifications require a class section',
        path: ['event', 'classSectionId'],
      });
    }
    if (event.eventType === 'STAFF_MEETING' && event.classSectionId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Staff meetings cannot target a student class',
        path: ['event', 'classSectionId'],
      });
    }
    if (event.eventType === 'STAFF_MEETING' && event.notifiesStudents) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Staff meetings cannot notify students',
        path: ['event', 'notifiesStudents'],
      });
    }
  });

export const plannerEventParamsSchema = z.object({ plannerEventId: uuid }).strict();
