import { Queue } from 'bullmq';
import redis from '@/config/cache.config.js';
import { QUEUE_KEYS } from '@/utils/constants/app.constant.js';

export const emailQueue = new Queue(QUEUE_KEYS.EMAIL, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: { age: 3600, count: 100 },
    removeOnFail: { age: 24 * 3600 },
  },
});

export const echoModerationQueue = new Queue(QUEUE_KEYS.ECHO_MODERATION, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 24 * 3600, count: 48 },
    removeOnFail: { age: 7 * 24 * 3600 },
  },
});

export const sparkFallbackQueue = new Queue(QUEUE_KEYS.SPARK_FALLBACK, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 24 * 3600, count: 48 },
    removeOnFail: { age: 7 * 24 * 3600 },
  },
});

export const wallModerationQueue = new Queue(QUEUE_KEYS.WALL_MODERATION, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 24 * 3600, count: 48 },
    removeOnFail: { age: 7 * 24 * 3600 },
  },
});

export const quizReminderAutomationQueue = new Queue(QUEUE_KEYS.QUIZ_REMINDER_AUTOMATION, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 24 * 3600, count: 96 },
    removeOnFail: { age: 7 * 24 * 3600 },
  },
});

export const resourceReminderAutomationQueue = new Queue(QUEUE_KEYS.RESOURCE_REMINDER_AUTOMATION, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 24 * 3600, count: 48 },
    removeOnFail: { age: 7 * 24 * 3600 },
  },
});

export const sparkStreakRiskAutomationQueue = new Queue(QUEUE_KEYS.SPARK_STREAK_RISK_AUTOMATION, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 24 * 3600, count: 96 },
    removeOnFail: { age: 7 * 24 * 3600 },
  },
});

export const growthLifecycleAutomationQueue = new Queue(QUEUE_KEYS.GROWTH_LIFECYCLE_AUTOMATION, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 24 * 3600, count: 48 },
    removeOnFail: { age: 7 * 24 * 3600 },
  },
});

export const announcementAckReminderAutomationQueue = new Queue(
  QUEUE_KEYS.ANNOUNCEMENT_ACK_REMINDER_AUTOMATION,
  {
    connection: redis,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: { age: 24 * 3600, count: 48 },
      removeOnFail: { age: 7 * 24 * 3600 },
    },
  },
);
