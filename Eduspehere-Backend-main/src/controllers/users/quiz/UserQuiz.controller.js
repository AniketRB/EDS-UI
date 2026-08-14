import config from '@/config/app.config.js';
import { pushNotificationJob } from '@/queues/jobs/queue.job.js';
import { APIResponse, CustomError } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import { UserQuizService } from '@/services/v1/users/UserQuiz.service.js';
import { formatTokens } from '@/utils/app.utils.js';
import {
  CACHE_KEYS,
  NOTIFICATION_URLS,
  PRIORITY_TYPES,
  PUSH_NOTIFICATION_TYPES,
  QUESTION_TYPES,
  QUIZ_STATUS,
  USER_TYPES,
} from '@/utils/constants/app.constant.js';

export class UserQuizController {
  /**
   * Get Quiz Home Dashboard
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The quiz home dashboard data
   */
  static getQuizHomeDashboard = async (req, res) => {
    try {
      const { userId } = req.user;
      const isSuperAdmin = req.user.userTypeName === USER_TYPES.SUPER_ADMIN;
      const userCourseId = req.user.courseId;
      const userBranchId = req.user.branchId;

      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_HOME_DASHBOARD(userId);
      const cachedDashboard = await RedisService.get(cacheKey);

      if (cachedDashboard) {
        return APIResponse.success(
          res,
          cachedDashboard,
          'Quiz home dashboard fetched successfully',
        );
      }

      const dashboardData = await UserQuizService.getQuizHomeDashboard(
        userId,
        isSuperAdmin,
        userCourseId,
        userBranchId,
      );

      await RedisService.set(cacheKey, dashboardData, config.REDIS.TTL.HOUR_1);

      return APIResponse.success(res, dashboardData, 'Quiz home dashboard fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Room
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The quiz room details
   */
  static getQuizRooms = async (req, res) => {
    try {
      const userId = req.user.userId;
      const isSuperAdmin = req.user.userTypeName === USER_TYPES.SUPER_ADMIN;

      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_LIST_BY_USER_ID(userId);
      const cachedQuizRooms = await RedisService.get(cacheKey);

      if (cachedQuizRooms) {
        return APIResponse.success(res, cachedQuizRooms, 'Quiz rooms details fetched successfully');
      }

      const quizRooms = await UserQuizService.getQuizRooms(userId, isSuperAdmin);

      await RedisService.set(cacheKey, quizRooms, config.REDIS.TTL.MIN_5);

      return APIResponse.success(res, quizRooms, 'Quiz rooms details fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Room By Quiz ID
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The quiz room details
   */
  static getQuizRoomByQuizId = async (req, res) => {
    try {
      const userId = req.user.userId;
      const quizId = parseInt(req.params.quizId);
      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_ID(quizId);
      const cachedQuizRoom = await RedisService.get(cacheKey);

      if (cachedQuizRoom) {
        return APIResponse.success(res, cachedQuizRoom, 'Quiz room details fetched successfully');
      }

      const quizRoom = await UserQuizService.getQuizRoomByQuizId(quizId, userId);

      await RedisService.set(cacheKey, quizRoom, config.REDIS.TTL.MIN_5);

      return APIResponse.success(res, quizRoom, 'Quiz room details fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Attempts Summary
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The quiz attempts summary
   */
  static getQuizAttemptsSummary = async (req, res) => {
    try {
      const userId = req.user.userId;
      const quizId = req.params.quizId;
      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPT_BY_QUIZ_ID(quizId);
      const cachedQuizAttemptsSummary = await RedisService.get(cacheKey);

      if (cachedQuizAttemptsSummary) {
        return APIResponse.success(
          res,
          cachedQuizAttemptsSummary,
          'Quiz attempts summary fetched successfully',
        );
      }

      const quizAttemptsSummary = await UserQuizService.getQuizAttemptsSummary(quizId, userId);

      await RedisService.set(cacheKey, quizAttemptsSummary);

      return APIResponse.success(
        res,
        quizAttemptsSummary,
        'Quiz attempts summary fetched successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Attempt Summary By ID
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The quiz attempt summary
   */
  static getQuizAttemptSummaryById = async (req, res) => {
    try {
      const userId = req.user.userId;
      const quizId = req.params.quizId;
      const attemptId = req.params.id;
      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPT_BY_ID(attemptId);
      const cachedQuizAttemptSummary = await RedisService.get(cacheKey);

      if (cachedQuizAttemptSummary) {
        return APIResponse.success(
          res,
          cachedQuizAttemptSummary,
          'Quiz attempt summary fetched successfully',
        );
      }

      const quizAttemptSummary = await UserQuizService.getQuizAttemptSummaryById(
        quizId,
        attemptId,
        userId,
      );

      await RedisService.set(cacheKey, quizAttemptSummary, config.REDIS.TTL.HOUR_1);

      return APIResponse.success(
        res,
        quizAttemptSummary,
        'Quiz attempt summary fetched successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Create Quiz
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The quiz details
   */
  static createQuiz = async (req, res) => {
    try {
      const userId = req.user.userId;
      const { isGeneral = false, audience = {}, subjectMappingId } = req.body;

      // Regular quiz
      if (!isGeneral) {
        if (!subjectMappingId) {
          return APIResponse.error(res, 'Subject must be provided for regular quiz', 400);
        }

        if (audience && Object.keys(audience).length > 0) {
          return APIResponse.error(res, 'Audience must be empty for regular quiz', 400);
        }
      }

      // General quiz
      if (isGeneral) {
        if (subjectMappingId) {
          return APIResponse.error(res, 'Subject must not be provided for general quiz', 400);
        }

        if (!audience || Object.keys(audience).length === 0) {
          return APIResponse.error(res, 'Audience must be provided for general quiz', 400);
        }

        // Validate required audience fields
        const requiredFields = ['courseId', 'branchId', 'semesterId'];
        // 0 is also a valid value
        const missing = requiredFields.filter((field) => !audience[field] && audience[field] !== 0);

        if (missing.length > 0) {
          return APIResponse.error(
            res,
            `Missing required audience fields: ${missing.join(', ')}`,
            400,
          );
        }
      }

      const quiz = await UserQuizService.createQuiz(req.body, userId);
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_HOME_DASHBOARD(userId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_LIST_BY_USER_ID(userId));

      return APIResponse.success(res, quiz, 'Quiz created successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Questions
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The question details
   */
  static getQuizQuestions = async (req, res) => {
    try {
      const userId = req.user.userId;
      const quizId = req.params.quizId;
      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_QUESTION_BY_QUIZ_ID(quizId);
      const cachedQuizQuestions = await RedisService.get(cacheKey);

      if (cachedQuizQuestions) {
        return APIResponse.success(res, cachedQuizQuestions, 'Quiz questions fetched successfully');
      }

      const quizQuestions = await UserQuizService.getQuizQuestions(quizId, userId);

      await RedisService.set(cacheKey, quizQuestions, config.REDIS.TTL.DAY_1);

      return APIResponse.success(res, quizQuestions, 'Quiz questions fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Add Question
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The question details
   */
  static addQuestion = async (req, res) => {
    try {
      const userId = req.user.userId;
      const quizId = req.params.quizId;
      const { questions } = req.body;

      // Validate questions to check if in multiple choice and single choice, options are provided and at least one option is correct
      questions.forEach((question) => {
        if (
          question.questionType === QUESTION_TYPES.MULTIPLE_CHOICE ||
          question.questionType === QUESTION_TYPES.SINGLE_CHOICE
        ) {
          if (!question.questionOptions || question.questionOptions.length === 0) {
            throw new CustomError(
              'Options are required for multiple choice and single choice questions',
              400,
            );
          }
          if (!question.questionOptions.some((option) => option.isCorrect)) {
            throw new CustomError(
              'At least one option must be correct for multiple choice and single choice questions',
              400,
            );
          }
        }
      });

      const quiz = await UserQuizService.addQuestion(questions, quizId, userId);
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_ID(quizId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_QUESTION_BY_QUIZ_ID(quizId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_HOME_DASHBOARD(userId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_LIST_BY_USER_ID(userId));

      return APIResponse.success(res, quiz, 'Question added successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Update Quiz Status
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The quiz details
   */
  static updateQuizStatus = async (req, res) => {
    try {
      const quizId = req.params.quizId;
      const userId = req.user.userId;
      const { title, status, scheduledAt, timeLimit, passingScore, instructions } = req.body;

      const quiz = await UserQuizService.updateQuizStatus(quizId, {
        title,
        status,
        scheduledAt,
        timeLimit,
        passingScore,
        instructions,
      });

      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_ID(quizId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_HOME_DASHBOARD(userId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_LIST_BY_USER_ID(userId));
      if ([QUIZ_STATUS.SCHEDULED, QUIZ_STATUS.ACTIVE].includes(status)) {
        console.log('Clearing cache for quiz rooms by course id pattern');

        await RedisService.deletePattern(CACHE_KEYS.QUIZ.QUIZ_ROOMS_BY_COURSE_ID_PATTERN);
      }

      return APIResponse.success(res, quiz, 'Quiz status updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Delete Quiz
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The quiz details
   */
  static deleteQuiz = async (req, res, next) => {
    try {
      const quizId = req.params.quizId;
      const userId = req.user.userId;

      const quiz = await UserQuizService.deleteQuiz(quizId, userId);
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_ID(quizId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_HOME_DASHBOARD(userId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_LIST_BY_USER_ID(userId));

      return APIResponse.success(res, quiz, 'Quiz deleted successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update Question
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The question details
   */
  static updateQuestion = async (req, res) => {
    try {
      const { quizId, questionIds } = req.body;
      const userId = req.user.userId;

      const questionIdSet = new Set(questionIds);

      if (questionIdSet.size !== questionIds.length) {
        throw new CustomError('Duplicate question IDs found. Please remove duplicates.', 400);
      }

      await UserQuizService.updateQuestion(quizId, questionIds);
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_ID(quizId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_QUESTION_BY_QUIZ_ID(quizId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_HOME_DASHBOARD(userId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_LIST_BY_USER_ID(userId));

      return APIResponse.success(res, quizId, 'Question updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Delete Question
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The question details
   */
  static deleteQuestion = async (req, res) => {
    try {
      const { quizId, questionId } = req.body;
      const userId = req.user.userId;

      const quiz = await UserQuizService.deleteQuestion(quizId, questionId);

      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_ID(quizId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_QUESTION_BY_QUIZ_ID(quizId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_HOME_DASHBOARD(userId));
      await RedisService.deletePattern(CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_USER_PATTERN);

      return APIResponse.success(res, quizId, 'Question deleted successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Auto Mark Quiz
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The quiz details
   */
  static autoMarkQuiz = async (req, res) => {
    try {
      const quizId = req.params.quizId;
      const { userId } = req.body;

      const quiz = await UserQuizService.autoMarkQuiz(quizId, userId);

      const groupdIds = quiz.groupId;
      const tokens = await UserNotificationService.getStudentFcmTokenByGroup([groupdIds]);
      const formattedTokens = formatTokens(tokens);

      await Promise.all([
        await RedisService.deletePattern(CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPTS_BY_STUDENT_PATTERN),
        await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPT_BY_QUIZ_ID(quizId)),
        await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_ID(quizId)),
        await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_LIST_BY_USER_ID(userId)),
        await RedisService.del(CACHE_KEYS.QUIZ.ANALYTICS.TOP_PERFORMER_BY_QUIZ(quizId)),
        await RedisService.deletePattern(
          CACHE_KEYS.QUIZ.ANALYTICS.GROUPED_BY_SCORE_BY_QUIZ(quizId),
        ),
        await RedisService.deletePattern(CACHE_KEYS.QUIZ.ANALYTICS.PASS_FAIL_BY_QUIZ(quizId)),
        await RedisService.deletePattern(
          CACHE_KEYS.QUIZ.ANALYTICS.QUESTIONS_DIFFICULTY_BY_QUIZ(quizId),
        ),
      ]);

      await pushNotificationJob({
        message: {
          title: 'Quiz Result! 🎯',
          body: `Your quiz ${quiz.quizTitle} has been graded.`,
          data: {
            url: NOTIFICATION_URLS.ATTEMPTS,
          },
        },
        tokens: formattedTokens,
        type: PUSH_NOTIFICATION_TYPES.BROADCAST,
        priority: PRIORITY_TYPES.HIGH,
      });

      return APIResponse.success(res, quiz, 'Quiz auto marked successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Question Bank with pagination
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Promise<Object>} The paginated question bank details
   */
  static getQuizQuestionBank = async (req, res) => {
    try {
      const userId = req.user.userId;
      const quizId = req.params.id;

      // Extract pagination and filter parameters from query
      const { page, limit, search, questionType } = req.query;

      const quizQuestionBank = await UserQuizService.getQuizQuestionBank(
        quizId,
        page,
        limit,
        search,
        questionType,
      );

      return APIResponse.success(res, quizQuestionBank, 'Quiz question bank fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };
}
