import { quizSchedulerQueue } from '@/config/queue.config.js';
import { sendErrorTelegramMessage } from '@/services/core/notifier.service.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import { formatTokens, getFormattedDateTime } from '@/utils/app.utils.js';
import {
  NOTIFICATION_URLS,
  PRIORITY_TYPES,
  PUSH_NOTIFICATION_TYPES,
  QUEUE_KEYS,
} from '@/utils/constants/app.constant.js';
import { pushNotificationJob } from './queue.job.js';

/**
 * Schedule a quiz to be activated at a specific time
 * @param {Object} payload - The payload object
 * @param {number} payload.quizId - The quiz ID
 * @param {Date} payload.scheduledAt - When to activate the quiz
 * @param {number} payload.timeLimit - Quiz duration in minutes
 * @returns {Promise<void>}
 */
export async function scheduleQuizActivation(payload) {
  try {
    const { quizId, scheduledAt, timeLimit } = payload;
    const activationTime = new Date(scheduledAt);
    const delay = activationTime.getTime() - Date.now();

    if (delay <= 0) {
      // If scheduled time has passed, activate immediately
      await quizSchedulerQueue.add(
        QUEUE_KEYS.QUIZ_ACTIVATE,
        { quizId, action: 'activate' },
        {
          removeOnComplete: true,
          removeOnFail: false,
        },
      );
    } else {
      // Schedule activation for future
      await quizSchedulerQueue.add(
        QUEUE_KEYS.QUIZ_ACTIVATE,
        { quizId, action: 'activate' },
        {
          delay,
          removeOnComplete: true,
          removeOnFail: false,
        },
      );
    }

    // Schedule completion (activation time + duration)
    if (timeLimit && timeLimit > 0) {
      const completionDelay = delay + timeLimit * 60 * 1000;
      await quizSchedulerQueue.add(
        QUEUE_KEYS.QUIZ_COMPLETE,
        { quizId, action: 'complete' },
        {
          delay: completionDelay > 0 ? completionDelay : 0,
          removeOnComplete: true,
          removeOnFail: false,
        },
      );
    }

    console.log(`✅ Quiz ${quizId} scheduled for activation at ${activationTime}`);
  } catch (error) {
    console.error('❌ Quiz scheduling error:', error);
    await sendErrorTelegramMessage({
      message: `Failed to schedule quiz: ${error.message}`,
      error: error,
      payload: payload,
    });
  }
}

/**
 * Cancel scheduled quiz jobs
 * @param {number} quizId - The quiz ID to cancel jobs for
 * @returns {Promise<void>}
 */
export async function cancelQuizSchedule(quizId) {
  try {
    const jobs = await quizSchedulerQueue.getJobs(['delayed', 'waiting']);

    for (const job of jobs) {
      if (job.data.quizId === quizId) {
        await job.remove();
        console.log(`🗑️ Cancelled scheduled job for quiz ${quizId}`);
      }
    }
  } catch (error) {
    console.error('❌ Error cancelling quiz schedule:', error);
    await sendErrorTelegramMessage({
      message: `Failed to cancel quiz schedule: ${error.message}`,
      error: error,
      quizId: quizId,
    });
  }
}

/**
 * Reschedule a quiz (cancel existing and create new schedule)
 * @param {Object} payload - The payload object
 * @returns {Promise<void>}
 */
export async function rescheduleQuiz(payload) {
  try {
    const { quizId } = payload;

    // Cancel existing schedules
    await cancelQuizSchedule(quizId);

    // Create new schedule
    await scheduleQuizActivation(payload);

    // Send notification to students
    const tokens = await UserNotificationService.getStudentFcmTokenByGroup([payload.groupIds]);

    const date = getFormattedDateTime(payload.scheduledAt);

    const notificationMessage = {
      title: `Quiz ${payload.quizTitle} scheduled`,
      body: `Quiz ${payload.quizTitle} has been scheduled for ${date}`,
      data: {
        url: NOTIFICATION_URLS.QUIZ_HOME,
      },
    };

    const filteredTokens = formatTokens(tokens);

    await pushNotificationJob({
      message: notificationMessage,
      tokens: filteredTokens,
      type: PUSH_NOTIFICATION_TYPES.BROADCAST,
      priority: PRIORITY_TYPES.HIGH,
    });

    console.log(`🔄 Quiz ${quizId} rescheduled successfully`);
  } catch (error) {
    console.error('❌ Error rescheduling quiz:', error);
    throw error;
  }
}

/**
 * Get scheduled jobs for a quiz
 * @param {number} quizId - The quiz ID
 * @returns {Promise<Array>} Array of scheduled jobs
 */
export async function getQuizScheduledJobs(quizId) {
  try {
    const jobs = await quizSchedulerQueue.getJobs(['delayed', 'waiting']);
    return jobs.filter((job) => job.data.quizId === quizId);
  } catch (error) {
    console.error('❌ Error getting quiz scheduled jobs:', error);
    return [];
  }
}
