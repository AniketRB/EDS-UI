import { z } from 'zod';

const uuid = z.string().uuid();
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a date in YYYY-MM-DD format')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Invalid date');

const termSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    startsOn: dateOnly,
    endsOn: dateOnly,
    sortOrder: z.number().int().min(0).max(100).default(0),
  })
  .strict()
  .refine((term) => term.startsOn <= term.endsOn, {
    message: 'Term end date must be on or after its start date',
    path: ['endsOn'],
  });

const updateTermSchema = z
  .object({
    id: uuid.optional(),
    name: z.string().trim().min(1).max(60),
    startsOn: dateOnly,
    endsOn: dateOnly,
    sortOrder: z.number().int().min(0).max(100).default(0),
  })
  .strict()
  .refine((term) => term.startsOn <= term.endsOn, {
    message: 'Term end date must be on or after its start date',
    path: ['endsOn'],
  });

export const schoolAcademicParamsSchema = z
  .object({
    schoolId: uuid,
  })
  .strict();

export const academicYearParamsSchema = z
  .object({
    academicYearId: uuid,
  })
  .strict();

export const systemAdminAcademicYearParamsSchema = z
  .object({
    schoolId: uuid,
    academicYearId: uuid,
  })
  .strict();

export const createAcademicYearSchema = z
  .object({
    academicYear: z
      .object({
        name: z.string().trim().min(2).max(40),
        startsOn: dateOnly,
        endsOn: dateOnly,
        isCurrent: z.boolean().default(false),
        terms: z.array(termSchema).max(12).default([]),
      })
      .strict(),
  })
  .strict()
  .superRefine(({ academicYear }, ctx) => {
    if (academicYear.startsOn > academicYear.endsOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Academic year end date must be on or after its start date',
        path: ['academicYear', 'endsOn'],
      });
    }

    const names = new Set();
    for (const [index, term] of academicYear.terms.entries()) {
      const normalizedName = term.name.toLowerCase();
      if (names.has(normalizedName)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Term names must be unique within an academic year',
          path: ['academicYear', 'terms', index, 'name'],
        });
      }
      names.add(normalizedName);
      if (term.startsOn < academicYear.startsOn || term.endsOn > academicYear.endsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Term dates must fall within the academic year',
          path: ['academicYear', 'terms', index],
        });
      }
    }
  });

export const updateAcademicYearSchema = z
  .object({
    academicYear: z
      .object({
        name: z.string().trim().min(2).max(40),
        startsOn: dateOnly,
        endsOn: dateOnly,
        isCurrent: z.boolean(),
        terms: z.array(updateTermSchema).max(12),
      })
      .strict(),
  })
  .strict()
  .superRefine(({ academicYear }, ctx) => {
    if (academicYear.startsOn > academicYear.endsOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Academic year end date must be on or after its start date',
        path: ['academicYear', 'endsOn'],
      });
    }

    const names = new Set();
    const ids = new Set();
    for (const [index, term] of academicYear.terms.entries()) {
      const normalizedName = term.name.toLowerCase();
      if (names.has(normalizedName)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Term names must be unique within an academic year',
          path: ['academicYear', 'terms', index, 'name'],
        });
      }
      names.add(normalizedName);
      if (term.id && ids.has(term.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'A term cannot appear more than once',
          path: ['academicYear', 'terms', index, 'id'],
        });
      }
      if (term.id) ids.add(term.id);
      if (term.startsOn < academicYear.startsOn || term.endsOn > academicYear.endsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Term dates must fall within the academic year',
          path: ['academicYear', 'terms', index],
        });
      }
    }
  });

export const createGradeLevelSchema = z
  .object({
    gradeLevel: z
      .object({
        name: z.string().trim().min(1).max(80),
        gradeNumber: z.number().int().min(-2).max(12),
        sortOrder: z.number().int().min(0).max(100).optional(),
      })
      .strict(),
  })
  .strict();

export const createSectionSchema = z
  .object({
    section: z
      .object({
        name: z.string().trim().min(1).max(40),
        sortOrder: z.number().int().min(0).max(100).optional(),
      })
      .strict(),
  })
  .strict();

export const createClassSectionSchema = z
  .object({
    classSection: z
      .object({
        academicYearId: uuid,
        gradeLevelId: uuid,
        sectionId: uuid,
        displayName: z.string().trim().min(1).max(80).optional(),
        roomNo: z.string().trim().max(40).nullable().optional(),
        capacity: z.number().int().min(1).max(500).nullable().optional(),
      })
      .strict(),
  })
  .strict();

export const createSubjectSchema = z
  .object({
    subject: z
      .object({
        name: z.string().trim().min(1).max(120),
        code: z.string().trim().min(1).max(40).nullable().optional(),
        description: z.string().trim().max(2000).nullable().optional(),
      })
      .strict(),
  })
  .strict();

export const createClassSubjectSchema = z
  .object({
    classSubject: z
      .object({
        classSectionId: uuid,
        subjectId: uuid,
        isCore: z.boolean().default(true),
        sortOrder: z.number().int().min(0).max(100).default(0),
      })
      .strict(),
  })
  .strict();
