import assert from 'node:assert/strict';
import test from 'node:test';
import { getConfigDefinition, validateConfigValue } from '@/config/edusphere/config.registry.js';
import {
  ANNOUNCEMENT_ACK_REMINDER_STAGES,
  isAnnouncementAckReminderDue,
} from '@/domain/notifications/announcementAckReminder.js';
import {
  ANNOUNCEMENT_ACK_REMINDER_NOTIFICATION,
  SPARK_STREAK_RISK_NOTIFICATION,
  isSparkStreakRiskEvening,
} from '@/services/v1/reminderAutomation.service.js';
import { QUEUE_KEYS, REMINDER_AUTOMATION_CONFIG } from '@/utils/constants/app.constant.js';

test('reminder automation keeps distinct queues and scans quizzes safely inside the deadline window', () => {
  assert.notEqual(QUEUE_KEYS.QUIZ_REMINDER_AUTOMATION, QUEUE_KEYS.RESOURCE_REMINDER_AUTOMATION);
  assert.notEqual(QUEUE_KEYS.SPARK_STREAK_RISK_AUTOMATION, QUEUE_KEYS.GROWTH_LIFECYCLE_AUTOMATION);
  assert.ok(REMINDER_AUTOMATION_CONFIG.QUIZ_SCAN_INTERVAL_MS > 0);
  assert.ok(
    REMINDER_AUTOMATION_CONFIG.QUIZ_SCAN_INTERVAL_MS <
      REMINDER_AUTOMATION_CONFIG.QUIZ_DEADLINE_WINDOW_MS,
  );
  assert.ok(REMINDER_AUTOMATION_CONFIG.RESOURCE_SCAN_INTERVAL_MS > 0);
  assert.ok(
    REMINDER_AUTOMATION_CONFIG.SPARK_STREAK_RISK_SCAN_INTERVAL_MS <
      REMINDER_AUTOMATION_CONFIG.SPARK_STREAK_RISK_MIN_WINDOW_MINUTES * 60 * 1000,
  );
  assert.ok(REMINDER_AUTOMATION_CONFIG.GROWTH_LIFECYCLE_SCAN_INTERVAL_MS > 0);
  assert.ok(
    REMINDER_AUTOMATION_CONFIG.ANNOUNCEMENT_ACK_REMINDER_SCAN_INTERVAL_MS < 24 * 60 * 60 * 1000,
  );
  assert.ok(
    REMINDER_AUTOMATION_CONFIG.DEFAULT_CANDIDATE_LIMIT <=
      REMINDER_AUTOMATION_CONFIG.MAX_CANDIDATE_LIMIT,
  );
});

test('urgent announcement acknowledgement reminders become due exactly at 24 and 48 hours', () => {
  const publishedAt = new Date('2026-07-12T06:00:00.000Z');
  assert.deepEqual(ANNOUNCEMENT_ACK_REMINDER_STAGES[1], {
    stage: 1,
    previousReminderCount: 0,
    thresholdHours: 24,
    sourceType: 'ANNOUNCEMENT_ACK_REMINDER_24H',
  });
  assert.deepEqual(ANNOUNCEMENT_ACK_REMINDER_STAGES[2], {
    stage: 2,
    previousReminderCount: 1,
    thresholdHours: 48,
    sourceType: 'ANNOUNCEMENT_ACK_REMINDER_48H',
  });
  assert.equal(
    isAnnouncementAckReminderDue(1, publishedAt, new Date('2026-07-13T05:59:59.999Z')),
    false,
  );
  assert.equal(
    isAnnouncementAckReminderDue(1, publishedAt, new Date('2026-07-13T06:00:00.000Z')),
    true,
  );
  assert.equal(
    isAnnouncementAckReminderDue(2, publishedAt, new Date('2026-07-14T05:59:59.999Z')),
    false,
  );
  assert.equal(
    isAnnouncementAckReminderDue(2, publishedAt, new Date('2026-07-14T06:00:00.000Z')),
    true,
  );
  assert.equal(isAnnouncementAckReminderDue(3, publishedAt, new Date()), false);
});

test('Spark streak risk is restricted to the configured-safe local evening window', () => {
  const definition = getConfigDefinition('spark.streakRisk.reminderWindowMinutes');
  assert.equal(definition.defaultValue, 180);
  assert.equal(validateConfigValue(definition.key, 60).key, definition.key);
  assert.equal(validateConfigValue(definition.key, 360).key, definition.key);
  assert.throws(() => validateConfigValue(definition.key, 59), /Invalid value/);
  assert.throws(() => validateConfigValue(definition.key, 361), /Invalid value/);

  assert.equal(
    isSparkStreakRiskEvening(new Date('2026-07-12T12:29:59.999Z'), 'Asia/Kolkata'),
    false,
  );
  assert.equal(
    isSparkStreakRiskEvening(new Date('2026-07-12T12:30:00.000Z'), 'Asia/Kolkata'),
    true,
  );
  assert.equal(isSparkStreakRiskEvening(new Date(), 'Invalid/Timezone'), false);
});

test('Spark risk notification is generic and carries no prompt, peer, or response data', () => {
  assert.deepEqual(SPARK_STREAK_RISK_NOTIFICATION, {
    category: 'SPARK_ECHO',
    title: 'Spark streak at risk',
    body: 'Today’s Spark prompt is still waiting. Respond before the deadline to keep your participation streak going.',
    urgent: true,
  });
  assert.doesNotMatch(
    JSON.stringify(SPARK_STREAK_RISK_NOTIFICATION),
    /promptText|responseText|studentId|classSectionId|fullName|correct|peer/i,
  );
});

test('urgent announcement acknowledgement reminder content is generic and source-text free', () => {
  assert.deepEqual(ANNOUNCEMENT_ACK_REMINDER_NOTIFICATION, {
    category: 'SCHOOL_NOTICE',
    title: 'Urgent notice acknowledgement reminder',
    body: 'An urgent school notice is still awaiting your acknowledgement. Open the original notice and acknowledge it.',
    urgent: true,
  });
  assert.doesNotMatch(
    JSON.stringify(ANNOUNCEMENT_ACK_REMINDER_NOTIFICATION),
    /announcementId|schoolId|studentId|userId|authorId|sourceId|announcement title|announcement body/i,
  );
});
