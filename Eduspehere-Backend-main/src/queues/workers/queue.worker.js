import { Worker } from 'bullmq';
import redis from '@/config/cache.config.js';
import {
  announcementAckReminderAutomationQueue,
  echoModerationQueue,
  growthLifecycleAutomationQueue,
  quizReminderAutomationQueue,
  resourceReminderAutomationQueue,
  sparkFallbackQueue,
  sparkStreakRiskAutomationQueue,
  wallModerationQueue,
} from '@/config/queue.config.js';
import { customLogger } from '@/middlewares/logging.middleware.js';
import { EmailService } from '@/services/common/email.service.js';
import { EchoService } from '@/services/v1/echo.service.js';
import { GrowthLifecycleAutomationService } from '@/services/v1/growthLifecycleAutomation.service.js';
import { ReminderAutomationService } from '@/services/v1/reminderAutomation.service.js';
import { SparkService } from '@/services/v1/spark.service.js';
import { WallService } from '@/services/v1/wall.service.js';
import {
  EMAIL_TYPES,
  QUEUE_KEYS,
  REMINDER_AUTOMATION_CONFIG,
} from '@/utils/constants/app.constant.js';

const handlers = {
  [EMAIL_TYPES.WELCOME]: (payload, userType) => EmailService.sendWelcomeEmail(payload, userType),
  [EMAIL_TYPES.RESET_PASSWORD]: (payload) => EmailService.sendResetPasswordEmail(payload),
  [EMAIL_TYPES.PROFILE_VERIFICATION]: (payload) =>
    EmailService.sendProfileVerificationEmail(payload),
  [EMAIL_TYPES.RECOVERY_EMAIL_VERIFICATION]: (payload) =>
    EmailService.sendRecoveryEmailVerification(payload),
};

const emailWorker = new Worker(
  QUEUE_KEYS.EMAIL,
  async (job) => {
    const { type, payload, userType } = job.data ?? {};
    const handler = handlers[type];
    if (!handler) throw new Error(`Unsupported email job type: ${type}`);

    await handler(payload, userType);
    return { success: true, jobId: job.id, emailType: type };
  },
  { connection: redis, concurrency: 5 },
);

emailWorker.on('ready', () => customLogger.info('EduSphere email worker is ready'));
emailWorker.on('completed', (job) =>
  customLogger.info('EduSphere email job completed', { jobId: job.id, type: job.data?.type }),
);
emailWorker.on('failed', (job, error) =>
  customLogger.error('EduSphere email job failed', {
    jobId: job?.id,
    type: job?.data?.type,
    message: error.message,
  }),
);

const echoModerationWorker = new Worker(
  QUEUE_KEYS.ECHO_MODERATION,
  async () => EchoService.processOverdue(),
  { connection: redis, concurrency: 1 },
);

echoModerationWorker.on('ready', () =>
  customLogger.info('EduSphere Echo moderation worker is ready'),
);
echoModerationWorker.on('completed', (job, result) =>
  customLogger.info('EduSphere Echo overdue scan completed', {
    jobId: job.id,
    ...result,
  }),
);
echoModerationWorker.on('failed', (job, error) =>
  customLogger.error('EduSphere Echo overdue scan failed', {
    jobId: job?.id,
    message: error.message,
  }),
);

const sparkFallbackWorker = new Worker(
  QUEUE_KEYS.SPARK_FALLBACK,
  async () => SparkService.scanFallbacks(null, { system: true }),
  { connection: redis, concurrency: 1 },
);

sparkFallbackWorker.on('ready', () =>
  customLogger.info('EduSphere Spark fallback worker is ready'),
);
sparkFallbackWorker.on('completed', (job, result) =>
  customLogger.info('EduSphere Spark fallback scan completed', {
    jobId: job.id,
    ...result,
  }),
);
sparkFallbackWorker.on('failed', (job, error) =>
  customLogger.error('EduSphere Spark fallback scan failed', {
    jobId: job?.id,
    message: error.message,
  }),
);

const wallModerationWorker = new Worker(
  QUEUE_KEYS.WALL_MODERATION,
  async () => WallService.processOverdue(),
  { connection: redis, concurrency: 1 },
);

wallModerationWorker.on('ready', () =>
  customLogger.info('EduSphere School Wall moderation worker is ready'),
);
wallModerationWorker.on('completed', (job, result) =>
  customLogger.info('EduSphere School Wall expiry scan completed', {
    jobId: job.id,
    ...result,
  }),
);
wallModerationWorker.on('failed', (job, error) =>
  customLogger.error('EduSphere School Wall expiry scan failed', {
    jobId: job?.id,
    message: error.message,
  }),
);

const quizReminderAutomationWorker = new Worker(
  QUEUE_KEYS.QUIZ_REMINDER_AUTOMATION,
  async () => ReminderAutomationService.processQuizReminders(),
  { connection: redis, concurrency: 1 },
);

quizReminderAutomationWorker.on('ready', () =>
  customLogger.info('EduSphere quiz reminder worker is ready'),
);
quizReminderAutomationWorker.on('completed', (job, result) =>
  customLogger.info('EduSphere quiz reminder scan completed', { jobId: job.id, ...result }),
);
quizReminderAutomationWorker.on('failed', (job, error) =>
  customLogger.error('EduSphere quiz reminder scan failed', {
    jobId: job?.id,
    message: error.message,
  }),
);

const resourceReminderAutomationWorker = new Worker(
  QUEUE_KEYS.RESOURCE_REMINDER_AUTOMATION,
  async () => ReminderAutomationService.processResourceReminders(),
  { connection: redis, concurrency: 1 },
);

resourceReminderAutomationWorker.on('ready', () =>
  customLogger.info('EduSphere resource reminder worker is ready'),
);
resourceReminderAutomationWorker.on('completed', (job, result) =>
  customLogger.info('EduSphere resource reminder scan completed', { jobId: job.id, ...result }),
);
resourceReminderAutomationWorker.on('failed', (job, error) =>
  customLogger.error('EduSphere resource reminder scan failed', {
    jobId: job?.id,
    message: error.message,
  }),
);

const sparkStreakRiskAutomationWorker = new Worker(
  QUEUE_KEYS.SPARK_STREAK_RISK_AUTOMATION,
  async () => ReminderAutomationService.processSparkStreakRiskReminders(),
  { connection: redis, concurrency: 1 },
);

sparkStreakRiskAutomationWorker.on('ready', () =>
  customLogger.info('EduSphere Spark streak-risk worker is ready'),
);
sparkStreakRiskAutomationWorker.on('completed', (job, result) =>
  customLogger.info('EduSphere Spark streak-risk scan completed', { jobId: job.id, ...result }),
);
sparkStreakRiskAutomationWorker.on('failed', (job, error) =>
  customLogger.error('EduSphere Spark streak-risk scan failed', {
    jobId: job?.id,
    message: error.message,
  }),
);

const growthLifecycleAutomationWorker = new Worker(
  QUEUE_KEYS.GROWTH_LIFECYCLE_AUTOMATION,
  async () => GrowthLifecycleAutomationService.processScheduledLifecycle(),
  { connection: redis, concurrency: 1 },
);

const announcementAckReminderAutomationWorker = new Worker(
  QUEUE_KEYS.ANNOUNCEMENT_ACK_REMINDER_AUTOMATION,
  async () => ReminderAutomationService.processAnnouncementAcknowledgementReminders(),
  { connection: redis, concurrency: 1 },
);

announcementAckReminderAutomationWorker.on('ready', () =>
  customLogger.info('EduSphere urgent announcement acknowledgement reminder worker is ready'),
);
announcementAckReminderAutomationWorker.on('completed', (job, result) =>
  customLogger.info('EduSphere urgent announcement acknowledgement reminder scan completed', {
    jobId: job.id,
    ...result,
  }),
);
announcementAckReminderAutomationWorker.on('failed', (job, error) =>
  customLogger.error('EduSphere urgent announcement acknowledgement reminder scan failed', {
    jobId: job?.id,
    message: error.message,
  }),
);

growthLifecycleAutomationWorker.on('ready', () =>
  customLogger.info('EduSphere Growth lifecycle worker is ready'),
);
growthLifecycleAutomationWorker.on('completed', (job, result) =>
  customLogger.info('EduSphere Growth lifecycle scan completed', { jobId: job.id, ...result }),
);
growthLifecycleAutomationWorker.on('failed', (job, error) =>
  customLogger.error('EduSphere Growth lifecycle scan failed', {
    jobId: job?.id,
    message: error.message,
  }),
);

const registerEchoModerationSchedule = async () => {
  await echoModerationQueue.upsertJobScheduler(
    'echo-overdue-hourly',
    { every: 60 * 60 * 1000 },
    {
      name: 'scan-overdue-echoes',
      data: {},
      opts: { removeOnComplete: true },
    },
  );
  customLogger.info('EduSphere hourly Echo moderation scan is scheduled');
};

registerEchoModerationSchedule().catch((error) =>
  customLogger.error('Failed to schedule Echo moderation scan', { message: error.message }),
);

const registerSparkFallbackSchedule = async () => {
  await sparkFallbackQueue.upsertJobScheduler(
    'spark-wall-fallback-hourly',
    { every: 60 * 60 * 1000 },
    {
      name: 'scan-spark-wall-fallbacks',
      data: {},
      opts: { removeOnComplete: true },
    },
  );
  customLogger.info('EduSphere hourly Spark Wall fallback scan is scheduled');
};

registerSparkFallbackSchedule().catch((error) =>
  customLogger.error('Failed to schedule Spark Wall fallback scan', { message: error.message }),
);

const registerWallModerationSchedule = async () => {
  await wallModerationQueue.upsertJobScheduler(
    'school-wall-expiry-hourly',
    { every: 60 * 60 * 1000 },
    {
      name: 'scan-school-wall-expiries',
      data: {},
      opts: { removeOnComplete: true },
    },
  );
  customLogger.info('EduSphere hourly School Wall expiry scan is scheduled');
};

registerWallModerationSchedule().catch((error) =>
  customLogger.error('Failed to schedule School Wall expiry scan', { message: error.message }),
);

const registerQuizReminderSchedule = async () => {
  await quizReminderAutomationQueue.upsertJobScheduler(
    'quiz-reminders-every-30-minutes',
    { every: REMINDER_AUTOMATION_CONFIG.QUIZ_SCAN_INTERVAL_MS },
    {
      name: 'scan-due-quiz-reminders',
      data: {},
      opts: { removeOnComplete: true },
    },
  );
  customLogger.info('EduSphere 30-minute quiz reminder scan is scheduled');
};

registerQuizReminderSchedule().catch((error) =>
  customLogger.error('Failed to schedule quiz reminder scan', { message: error.message }),
);

const registerResourceReminderSchedule = async () => {
  await resourceReminderAutomationQueue.upsertJobScheduler(
    'resource-reminders-hourly',
    { every: REMINDER_AUTOMATION_CONFIG.RESOURCE_SCAN_INTERVAL_MS },
    {
      name: 'scan-due-resource-reminders',
      data: {},
      opts: { removeOnComplete: true },
    },
  );
  customLogger.info('EduSphere hourly resource reminder scan is scheduled');
};

registerResourceReminderSchedule().catch((error) =>
  customLogger.error('Failed to schedule resource reminder scan', { message: error.message }),
);

const registerSparkStreakRiskSchedule = async () => {
  await sparkStreakRiskAutomationQueue.upsertJobScheduler(
    'spark-streak-risk-every-30-minutes',
    { every: REMINDER_AUTOMATION_CONFIG.SPARK_STREAK_RISK_SCAN_INTERVAL_MS },
    {
      name: 'scan-spark-streak-risk',
      data: {},
      opts: { removeOnComplete: true },
    },
  );
  customLogger.info('EduSphere 30-minute Spark streak-risk scan is scheduled');
};

registerSparkStreakRiskSchedule().catch((error) =>
  customLogger.error('Failed to schedule Spark streak-risk scan', { message: error.message }),
);

const registerGrowthLifecycleSchedule = async () => {
  await growthLifecycleAutomationQueue.upsertJobScheduler(
    'growth-lifecycle-hourly',
    { every: REMINDER_AUTOMATION_CONFIG.GROWTH_LIFECYCLE_SCAN_INTERVAL_MS },
    {
      name: 'process-scheduled-growth-lifecycle',
      data: {},
      opts: { removeOnComplete: true },
    },
  );
  customLogger.info('EduSphere hourly Growth lifecycle scan is scheduled');
};

registerGrowthLifecycleSchedule().catch((error) =>
  customLogger.error('Failed to schedule Growth lifecycle scan', { message: error.message }),
);

const registerAnnouncementAckReminderSchedule = async () => {
  await announcementAckReminderAutomationQueue.upsertJobScheduler(
    'urgent-announcement-ack-reminders-hourly',
    { every: REMINDER_AUTOMATION_CONFIG.ANNOUNCEMENT_ACK_REMINDER_SCAN_INTERVAL_MS },
    {
      name: 'scan-urgent-announcement-ack-reminders',
      data: {},
      opts: { removeOnComplete: true },
    },
  );
  customLogger.info('EduSphere hourly urgent announcement acknowledgement scan is scheduled');
};

registerAnnouncementAckReminderSchedule().catch((error) =>
  customLogger.error('Failed to schedule urgent announcement acknowledgement scan', {
    message: error.message,
  }),
);

const shutdown = async () => {
  await Promise.all([
    emailWorker.close(),
    echoModerationWorker.close(),
    sparkFallbackWorker.close(),
    wallModerationWorker.close(),
    quizReminderAutomationWorker.close(),
    resourceReminderAutomationWorker.close(),
    sparkStreakRiskAutomationWorker.close(),
    growthLifecycleAutomationWorker.close(),
    announcementAckReminderAutomationWorker.close(),
    echoModerationQueue.close(),
    sparkFallbackQueue.close(),
    wallModerationQueue.close(),
    quizReminderAutomationQueue.close(),
    resourceReminderAutomationQueue.close(),
    sparkStreakRiskAutomationQueue.close(),
    growthLifecycleAutomationQueue.close(),
    announcementAckReminderAutomationQueue.close(),
  ]);
  await redis.quit();
};

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
