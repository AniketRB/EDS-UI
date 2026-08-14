import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import { prisma } from '@/config/app.config.js';
import {
  ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES,
  ANNOUNCEMENT_SOURCE_TYPE,
} from '@/domain/notifications/announcementAckReminder.js';
import { AnnouncementService } from '@/services/v1/announcement.service.js';
import { NotificationInboxService } from '@/services/v1/notificationInbox.service.js';
import {
  ANNOUNCEMENT_ACK_REMINDER_NOTIFICATION,
  ReminderAutomationService,
} from '@/services/v1/reminderAutomation.service.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';

const HOUR_MS = 60 * 60 * 1000;

let school;
let foreignSchool;
let principal;
let teacher;
let studentAcknowledged;
let studentLaterAcknowledged;
let studentInactive;
let foreignTeacher;
let announcement;
let originalNotification;
let originalDeliveries;
let publishedAt;
let secretTitle;
let secretBody;

const createTenantUser = ({ schoolId, kind, label }) =>
  prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      status: 'ACTIVE',
      ...(kind === 'PRINCIPAL'
        ? { adminProfile: { create: { schoolId, kind } } }
        : kind === 'TEACHER'
          ? { teacherProfile: { create: { schoolId } } }
          : { studentProfile: { create: { schoolId } } }),
    },
    include: { studentProfile: true },
  });

const reminderNotification = (sourceType) =>
  prisma.notification.findFirst({
    where: { schoolId: school.id, sourceType, sourceId: announcement.id },
    include: { recipients: { orderBy: { id: 'asc' } } },
  });

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  const platformAdmin = await prisma.user.findFirst({
    where: { kind: 'SYSTEM_ADMIN', schoolId: null },
  });
  assert.ok(platformAdmin, 'The isolated database must be seeded with a SystemAdmin');

  const suffix = crypto.randomUUID().slice(0, 8);
  school = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Announcement Reminder ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  foreignSchool = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Announcement Reminder Foreign ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;

  [
    principal,
    teacher,
    studentAcknowledged,
    studentLaterAcknowledged,
    studentInactive,
    foreignTeacher,
  ] = await Promise.all([
    createTenantUser({ schoolId: school.id, kind: 'PRINCIPAL', label: 'Reminder Principal' }),
    createTenantUser({ schoolId: school.id, kind: 'TEACHER', label: 'Reminder Teacher' }),
    createTenantUser({
      schoolId: school.id,
      kind: 'STUDENT',
      label: 'Reminder Student Acknowledged',
    }),
    createTenantUser({
      schoolId: school.id,
      kind: 'STUDENT',
      label: 'Reminder Student Later Acknowledged',
    }),
    createTenantUser({
      schoolId: school.id,
      kind: 'STUDENT',
      label: 'Reminder Student Inactive',
    }),
    createTenantUser({
      schoolId: foreignSchool.id,
      kind: 'TEACHER',
      label: 'Foreign Reminder Teacher',
    }),
  ]);

  secretTitle = `Private urgent title ${crypto.randomUUID()}`;
  secretBody = `Private urgent body ${crypto.randomUUID()}`;
  announcement = (
    await AnnouncementService.create(
      {
        target: 'ALL',
        priority: 'URGENT',
        title: secretTitle,
        body: secretBody,
        classSectionIds: [],
        expiresAt: new Date(Date.now() + 7 * 24 * HOUR_MS).toISOString(),
      },
      principal,
      crypto.randomUUID(),
    )
  ).announcement;
  originalNotification = await prisma.notification.findFirstOrThrow({
    where: {
      schoolId: school.id,
      sourceType: ANNOUNCEMENT_SOURCE_TYPE,
      sourceId: announcement.id,
    },
    include: { recipients: true },
  });
  assert.equal(originalNotification.recipients.length, 4);

  await prisma.notificationRecipient.create({
    data: { notificationId: originalNotification.id, userId: foreignTeacher.id },
  });
  await prisma.user.update({
    where: { id: studentInactive.id },
    data: { status: 'INACTIVE' },
  });
  publishedAt = new Date(Date.now() - HOUR_MS);
  await prisma.announcement.update({
    where: { id: announcement.id },
    data: { publishedAt },
  });

  originalDeliveries = await prisma.notificationRecipient.findMany({
    where: { notificationId: originalNotification.id },
  });
  const acknowledgedDelivery = originalDeliveries.find(
    ({ studentId }) => studentId === studentAcknowledged.studentProfile.id,
  );
  assert.ok(acknowledgedDelivery);
  await NotificationInboxService.acknowledge(acknowledgedDelivery.id, studentAcknowledged);
});

after(async () => {
  await prisma.$disconnect();
});

test('urgent acknowledgement reminders are exact, recipient-safe, retry-safe, and permanent', async () => {
  const beforeThreshold =
    await ReminderAutomationService.processAnnouncementAcknowledgementReminders({
      schoolId: school.id,
      now: new Date(publishedAt.getTime() + 24 * HOUR_MS - 1),
    });
  assert.equal(beforeThreshold.candidateCount, 0);

  const stageOneRuns = await Promise.all([
    ReminderAutomationService.processAnnouncementAcknowledgementReminders({
      schoolId: school.id,
      now: new Date(publishedAt.getTime() + 24 * HOUR_MS),
    }),
    ReminderAutomationService.processAnnouncementAcknowledgementReminders({
      schoolId: school.id,
      now: new Date(publishedAt.getTime() + 24 * HOUR_MS),
    }),
  ]);
  assert.equal(
    stageOneRuns.reduce((sum, result) => sum + result.createdCount, 0),
    1,
  );

  const stageOne = await reminderNotification(ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES[0]);
  assert.ok(stageOne);
  assert.deepEqual(
    {
      category: stageOne.category,
      title: stageOne.title,
      body: stageOne.body,
      urgent: stageOne.urgent,
    },
    ANNOUNCEMENT_ACK_REMINDER_NOTIFICATION,
  );
  assert.deepEqual(
    new Set(stageOne.recipients.map(({ studentId, userId }) => studentId ?? userId)),
    new Set([studentLaterAcknowledged.studentProfile.id, teacher.id]),
  );
  assert.equal(JSON.stringify(stageOne).includes(secretTitle), false);
  assert.equal(JSON.stringify(stageOne).includes(secretBody), false);

  const stageOneReplay = await ReminderAutomationService.sendAnnouncementAcknowledgementReminder({
    schoolId: school.id,
    announcementId: announcement.id,
    stage: 1,
    now: new Date(publishedAt.getTime() + 24 * HOUR_MS),
  });
  assert.equal(stageOneReplay.outcome, 'REPLAY');
  assert.equal(stageOneReplay.notificationId, stageOne.id);
  assert.equal(
    (
      await ReminderAutomationService.sendAnnouncementAcknowledgementReminder({
        schoolId: foreignSchool.id,
        announcementId: announcement.id,
        stage: 1,
        now: new Date(publishedAt.getTime() + 24 * HOUR_MS),
      })
    ).outcome,
    'NOT_ELIGIBLE',
  );

  const studentStageOne = stageOne.recipients.find(
    ({ studentId }) => studentId === studentLaterAcknowledged.studentProfile.id,
  );
  assert.ok(studentStageOne);
  await NotificationInboxService.acknowledge(studentStageOne.id, studentLaterAcknowledged);
  const studentRelated = await prisma.notificationRecipient.findMany({
    where: {
      studentId: studentLaterAcknowledged.studentProfile.id,
      notification: {
        schoolId: school.id,
        sourceId: announcement.id,
        sourceType: { in: [ANNOUNCEMENT_SOURCE_TYPE, ...ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES] },
      },
    },
  });
  assert.equal(studentRelated.length, 2);
  assert.equal(
    studentRelated.every(({ acknowledgedAt, readAt }) => acknowledgedAt && readAt),
    true,
  );

  const stageTwoRuns = await Promise.all([
    ReminderAutomationService.processAnnouncementAcknowledgementReminders({
      schoolId: school.id,
      now: new Date(publishedAt.getTime() + 48 * HOUR_MS),
    }),
    ReminderAutomationService.processAnnouncementAcknowledgementReminders({
      schoolId: school.id,
      now: new Date(publishedAt.getTime() + 48 * HOUR_MS),
    }),
  ]);
  assert.equal(
    stageTwoRuns.reduce((sum, result) => sum + result.createdCount, 0),
    1,
  );

  const stageTwo = await reminderNotification(ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES[1]);
  assert.ok(stageTwo);
  assert.equal(stageTwo.recipients.length, 1);
  assert.equal(stageTwo.recipients[0].userId, teacher.id);
  const teacherOriginal = originalDeliveries.find(({ userId }) => userId === teacher.id);
  assert.ok(teacherOriginal);
  await NotificationInboxService.acknowledge(teacherOriginal.id, teacher);
  const teacherRelated = await prisma.notificationRecipient.findMany({
    where: {
      userId: teacher.id,
      notification: {
        schoolId: school.id,
        sourceId: announcement.id,
        sourceType: { in: [ANNOUNCEMENT_SOURCE_TYPE, ...ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES] },
      },
    },
  });
  assert.equal(teacherRelated.length, 3);
  assert.equal(
    teacherRelated.every(({ acknowledgedAt, readAt }) => acknowledgedAt && readAt),
    true,
  );

  const settledScan = await ReminderAutomationService.processAnnouncementAcknowledgementReminders({
    schoolId: school.id,
    now: new Date(publishedAt.getTime() + 72 * HOUR_MS),
  });
  assert.equal(settledScan.candidateCount, 0);
  assert.equal(
    await prisma.notification.count({
      where: {
        schoolId: school.id,
        sourceId: announcement.id,
        sourceType: { in: ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES },
      },
    }),
    2,
  );

  const refreshedOriginal = await prisma.notificationRecipient.findMany({
    where: { notificationId: originalNotification.id },
  });
  const reminderCountByRecipient = new Map(
    refreshedOriginal.map(({ studentId, userId, reminderCount }) => [
      studentId ?? userId,
      reminderCount,
    ]),
  );
  assert.equal(reminderCountByRecipient.get(studentAcknowledged.studentProfile.id), 0);
  assert.equal(reminderCountByRecipient.get(studentLaterAcknowledged.studentProfile.id), 1);
  assert.equal(reminderCountByRecipient.get(studentInactive.studentProfile.id), 0);
  assert.equal(reminderCountByRecipient.get(teacher.id), 2);
  assert.equal(reminderCountByRecipient.get(foreignTeacher.id), 0);
  assert.equal(Math.max(...reminderCountByRecipient.values()), 2);

  const permanentInbox = await NotificationInboxService.list(
    { page: 1, limit: 20, category: 'SCHOOL_NOTICE', readState: null, urgent: true },
    studentLaterAcknowledged,
  );
  const relatedInbox = permanentInbox.items.filter(({ sourceId }) => sourceId === announcement.id);
  assert.equal(relatedInbox.length, 2);
  assert.equal(
    relatedInbox.every(({ archivedAt }) => archivedAt === null),
    true,
  );
  assert.equal(JSON.stringify(relatedInbox).includes('reminderCount'), false);

  const audits = await prisma.auditLog.findMany({
    where: {
      schoolId: school.id,
      entityType: 'Announcement',
      entityId: announcement.id,
      metadata: { path: ['source'], equals: 'scheduled-announcement-ack-reminder' },
    },
    orderBy: { createdAt: 'asc' },
  });
  assert.equal(audits.length, 2);
  assert.equal(
    audits.every(({ actorUserId }) => actorUserId === null),
    true,
  );
  assert.deepEqual(
    audits.map(({ after: snapshot }) => snapshot.reminderStage),
    [1, 2],
  );
  assert.deepEqual(
    audits.map(({ after: snapshot }) => Object.keys(snapshot).sort()),
    [
      ['recipientCount', 'reminderNotificationId', 'reminderStage', 'thresholdHours'],
      ['recipientCount', 'reminderNotificationId', 'reminderStage', 'thresholdHours'],
    ],
  );
  const serializedAudits = JSON.stringify(audits);
  assert.equal(serializedAudits.includes(secretTitle), false);
  assert.equal(serializedAudits.includes(secretBody), false);
});

test('concurrent acknowledgement and reminder creation settle every resulting delivery', async () => {
  const concurrent = (
    await AnnouncementService.create(
      {
        target: 'TEACHERS_ONLY',
        priority: 'URGENT',
        title: 'Concurrent acknowledgement fixture',
        body: 'The final delivery state must not depend on transaction ordering.',
        classSectionIds: [],
        expiresAt: new Date(Date.now() + 7 * 24 * HOUR_MS).toISOString(),
      },
      principal,
      crypto.randomUUID(),
    )
  ).announcement;
  const concurrentPublishedAt = new Date(Date.now() - 25 * HOUR_MS);
  await prisma.announcement.update({
    where: { id: concurrent.id },
    data: { publishedAt: concurrentPublishedAt },
  });
  const original = await prisma.notification.findFirstOrThrow({
    where: {
      schoolId: school.id,
      sourceType: ANNOUNCEMENT_SOURCE_TYPE,
      sourceId: concurrent.id,
    },
    include: { recipients: true },
  });
  assert.equal(original.recipients.length, 1);
  assert.equal(original.recipients[0].userId, teacher.id);

  await Promise.all([
    ReminderAutomationService.sendAnnouncementAcknowledgementReminder({
      schoolId: school.id,
      announcementId: concurrent.id,
      stage: 1,
      now: new Date(concurrentPublishedAt.getTime() + 25 * HOUR_MS),
    }),
    NotificationInboxService.acknowledge(original.recipients[0].id, teacher),
  ]);

  const resultingDeliveries = await prisma.notificationRecipient.findMany({
    where: {
      userId: teacher.id,
      notification: {
        schoolId: school.id,
        sourceId: concurrent.id,
        sourceType: { in: [ANNOUNCEMENT_SOURCE_TYPE, ...ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES] },
      },
    },
  });
  assert.ok(resultingDeliveries.length >= 1);
  assert.equal(
    resultingDeliveries.every(({ acknowledgedAt, readAt }) => acknowledgedAt && readAt),
    true,
  );
});

test('expired urgent announcements never produce acknowledgement reminders', async () => {
  const expired = (
    await AnnouncementService.create(
      {
        target: 'ALL',
        priority: 'URGENT',
        title: 'Expiry-bound urgent notice',
        body: 'This reminder must be suppressed after expiry.',
        classSectionIds: [],
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      },
      principal,
      crypto.randomUUID(),
    )
  ).announcement;
  const expiredPublishedAt = new Date(Date.now() - HOUR_MS);
  await prisma.announcement.update({
    where: { id: expired.id },
    data: { publishedAt: expiredPublishedAt },
  });

  const summary = await ReminderAutomationService.processAnnouncementAcknowledgementReminders({
    schoolId: school.id,
    now: new Date(expiredPublishedAt.getTime() + 24 * HOUR_MS),
  });
  assert.equal(summary.candidateCount, 0);
  assert.equal(
    await prisma.notification.count({
      where: {
        schoolId: school.id,
        sourceId: expired.id,
        sourceType: { in: ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES },
      },
    }),
    0,
  );
});
