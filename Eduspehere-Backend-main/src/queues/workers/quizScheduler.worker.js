import { Worker } from 'bullmq';
import { prisma } from '@/config/app.config.js';
import redis from '@/config/cache.config.js';
import {
  CACHE_KEYS,
  NOTIFICATION_URLS,
  PRIORITY_TYPES,
  PUSH_NOTIFICATION_TYPES,
  QUEUE_KEYS,
  QUIZ_STATUS,
} from '@/utils/constants/app.constant.js';
import { RedisService } from '@/services/core/Redis.service.js';
import {
  sendCustomTelegramMessage,
  sendErrorTelegramMessage,
} from '@/services/core/notifier.service.js';
import { pushNotificationJob } from '../jobs/queue.job.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import { formatTokens } from '@/utils/app.utils.js';

const quizSchedulerWorker = new Worker(
  QUEUE_KEYS.QUIZ_SCHEDULER,
  async (job) => {
    console.log('🎯 Quiz scheduler job processing:', job.data);

    try {
      const { quizId, action } = job.data;

      switch (action) {
        case 'activate':
          return await activateQuiz(quizId);

        case 'complete':
          return await completeQuiz(quizId);

        case 'check_schedules':
          return await checkAndProcessScheduledQuizzes();

        default:
          throw new Error(`Unknown quiz action: ${action}`);
      }
    } catch (error) {
      console.error('❌ Quiz scheduler job error:', error);
      await sendErrorTelegramMessage({
        message: `Quiz scheduler error: ${error.message}`,
        jobData: job.data,
        error: error,
      });
      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 3, // Process up to 3 quiz transitions in parallel
  },
)
  .on('ready', () => {
    console.log('🟢 Quiz scheduler worker ready and listening for jobs');
  })
  .on('completed', (job, result) => {
    console.log('✅ Quiz scheduler job completed:', result);
  })
  .on('failed', (job, err) => {
    console.error('❌ Quiz scheduler job failed:', err);
  });

/**
 * Activate a scheduled quiz
 * @param {number} quizId - The quiz ID to activate
 */
async function activateQuiz(quizId) {
  try {
    // Check current quiz status
    const quiz = await prisma.quizroominfo.findUnique({
      where: { quiz_id: quizId },
      select: {
        quiz_id: true,
        quiz_title: true,
        status: true,
        scheduled_at: true,
        creator_id: true,
        subjectsmappinginfo: {
          select: {
            course_id: true,
            branch_id: true,
            semester_id: true,
            subjectinfo: {
              select: {
                subject_name: true,
              },
            },
          },
        },
      },
    });

    if (!quiz) {
      throw new Error(`Quiz ${quizId} not found`);
    }

    // Only activate if currently scheduled
    if (quiz.status !== QUIZ_STATUS.SCHEDULED) {
      console.log(`⚠️ Quiz ${quizId} is not in SCHEDULED status (current: ${quiz.status})`);
      return {
        success: false,
        message: `Quiz is not scheduled (current status: ${quiz.status})`,
      };
    }

    // Update quiz status to ACTIVE
    const updatedQuiz = await prisma.quizroominfo.update({
      where: { quiz_id: quizId },
      data: {
        status: QUIZ_STATUS.ACTIVE,
      },
    });

    // Clear related cache
    await clearQuizCache(quizId, quiz.creator_id);

    // Send notifications to students
    await notifyStudentsQuizActive(quiz);

    // Send Telegram notification
    await sendCustomTelegramMessage({
      message: '🎯 Quiz Activated',
      body: {
        quizId: quizId,
        title: quiz.quiz_title,
        subject: quiz.subjectsmappinginfo?.subjectinfo?.subject_name,
        activatedAt: new Date().toISOString(),
      },
    });

    console.log(`✅ Quiz ${quizId} activated successfully`);

    return {
      success: true,
      quizId: quizId,
      title: quiz.quiz_title,
      status: QUIZ_STATUS.ACTIVE,
    };
  } catch (error) {
    console.error(`❌ Error activating quiz ${quizId}:`, error);
    throw error;
  }
}

/**
 * Complete an active quiz
 * @param {number} quizId - The quiz ID to complete
 */
async function completeQuiz(quizId) {
  try {
    // Check current quiz status
    const quiz = await prisma.quizroominfo.findUnique({
      where: { quiz_id: quizId },
      select: {
        quiz_id: true,
        quiz_title: true,
        status: true,
        creator_id: true,
        _count: {
          select: {
            quizattemptinfo: true,
          },
        },
      },
    });

    if (!quiz) {
      throw new Error(`Quiz ${quizId} not found`);
    }

    // Only complete if currently active
    if (quiz.status !== QUIZ_STATUS.ACTIVE) {
      console.log(`⚠️ Quiz ${quizId} is not in ACTIVE status (current: ${quiz.status})`);
      return {
        success: false,
        message: `Quiz is not active (current status: ${quiz.status})`,
      };
    }

    // Update quiz status to COMPLETED
    const updatedQuiz = await prisma.quizroominfo.update({
      where: { quiz_id: quizId },
      data: {
        status: QUIZ_STATUS.COMPLETED,
      },
    });

    // Clear related cache
    await clearQuizCache(quizId, quiz.creator_id);

    // Send Telegram notification
    await sendCustomTelegramMessage({
      message: '🏁 Quiz Completed',
      body: {
        quizId: quizId,
        title: quiz.quiz_title,
        totalAttempts: quiz._count.quizattemptinfo,
      },
    });

    console.log(`✅ Quiz ${quizId} completed successfully`);

    return {
      success: true,
      quizId: quizId,
      title: quiz.quiz_title,
      status: QUIZ_STATUS.COMPLETED,
      totalAttempts: quiz._count.quizattemptinfo,
    };
  } catch (error) {
    console.error(`❌ Error completing quiz ${quizId}:`, error);
    throw error;
  }
}

/**
 * Check and process all scheduled quizzes
 * This can be run periodically as a fallback mechanism
 */
async function checkAndProcessScheduledQuizzes() {
  try {
    const now = new Date();

    // Find quizzes that should be activated
    const quizzesToActivate = await prisma.quizroominfo.findMany({
      where: {
        status: QUIZ_STATUS.SCHEDULED,
        scheduled_at: {
          lte: now,
        },
      },
      select: {
        quiz_id: true,
        quiz_title: true,
      },
    });

    // Find quizzes that should be completed (active for more than their time limit)
    const quizzesToComplete = await prisma.quizroominfo.findMany({
      where: {
        status: QUIZ_STATUS.ACTIVE,
        AND: [{ scheduled_at: { not: null } }, { time_limit: { gt: 0 } }],
      },
      select: {
        quiz_id: true,
        quiz_title: true,
        scheduled_at: true,
        time_limit: true,
      },
    });

    const results = {
      activated: [],
      completed: [],
      errors: [],
    };

    // Activate scheduled quizzes
    for (const quiz of quizzesToActivate) {
      try {
        await activateQuiz(quiz.quiz_id);
        results.activated.push(quiz.quiz_id);
      } catch (error) {
        results.errors.push({ quizId: quiz.quiz_id, error: error.message });
      }
    }

    // Complete expired quizzes with 1min grace period
    for (const quiz of quizzesToComplete) {
      const endTime = new Date(quiz.scheduled_at.getTime() + quiz.time_limit * 60000 + 60000);
      if (now >= endTime) {
        try {
          await completeQuiz(quiz.quiz_id);
          results.completed.push(quiz.quiz_id);
        } catch (error) {
          results.errors.push({ quizId: quiz.quiz_id, error: error.message });
        }
      }
    }

    if (results.activated.length > 0 || results.completed.length > 0) {
      await sendCustomTelegramMessage({
        message: '📊 Quiz Scheduler Batch Process',
        body: results,
      });
    }

    return results;
  } catch (error) {
    console.error('❌ Error in batch quiz processing:', error);
    throw error;
  }
}

/**
 * Clear quiz-related cache
 * @param {number} quizId - The quiz ID
 * @param {number} creatorId - The creator's user ID
 */
async function clearQuizCache(quizId, creatorId) {
  try {
    const cacheKeys = [
      // for Creator
      CACHE_KEYS.QUIZ.QUIZ_LIST_BY_USER_ID(creatorId),
      CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_ID(quizId),
      CACHE_KEYS.QUIZ.QUIZ_HOME_DASHBOARD(creatorId),
      CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPT_BY_QUIZ_ID(quizId),
    ];

    for (const key of cacheKeys) {
      await RedisService.del(key);
    }
    await RedisService.deletePattern(CACHE_KEYS.QUIZ.QUIZ_ROOMS_BY_COURSE_ID_PATTERN);
    await RedisService.deletePattern(CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPTS_BY_STUDENT_PATTERN);

    console.log(`🗑️ Cleared cache for quiz ${quizId}`);
  } catch (error) {
    console.error('⚠️ Error clearing cache:', error);
    // Don't throw - cache clearing failure shouldn't stop the main operation
  }
}

/**
 * Send notifications to students when quiz becomes active
 * @param {Object} quiz - The quiz object with course details
 */
async function notifyStudentsQuizActive(quiz) {
  try {
    // Get all students in the course/branch/semester
    const groupId = [
      {
        courseId: quiz.subjectsmappinginfo?.course_id,
        branchId: quiz.subjectsmappinginfo?.branch_id,
        semesterId: quiz.subjectsmappinginfo?.semester_id,
      },
    ];

    const students = await UserNotificationService.getStudentFcmTokenByGroup(groupId);

    if (students.length > 0) {
      const tokens = formatTokens(students);

      await pushNotificationJob({
        message: {
          title: 'Quiz Now Active! 🎯',
          body: `${quiz.quiz_title} is now available. Good luck!`,
          data: {
            url: NOTIFICATION_URLS.QUIZ_HOME,
          },
        },
        tokens: tokens,
        type: PUSH_NOTIFICATION_TYPES.BROADCAST,
        priority: PRIORITY_TYPES.HIGH,
      });

      console.log(`📱 Sent notifications to ${tokens.length} students`);
    }
  } catch (error) {
    console.error('⚠️ Error sending student notifications:', error);
    // Don't throw - notification failure shouldn't stop the main operation
  }
}

export { quizSchedulerWorker };
