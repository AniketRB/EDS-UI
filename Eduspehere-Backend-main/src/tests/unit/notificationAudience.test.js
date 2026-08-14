import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildNotificationAudience,
  STUDENT_NOTIFICATION_EVENTS,
} from '@/domain/notifications/notificationAudience.js';

test('class-wide notifications store class targets without eager student deliveries', () => {
  const classSectionId = 'e57050f2-03f9-4e5b-9bf6-48cb2fea0a22';
  assert.deepEqual(
    buildNotificationAudience({ classSectionIds: [classSectionId, classSectionId] }),
    {
      allStudents: false,
      classAudiences: { create: [{ classSectionId }] },
    },
  );
});

test('school broadcasts and direct events retain distinct storage strategies', () => {
  assert.deepEqual(buildNotificationAudience({ allStudents: true }), { allStudents: true });
  assert.deepEqual(buildNotificationAudience({ studentIds: ['student-1', 'student-1'] }), {
    allStudents: false,
    recipients: { create: [{ studentId: 'student-1' }] },
  });
  assert.equal(STUDENT_NOTIFICATION_EVENTS.QUIZ_PUBLISHED, 'QUIZ_PUBLISHED');
  assert.equal(STUDENT_NOTIFICATION_EVENTS.RESOURCE_ASSIGNED, 'RESOURCE_ASSIGNED');
  assert.equal(STUDENT_NOTIFICATION_EVENTS.GROWTH_OBSERVATION, 'GROWTH_OBSERVATION');
  assert.deepEqual(Object.keys(STUDENT_NOTIFICATION_EVENTS).sort(), [
    'ANNOUNCEMENT',
    'CLASS_WALL_PUBLISHED',
    'ECHO_CLASS_WALL',
    'ECHO_SCHOOL_WALL',
    'GROWTH_OBSERVATION',
    'PLANNER_EVENT',
    'QUIZ_PUBLISHED',
    'RESOURCE_ASSIGNED',
    'SCHOOL_WALL_PUBLISHED',
    'SPARK_SCHEDULED',
    'SPARK_WALL_FEATURED',
    'TEACHER_NOTICE',
  ]);
});
