import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDropSubmissionSchema,
  updateSchoolDropSchema,
} from '@/schema/edusphere/drop.schema.js';

test('anonymous Drop input is strict and bounded', () => {
  assert.deepEqual(
    createDropSubmissionSchema.parse({
      categorySlug: 'bullying-safety',
      text: 'I need help with a safety concern.',
    }),
    {
      categorySlug: 'bullying-safety',
      text: 'I need help with a safety concern.',
    },
  );
  assert.throws(() =>
    createDropSubmissionSchema.parse({
      categorySlug: 'ideas',
      text: 'short',
      userId: 'must-not-be-accepted',
    }),
  );
});

test('addressing a Drop requires a public accountability note', () => {
  assert.throws(() => updateSchoolDropSchema.parse({ status: 'ADDRESSED' }));
  assert.equal(
    updateSchoolDropSchema.parse({
      status: 'ADDRESSED',
      addressedPublicNote: 'The school has completed a review and taken action.',
    }).status,
    'ADDRESSED',
  );
});
