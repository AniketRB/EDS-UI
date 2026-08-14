import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createTeacherNoticeSchema,
  listNotificationsQuerySchema,
  listSentTeacherNoticesQuerySchema,
  notificationRecipientParamsSchema,
} from '@/schema/edusphere/notification.schema.js';

const classSectionId = 'db05b2c3-736c-4566-b501-2a919ffb0423';
const studentUserId = '2175bd1d-f748-40f0-ac07-10a7fa211126';

test('teacher notice commands are strict and require audience-specific targets', () => {
  assert.deepEqual(
    createTeacherNoticeSchema.parse({
      notice: {
        targetType: 'WHOLE_CLASS',
        classSectionId,
        subject: '  Science lab reminder  ',
        body: '  Bring the completed worksheet.  ',
      },
    }),
    {
      notice: {
        targetType: 'WHOLE_CLASS',
        classSectionId,
        studentUserIds: [],
        subject: 'Science lab reminder',
        urgent: false,
        body: 'Bring the completed worksheet.',
      },
    },
  );
  assert.equal(
    createTeacherNoticeSchema.safeParse({
      notice: {
        targetType: 'INDIVIDUAL_STUDENTS',
        classSectionId,
        studentUserIds: [studentUserId],
        subject: 'Portfolio follow-up',
        urgent: true,
        body: 'Please bring your portfolio tomorrow.',
      },
    }).success,
    true,
  );
  assert.equal(
    createTeacherNoticeSchema.safeParse({
      notice: {
        targetType: 'ALL_MY_CLASSES',
        subject: 'Weekly preparation',
        body: 'Review the shared study plan before Monday.',
      },
    }).success,
    true,
  );

  const invalidNotices = [
    {
      targetType: 'WHOLE_CLASS',
      subject: 'Missing class',
      body: 'This must not be accepted.',
    },
    {
      targetType: 'INDIVIDUAL_STUDENTS',
      classSectionId,
      subject: 'Missing students',
      body: 'This must not be accepted.',
    },
    {
      targetType: 'ALL_MY_CLASSES',
      classSectionId,
      subject: 'Hidden class',
      body: 'This must not be accepted.',
    },
    {
      targetType: 'INDIVIDUAL_STUDENTS',
      classSectionId,
      studentUserIds: [studentUserId, studentUserId],
      subject: 'Duplicate students',
      body: 'This must not be accepted.',
    },
    {
      targetType: 'WHOLE_CLASS',
      classSectionId,
      subject: 'Invalid\u0000subject',
      body: 'This must not be accepted.',
    },
    {
      targetType: 'WHOLE_CLASS',
      classSectionId,
      subject: 'Spoofed tenant',
      body: 'This must not be accepted.',
      schoolId: classSectionId,
    },
  ];
  invalidNotices.forEach((notice) => {
    assert.equal(createTeacherNoticeSchema.safeParse({ notice }).success, false);
  });
  assert.equal(
    createTeacherNoticeSchema.safeParse({
      notice: {
        targetType: 'WHOLE_CLASS',
        classSectionId,
        subject: 'Spoofed teacher',
        body: 'This must not be accepted.',
      },
      teacherUserId: studentUserId,
    }).success,
    false,
  );
});

test('notification filters coerce bounded pagination and booleans', () => {
  assert.deepEqual(listNotificationsQuerySchema.parse({}), {
    page: 1,
    limit: 20,
    readState: 'ALL',
  });
  assert.deepEqual(
    listNotificationsQuerySchema.parse({
      page: '2',
      limit: '50',
      category: 'SCHOOL_NOTICE',
      readState: 'UNREAD',
      urgent: 'false',
    }),
    {
      page: 2,
      limit: 50,
      category: 'SCHOOL_NOTICE',
      readState: 'UNREAD',
      urgent: false,
    },
  );
  assert.equal(listNotificationsQuerySchema.safeParse({ limit: 101 }).success, false);
  assert.equal(listNotificationsQuerySchema.safeParse({ urgent: '1' }).success, false);
  assert.equal(listNotificationsQuerySchema.safeParse({ unknown: 'value' }).success, false);
});

test('sent notice filters are strict, bounded, and normalized', () => {
  assert.deepEqual(listSentTeacherNoticesQuerySchema.parse({}), {
    page: 1,
    limit: 20,
  });
  assert.deepEqual(
    listSentTeacherNoticesQuerySchema.parse({
      page: '2',
      limit: '50',
      urgent: 'true',
      search: '  science  ',
    }),
    { page: 2, limit: 50, urgent: true, search: 'science' },
  );
  assert.equal(
    listSentTeacherNoticesQuerySchema.safeParse({ schoolId: classSectionId }).success,
    false,
  );
});

test('notification recipient identifiers must be UUIDs and params are strict', () => {
  const recipientId = '7df469f4-46b4-4eac-9322-6d354a143cf0';
  assert.deepEqual(notificationRecipientParamsSchema.parse({ recipientId }), { recipientId });
  assert.equal(
    notificationRecipientParamsSchema.safeParse({ recipientId: 'not-a-uuid' }).success,
    false,
  );
  assert.equal(
    notificationRecipientParamsSchema.safeParse({ recipientId, schoolId: recipientId }).success,
    false,
  );
});
