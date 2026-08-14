import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  createAcademicYearSchema,
  createClassSectionSchema,
  createGradeLevelSchema,
  updateAcademicYearSchema,
} from '@/schema/edusphere/academicSetup.schema.js';

test('academic year requires real ordered dates and contained unique terms', () => {
  const parsed = createAcademicYearSchema.parse({
    academicYear: {
      name: '2026-27',
      startsOn: '2026-04-01',
      endsOn: '2027-03-31',
      isCurrent: true,
      terms: [
        { name: 'Term 1', startsOn: '2026-04-01', endsOn: '2026-09-30' },
        { name: 'Term 2', startsOn: '2026-10-01', endsOn: '2027-03-31', sortOrder: 2 },
      ],
    },
  });
  assert.equal(parsed.academicYear.terms[0].sortOrder, 0);
  assert.throws(() =>
    createAcademicYearSchema.parse({
      academicYear: {
        name: 'Invalid',
        startsOn: '2026-02-31',
        endsOn: '2026-03-31',
      },
    }),
  );
  assert.throws(() =>
    createAcademicYearSchema.parse({
      academicYear: {
        name: 'Invalid terms',
        startsOn: '2026-04-01',
        endsOn: '2027-03-31',
        terms: [
          { name: 'Term 1', startsOn: '2026-04-01', endsOn: '2026-09-30' },
          { name: 'term 1', startsOn: '2026-10-01', endsOn: '2027-03-31' },
        ],
      },
    }),
  );
});

test('academic year updates retain bounded term identities and reject duplicate ids', () => {
  const termId = crypto.randomUUID();
  const input = {
    academicYear: {
      name: '2026-27 revised',
      startsOn: '2026-04-01',
      endsOn: '2027-03-31',
      isCurrent: true,
      terms: [
        {
          id: termId,
          name: 'Semester 1',
          startsOn: '2026-04-01',
          endsOn: '2026-09-30',
          sortOrder: 1,
        },
      ],
    },
  };

  assert.equal(updateAcademicYearSchema.parse(input).academicYear.terms[0].id, termId);
  assert.throws(() =>
    updateAcademicYearSchema.parse({
      academicYear: {
        ...input.academicYear,
        terms: [input.academicYear.terms[0], input.academicYear.terms[0]],
      },
    }),
  );
  assert.throws(() =>
    updateAcademicYearSchema.parse({
      academicYear: { ...input.academicYear, isLocked: false },
    }),
  );
});

test('academic setup creation schemas reject tenant IDs and unsupported fields', () => {
  assert.equal(
    createGradeLevelSchema.parse({ gradeLevel: { name: 'Grade 8', gradeNumber: 8 } }).gradeLevel
      .gradeNumber,
    8,
  );
  assert.throws(() =>
    createGradeLevelSchema.parse({
      gradeLevel: { schoolId: crypto.randomUUID(), name: 'Grade 8', gradeNumber: 8 },
    }),
  );
  assert.throws(() =>
    createClassSectionSchema.parse({
      classSection: {
        academicYearId: crypto.randomUUID(),
        gradeLevelId: crypto.randomUUID(),
        sectionId: crypto.randomUUID(),
        capacity: 0,
      },
    }),
  );
});
