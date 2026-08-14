import { Worker } from 'bullmq';
import redis from '@/config/cache.config.js';
import {
  CACHE_KEYS,
  PRIORITY_TYPES,
  PUSH_NOTIFICATION_TYPES,
  QUEUE_KEYS,
} from '@/utils/constants/app.constant.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { sendErrorTelegramMessage } from '@/services/core/notifier.service.js';
import { pushNotificationJob } from '../jobs/queue.job.js';
import { StudentQuizService } from '@/services/v1/students/StudentQuiz.service.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import { formatTokens } from '@/utils/app.utils.js';

const quizSubmissionWorker = new Worker(
  QUEUE_KEYS.QUIZ_SUBMISSION,
  async (job) => {
    console.log('📝 Processing quiz submission:');

    try {
      const { submissionId, quizId, studentId, answers } = job.data;

      // Update job progress
      await job.updateProgress(10);

      // Call the service method directly (no auto-grading)
      const result = await StudentQuizService.submitQuiz(quizId, answers, studentId, true);

      await job.updateProgress(50);

      // Clear relevant caches
      await clearSubmissionCaches(quizId, studentId, result.attemptId);

      await job.updateProgress(80);

      // Send notifications
      await notifySubmissionProcessed(studentId);

      await job.updateProgress(100);

      console.log(`✅ Quiz submission processed: ${studentId} -> Attempt ${result.attemptId}`);

      return {
        submissionId,
        attemptId: result.attemptId,
        quizId: result.quizId,
        quizTitle: result.quizTitle,
        submittedAt: result.submittedAt,
        success: true,
      };
    } catch (error) {
      console.error('❌ Quiz submission processing error:', error);
      await sendErrorTelegramMessage({
        message: `Quiz submission error: ${error.message}`,
        jobData: job.data,
        error: error,
      });

      // Send push notification to student
      const fcmToken = await UserNotificationService.getStudentFcmToken(job.data.studentId);

      const tokens = formatTokens(fcmToken);

      if (tokens.length > 0) {
        await pushNotificationJob({
          type: PUSH_NOTIFICATION_TYPES.SINGLE,
          priority: PRIORITY_TYPES.HIGH,
          message: {
            title: 'Quiz Submission Failed',
            body: `Your quiz submission failed with error. Kindly raise a ticket for support`,
          },
          tokens,
        });
      }

      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 5, // Process up to 5 submissions in parallel
  },
)
  .on('ready', () => {
    console.log('🟢 Quiz submission worker ready and listening for jobs');
  })
  .on('completed', (job, result) => {
    console.log('✅ Quiz submission processed:', result);
  })
  .on('failed', (job, err) => {
    console.error('❌ Quiz submission job failed:', err);
  });

/**
 * Clear caches related to the submission
 */
async function clearSubmissionCaches(quizId, studentId, attemptId) {
  try {
    const cacheKeys = [
      // Get all attempts for students
      CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPTS_BY_STUDENT_ID(studentId),
      // Get specific attempt for students
      CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPT_BY_ID_FOR_STUDENT(attemptId, studentId),
      // Get specific quiz for students
      CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_ID_FOR_STUDENT(quizId),
      CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPT_BY_QUIZ_ID(quizId),
    ];

    for (const key of cacheKeys) {
      console.log(key);
      await RedisService.del(key);
    }
    await RedisService.deletePattern(CACHE_KEYS.QUIZ.QUIZ_ROOMS_BY_COURSE_ID_PATTERN);

    console.log(`🗑️ Cleared cache for attempt: ${attemptId}`);
  } catch (error) {
    console.error('⚠️ Error clearing submission cache:', error);
    // Don't throw - cache clearing failure shouldn't stop the main operation
  }
}

/**
 * Send notifications about processed submission
 */
async function notifySubmissionProcessed(studentId) {
  try {
    // Simple success notification - no auto-grading details
    console.log(`📱 Sending submission success notification for ${studentId}`);

    const fcmToken = await UserNotificationService.getStudentFcmToken(studentId);

    const tokens = formatTokens(fcmToken);

    if (tokens.length > 0) {
      await pushNotificationJob({
        type: PUSH_NOTIFICATION_TYPES.SINGLE,
        priority: PRIORITY_TYPES.HIGH,
        message: {
          title: 'Quiz Submission Success',
          body: `Your quiz submission was successful.`,
        },
        tokens,
      });
    }

    // For now, just log the successful submission
    // You can add push notifications here later if needed
  } catch (error) {
    console.error('⚠️ Error sending submission notifications:', error);
    // Don't throw - notification failure shouldn't stop the main operation
  }
}

export { quizSubmissionWorker };
