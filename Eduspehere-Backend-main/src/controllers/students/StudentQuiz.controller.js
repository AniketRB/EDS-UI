import config from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { StudentQuizService } from '@/services/v1/students/StudentQuiz.service.js';
import { StudentQuizSubmissionService } from '@/services/v1/students/StudentQuizSubmission.service.js';
import { queueQuizSubmission } from '@/queues/jobs/quizSubmission.job.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class StudentQuizController {
  /**
   * Get all quizzes for a course
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static getAllQuizzes = async (req, res) => {
    try {
      const {
        studentCourseId: courseId,
        studentBranchId: branchId,
        studentSemesterId: semesterId,
        studentId,
      } = req.user;

      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_ROOMS_BY_COURSE_ID(
        courseId,
        branchId,
        semesterId,
        studentId,
      );
      const cachedQuizzes = await RedisService.get(cacheKey);

      if (cachedQuizzes) {
        // return APIResponse.success(res, cachedQuizzes, 'Quizzes fetched successfully');
      }

      const quizzes = await StudentQuizService.getAllQuizzes(
        courseId,
        branchId,
        semesterId,
        studentId,
      );

      await RedisService.set(cacheKey, quizzes, config.REDIS.TTL.DAY_1);

      return APIResponse.success(res, quizzes, 'Quizzes fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get upcoming quizzes for a course
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static getUpcomingQuizzes = async (req, res) => {
    try {
      const {
        studentCourseId: courseId,
        studentBranchId: branchId,
        studentSemesterId: semesterId,
      } = req.user;

      const quizzes = await StudentQuizService.getUpcomingQuizzes(courseId, branchId, semesterId);

      return APIResponse.success(res, quizzes, 'Quizzes fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get completed quizzes for a course
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static getCompletedQuizzes = async (req, res) => {
    try {
      const {
        studentCourseId: courseId,
        studentBranchId: branchId,
        studentSemesterId: semesterId,
      } = req.user;

      const quizzes = await StudentQuizService.getCompletedQuizzes(courseId, branchId, semesterId);

      return APIResponse.success(res, quizzes, 'Quizzes fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get a specific quiz room by ID
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static getQuizRoom = async (req, res) => {
    try {
      const { quizId } = req.params;

      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_ROOM_BY_ID_FOR_STUDENT(quizId);
      const cachedQuizRoom = await RedisService.get(cacheKey);

      if (cachedQuizRoom) {
        return APIResponse.success(res, cachedQuizRoom, 'Quiz room fetched successfully');
      }

      const quizRoom = await StudentQuizService.getQuizRoom(quizId);

      await RedisService.set(cacheKey, quizRoom, config.REDIS.TTL.DAY_1);

      return APIResponse.success(res, quizRoom, 'Quiz room fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get all questions for a specific quiz
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static getQuizQuestions = async (req, res) => {
    try {
      const { quizId } = req.params;
      const { live } = req.query;

      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_QUESTION_BY_QUIZ_ID_FOR_STUDENT(quizId, !!live);
      const cachedQuizQuestions = await RedisService.get(cacheKey);

      if (cachedQuizQuestions) {
        return APIResponse.success(res, cachedQuizQuestions, 'Quiz questions fetched successfully');
      }

      const quizQuestions = await StudentQuizService.getQuizQuestions(quizId, !!live);

      await RedisService.set(cacheKey, quizQuestions, config.REDIS.TTL.DAY_1);

      return APIResponse.success(res, quizQuestions, 'Quiz questions fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Submit a quiz attempt
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static submitQuiz = async (req, res) => {
    try {
      const { quizId } = req.params;
      const { answers, actions } = req.body;
      const studentId = req.user.studentId;

      // Check if quiz submission is allowed
      const quizSubmissionStatus = await StudentQuizService.getQuizSubmissionStatus(
        quizId,
        studentId,
      );

      if (!quizSubmissionStatus) {
        throw new CustomError('Quiz submission not found', 404);
      }

      // Generate a unique submission ID for tracking
      const submissionId = `${quizId}_${studentId}_${Date.now()}`;
      const submittedAt = new Date();

      // Queue the submission for processing
      await queueQuizSubmission({
        submissionId: submissionId,
        quizId: quizId,
        studentId: studentId,
        answers: answers,
        actions: actions,
        submittedAt: submittedAt,
      });

      // Return immediate response to student
      const response = {
        submissionId: submissionId,
        quizId: quizId,
        submittedAt: submittedAt,
        status: 'queued',
        message: 'Quiz submission queued for processing. You will be notified when processed.',
        processing: true,
        estimatedProcessingTime: '1-2 minutes',
      };
      const {
        studentCourseId: courseId,
        studentBranchId: branchId,
        studentSemesterId: semesterId,
      } = req.user;

      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_ROOMS_BY_COURSE_ID(
        courseId,
        branchId,
        semesterId,
        studentId,
      );
      await RedisService.del(cacheKey);
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPT_BY_QUIZ_ID(quizId));
      await RedisService.del(CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPTS_BY_STUDENT_ID(studentId));

      return APIResponse.success(
        res,
        response,
        'Quiz submission queued for processing. You will be notified when processed.',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get all quiz attempts for a student
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static getAllQuizAttempts = async (req, res) => {
    try {
      const studentId = req.user.studentId;

      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPTS_BY_STUDENT_ID(studentId);
      const cachedQuizAttempts = await RedisService.get(cacheKey);

      if (cachedQuizAttempts) {
        return APIResponse.success(res, cachedQuizAttempts, 'Quiz attempts fetched successfully');
      }
      const quizAttempts = await StudentQuizService.getAllQuizAttempts(studentId);

      await RedisService.set(cacheKey, quizAttempts, config.REDIS.TTL.DAY_1);

      return APIResponse.success(res, quizAttempts, 'Quiz attempts fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get a specific quiz attempt by ID
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static getQuizAttempt = async (req, res) => {
    try {
      const { id: attemptId } = req.params;
      const studentId = req.user.studentId;

      const cacheKey = CACHE_KEYS.QUIZ.QUIZ_ROOM_ATTEMPT_BY_ID_FOR_STUDENT(attemptId, studentId);
      const cachedQuizAttempt = await RedisService.get(cacheKey);

      if (cachedQuizAttempt) {
        return APIResponse.success(res, cachedQuizAttempt, 'Quiz attempt fetched successfully');
      }

      const quizAttempt = await StudentQuizService.getQuizAttempt(attemptId, studentId);

      await RedisService.set(cacheKey, quizAttempt, config.REDIS.TTL.DAY_1);

      return APIResponse.success(res, quizAttempt, 'Quiz attempt fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

  /**
   * Get submission status for a quiz attempt
   * @param {Object} req
   * @param {Object} res
   * @returns {Promise<Object>}
   */
  static getSubmissionStatus = async (req, res) => {
    try {
      const { attemptId } = req.params;
      const studentId = req.user.studentId;

      const status = await StudentQuizSubmissionService.getSubmissionStatus(attemptId, studentId);

      return APIResponse.success(res, status, 'Submission status fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };
}
