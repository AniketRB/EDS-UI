import { quizSchedulerQueue } from '@/config/queue.config.js';
import { sendCustomTelegramMessage } from '@/services/core/notifier.service.js';

/**
 * Initialize periodic quiz status check
 * This runs every 5 minutes as a safety net to catch any missed transitions
 * @returns {Promise<void>}
 */
export async function initializeQuizCronJob() {
  try {
    // Add a recurring job that checks quiz statuses every 5 minutes
    await quizSchedulerQueue.add(
      'check_quiz_statuses',
      { action: 'check_schedules' },
      {
        repeat: {
          pattern: '*/5 * * * *', // Every 5 minutes
        },
        removeOnComplete: {
          age: 3600, // Keep last hour of completed jobs
          count: 10, // Keep last 10 completed jobs
        },
        removeOnFail: {
          age: 86400, // Keep failed jobs for 24 hours
        },
      },
    );

    console.log('✅ Quiz status cron job initialized (runs every 5 minutes)');

    await sendCustomTelegramMessage({
      message: '🔄 Quiz Scheduler Initialized',
      body: {
        status: 'Started',
        frequency: 'Every 5 minutes',
        purpose: 'Automatic quiz status transitions',
      },
    });
  } catch (error) {
    console.error('❌ Failed to initialize quiz cron job:', error);
  }
}

/**
 * Stop the recurring quiz status check
 * @returns {Promise<void>}
 */
export async function stopQuizCronJob() {
  try {
    const repeatableJobs = await quizSchedulerQueue.getRepeatableJobs();

    for (const job of repeatableJobs) {
      if (job.name === 'check_quiz_statuses') {
        await quizSchedulerQueue.removeRepeatableByKey(job.key);
        console.log('🛑 Quiz status cron job stopped');
      }
    }
  } catch (error) {
    console.error('❌ Failed to stop quiz cron job:', error);
  }
}

/**
 * Get status of the quiz cron job
 * @returns {Promise<Object>}
 */
export async function getQuizCronStatus() {
  try {
    const repeatableJobs = await quizSchedulerQueue.getRepeatableJobs();
    const cronJob = repeatableJobs.find((job) => job.name === 'check_quiz_statuses');

    if (cronJob) {
      return {
        active: true,
        pattern: cronJob.pattern,
        nextRun: new Date(cronJob.next),
      };
    }

    return {
      active: false,
      message: 'Quiz cron job is not running',
    };
  } catch (error) {
    console.error('❌ Failed to get quiz cron status:', error);
    return {
      error: error.message,
    };
  }
}
