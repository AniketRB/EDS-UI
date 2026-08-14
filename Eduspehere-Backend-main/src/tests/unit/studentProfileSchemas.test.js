import assert from 'node:assert/strict';
import test from 'node:test';
import { updateOwnStudentProfileSchema } from '@/schema/edusphere/studentProfile.schema.js';

test('student self-editing owns bounded personal, guardian, aspiration, and interest fields', () => {
  assert.deepEqual(
    updateOwnStudentProfileSchema.parse({
      profile: { aspiration: 'Build accessible technology', interests: ['Robotics', 'Music'] },
    }),
    { profile: { aspiration: 'Build accessible technology', interests: ['Robotics', 'Music'] } },
  );
  assert.throws(() =>
    updateOwnStudentProfileSchema.parse({ profile: { fullName: 'Changed by student' } }),
  );
  assert.throws(() =>
    updateOwnStudentProfileSchema.parse({ profile: { interests: ['Music', 'music'] } }),
  );
  assert.deepEqual(
    updateOwnStudentProfileSchema.parse({
      profile: {
        phone: '+91 9876543210',
        gender: 'NOT_DISCLOSED',
        dateOfBirth: '2012-08-08',
        guardianName: 'Parent Name',
        guardianPhone: '+91 9876543211',
      },
    }).profile,
    {
      phone: '+91 9876543210',
      gender: 'NOT_DISCLOSED',
      dateOfBirth: new Date('2012-08-08'),
      guardianName: 'Parent Name',
      guardianPhone: '+91 9876543211',
    },
  );
});
