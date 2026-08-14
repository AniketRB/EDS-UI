import { emailQueue, morningQuoteQueue, pushNotificationQueue } from '@/config/queue.config.js';
import { sendErrorTelegramMessage } from '@/services/core/notifier.service.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import { formatTokens } from '@/utils/app.utils.js';
import { QUEUE_KEYS } from '@/utils/constants/app.constant.js';
import { getRandomQuote } from '@/utils/constants/data.constant.js';

/**
 * Add email job to queue
 * @param {Object} payload - The payload object
 * @returns {Promise<void>}
 */
export async function emailJob(payload) {
  try {
    await emailQueue.add(QUEUE_KEYS.EMAIL, payload, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: {
        age: 3600, // keep completed jobs for 1 hour
        count: 100, // keep last 100 completed jobs
      },
      removeOnFail: {
        age: 24 * 3600, // keep failed jobs for 24 hours
      },
    });
  } catch (error) {
    console.error('❌ Email job processing error:', error);
    await sendErrorTelegramMessage(error);
  }
}

/**
 * Add push notification job to queue
 * @param {Object} payload - The payload object
 * @param {Object} payload.message - The notification message
 * @param {string} payload.message.title - The notification title
 * @param {string} payload.message.body - The notification body
 * @param {Array<string>|string} payload.tokens - FCM tokens (array for multiple, string for single)
 * @param {string} payload.type - Type of notification ('single' or 'multiple')
 * @returns {Promise<void>}
 */
export async function pushNotificationJob(payload) {
  try {
    const jobOptions = {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
      removeOnComplete: {
        age: 3600, // keep completed jobs for 1 hour
        count: 100, // keep last 100 completed jobs
      },
      removeOnFail: {
        age: 24 * 3600, // keep failed jobs for 24 hours
      },
    };

    // Add priority for time-sensitive notifications
    if (payload.priority === 'high') {
      jobOptions.priority = 1;
    }

    await pushNotificationQueue.add(QUEUE_KEYS.PUSH_NOTIFICATION, payload, jobOptions);
  } catch (error) {
    console.error('❌ Push notification job error:', error);
    await sendErrorTelegramMessage({
      message: `Failed to queue push notification: ${error.message}`,
      error: error,
      payload: payload,
    });
  }
}

/**
 * Schedule morning quote job
 * @returns {Promise<void>}
 */
export async function scheduleMorningQuote() {
  try {
    await morningQuoteQueue.add(
      QUEUE_KEYS.MORNING_QUOTE,
      {
        type: 'multiple',
      },
      {
        repeat: {
          cron: '0 9 * * *',
        },
        removeOnComplete: true,
        removeOnFail: true,
      },
    );

    console.log('🟢 Morning quote job scheduled for 9 AM daily');
  } catch (error) {
    console.error('❌ Morning quote job error:', error);
    await sendErrorTelegramMessage({
      message: `Failed to schedule morning quote: ${error.message}`,
      ...error,
    });
  }
}
