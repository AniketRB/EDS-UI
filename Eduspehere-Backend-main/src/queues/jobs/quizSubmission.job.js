import { quizSubmissionQueue } from '@/config/queue.config.js';
import { sendErrorTelegramMessage } from '@/services/core/notifier.service.js';
import { QUEUE_KEYS } from '@/utils/constants/app.constant.js';

/**
 * Queue a quiz submission for processing
 * @param {Object} payload - The submission payload
 * @param {number} payload.quizId - The quiz ID
 * @param {number} payload.studentId - The student ID
 * @param {number} payload.attemptId - The attempt ID created
 * @param {Array} payload.answers - The submitted answers
 * @param {Object} payload.studentInfo - Student information for notifications
 * @returns {Promise<void>}
 */
export async function queueQuizSubmission(payload) {
  try {
    const { quizId, studentId, attemptId, answers, studentInfo } = payload;

    await quizSubmissionQueue.add(
      QUEUE_KEYS.QUIZ_SUBMISSION,
      {
        quizId,
        studentId,
        attemptId,
        answers,
        studentInfo,
        submittedAt: new Date(),
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: {
          age: 86400, // Keep completed jobs for 24 hours
          count: 1000, // Keep last 1000 completed jobs
        },
        removeOnFail: {
          age: 604800, // Keep failed jobs for 7 days for debugging
        },
      },
    );

    console.log(`📝 Quiz submission queued for processing: Quiz ${quizId}, Student ${studentId}`);
  } catch (error) {
    console.error('❌ Failed to queue quiz submission:', error);
    await sendErrorTelegramMessage({
      message: `Failed to queue quiz submission: ${error.message}`,
      error: error,
      payload: payload,
    });
    throw error;
  }
}

/**
 * Queue batch quiz submissions for auto-grading
 * @param {Array} submissions - Array of submission objects
 * @returns {Promise<void>}
 */
export async function queueBatchQuizSubmissions(submissions) {
  try {
    const jobs = submissions.map((submission) => ({
      name: QUEUE_KEYS.QUIZ_SUBMISSION,
      data: {
        ...submission,
        submittedAt: new Date(),
      },
      opts: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    }));

    await quizSubmissionQueue.addBulk(jobs);

    console.log(`📝 Batch queued ${submissions.length} quiz submissions`);
  } catch (error) {
    console.error('❌ Failed to queue batch submissions:', error);
    await sendErrorTelegramMessage({
      message: `Failed to queue batch submissions: ${error.message}`,
      error: error,
      count: submissions.length,
    });
    throw error;
  }
}

/**
 * Get submission job status
 * @param {number} attemptId - The attempt ID to check
 * @returns {Promise<Object>} Job status information
 */
export async function getSubmissionJobStatus(attemptId) {
  try {
    const jobs = await quizSubmissionQueue.getJobs(['waiting', 'active', 'completed', 'failed']);
    const job = jobs.find((j) => j.data.attemptId === attemptId);

    if (!job) {
      return { status: 'not_found' };
    }

    const state = await job.getState();
    const progress = job.progress;

    return {
      status: state,
      progress: progress,
      attemptId: attemptId,
      data: job.data,
      createdAt: new Date(job.timestamp),
      processedAt: job.processedOn ? new Date(job.processedOn) : null,
      finishedAt: job.finishedOn ? new Date(job.finishedOn) : null,
    };
  } catch (error) {
    console.error('❌ Error getting submission job status:', error);
    return { status: 'error', error: error.message };
  }
}

/**
 * Priority queue for time-sensitive submissions
 * @param {Object} payload - The submission payload
 * @returns {Promise<void>}
 */
export async function queuePrioritySubmission(payload) {
  try {
    await quizSubmissionQueue.add(
      QUEUE_KEYS.QUIZ_SUBMISSION_PRIORITY,
      {
        ...payload,
        submittedAt: new Date(),
        priority: true,
      },
      {
        priority: 1, // Higher priority
        attempts: 5, // More retry attempts
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    );

    console.log(
      `🚀 Priority quiz submission queued: Quiz ${payload.quizId}, Student ${payload.studentId}`,
    );
  } catch (error) {
    console.error('❌ Failed to queue priority submission:', error);
    throw error;
  }
}
