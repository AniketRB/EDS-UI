import { z } from 'zod';

const uuid = z.string().uuid();
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a date in YYYY-MM-DD format')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Invalid date');

const assignmentWindow = {
  startsOn: dateOnly.nullable().optional(),
  endsOn: dateOnly.nullable().optional(),
};

const validateWindow = (value, context, pathPrefix) => {
  if (value.startsOn && value.endsOn && value.startsOn > value.endsOn) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'End date must be on or after the start date',
      path: [pathPrefix, 'endsOn'],
    });
  }
};

export const classRelationshipParamsSchema = z.object({ classSectionId: uuid }).strict();

export const systemAdminClassRelationshipParamsSchema = z
  .object({ schoolId: uuid, classSectionId: uuid })
  .strict();

export const createTeacherAssignmentSchema = z
  .object({
    assignment: z
      .object({
        teacherUserId: uuid,
        classSectionId: uuid,
        role: z.enum(['CLASS_TEACHER', 'SUBJECT_TEACHER', 'CO_TEACHER', 'SUBSTITUTE']),
        isPrimary: z.boolean().default(false),
        ...assignmentWindow,
      })
      .strict(),
  })
  .strict()
  .superRefine(({ assignment }, context) => {
    validateWindow(assignment, context, 'assignment');
    if (assignment.role === 'CLASS_TEACHER' && !assignment.isPrimary) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A class teacher assignment must be primary',
        path: ['assignment', 'isPrimary'],
      });
    }
    if (assignment.role !== 'CLASS_TEACHER' && assignment.isPrimary) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Only the class teacher assignment may be primary',
        path: ['assignment', 'isPrimary'],
      });
    }
  });

export const createSubjectTeacherMappingSchema = z
  .object({
    mapping: z
      .object({
        teacherUserId: uuid,
        classSubjectId: uuid,
        isPrimary: z.boolean().default(false),
        ...assignmentWindow,
      })
      .strict(),
  })
  .strict()
  .superRefine(({ mapping }, context) => validateWindow(mapping, context, 'mapping'));

export const createStudentEnrollmentSchema = z
  .object({
    enrollment: z
      .object({
        studentUserId: uuid,
        classSectionId: uuid,
        rollNo: z.string().trim().min(1).max(40).nullable().optional(),
        joinedOn: dateOnly.nullable().optional(),
      })
      .strict(),
  })
  .strict();

export const moveStudentEnrollmentSchema = z
  .object({
    movement: z
      .object({
        studentUserId: uuid,
        toClassSectionId: uuid,
        joinedOn: dateOnly,
        rollNo: z.string().trim().min(1).max(40).nullable().optional(),
      })
      .strict(),
  })
  .strict();
