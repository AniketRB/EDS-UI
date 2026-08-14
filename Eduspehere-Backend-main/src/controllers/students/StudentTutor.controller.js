import { pushNotificationJob } from '@/queues/jobs/queue.job.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import TutorService from '@/services/v1/students/Tutor.service.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import { formatTokens } from '@/utils/app.utils.js';
import { PUSH_NOTIFICATION_TYPES } from '@/utils/constants/app.constant.js';
import { TUTOR_STATUS } from '@/utils/constants/db.constant.js';

export default class StudentTutorController {
  /**
   * Get tutor stats
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getStats(req, res, next) {
    try {
      const { isSuperAdmin, courseId, branchId } = req.user;
      const stats = await TutorService.getStats({
        isSuperAdmin,
        courseId,
        branchId,
      });
      return APIResponse.success(res, stats, 'Stats fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get pending tutors
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getPendingTutors(req, res, next) {
    try {
      const { isSuperAdmin, courseId, branchId } = req.user;
      const tutors = await TutorService.getPendingTutors({
        isSuperAdmin,
        courseId,
        branchId,
      });
      return APIResponse.success(res, tutors, 'Tutors fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get my tutor profile
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getMyTutorProfile(req, res, next) {
    try {
      const { studentId } = req.student;
      const tutorProfile = await TutorService.getTutorProfile(studentId);
      return APIResponse.success(res, tutorProfile, 'Tutor profile fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Apply for tutor
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async applyForTutor(req, res, next) {
    try {
      const { studentId } = req.student;
      const { title, tutorBio, skills, attachments } = req.body;

      const tutorProfile = await TutorService.applyForTutor({
        studentId,
        title,
        tutorBio,
        skills,
        attachments,
      });
      return APIResponse.success(res, tutorProfile, 'Tutor profile applied successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all verified tutors
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getAllVerifiedTutors(req, res, next) {
    try {
      const { studentId } = req.student;
      const { skills } = req.query;
      const tutors = await TutorService.getAllVerifiedTutors(studentId, { skills });
      return APIResponse.success(res, tutors, 'Tutors fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get tutor reviews
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getTutorReviews(req, res, next) {
    try {
      const { tutorId } = req.params;
      const reviews = await TutorService.getTutorReviews(tutorId);
      return APIResponse.success(res, reviews, 'Tutor reviews fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get tutor worksheet
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getTutorWorksheet(req, res, next) {
    try {
      const { tutorId } = req.params;
      const worksheet = await TutorService.getTutorWorksheet(tutorId);
      return APIResponse.success(res, worksheet, 'Tutor worksheet fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Add review
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async addReview(req, res, next) {
    try {
      const { studentId } = req.student;
      const { tutorId, rating, review } = req.body;
      const result = await TutorService.postReview(studentId, {
        tutorId,
        rating,
        review,
      });

      const token = await UserNotificationService.getStudentFcmToken(result.student_id);
      await pushNotificationJob({
        tokens: token?.subscription_token,
        message: {
          title: 'New Review',
          body: 'You have received a new review on your tutor profile',
        },
        type: PUSH_NOTIFICATION_TYPES.SINGLE,
      });
      return APIResponse.success(res, result, 'Review posted successfully!');
    } catch (error) {
      next(error);
    }
  }

  //--------------------------------------------
  // System User Routes
  //--------------------------------------------

  /**
   * Get all tutors
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getAllTutors(req, res, next) {
    try {
      const { isSuperAdmin, courseId, branchId } = req.user;

      const tutors = await TutorService.getAllTutors({
        isSuperAdmin,
        courseId,
        branchId,
      });
      return APIResponse.success(res, tutors, 'Tutors fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Take profile action
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async takeProfileAction(req, res, next) {
    try {
      const { userId } = req.user;
      const { tutorId } = req.params;
      const { action, remarks } = req.body;
      const tutor = await TutorService.takeProfileAction(tutorId, userId, { action, remarks });

      const token = await UserNotificationService.getStudentFcmToken(tutor.student_id);

      if (token?.subscription_token) {
        if (action == TUTOR_STATUS.APPROVED) {
          await pushNotificationJob({
            tokens: token?.subscription_token,
            message: {
              title: '🎉 Tutor Profile Approved!',
              body: 'Congratulations! Your tutor profile has been approved. You can now start helping students and earning rewards.',
            },
            type: PUSH_NOTIFICATION_TYPES.SINGLE,
          });

          // Tell others about the new tutor

          const tokensArray = await UserNotificationService.getMultiStudentFcmToken([], true);
          const formattedToken = formatTokens(tokensArray);

          if (formattedToken?.length > 0) {
            await pushNotificationJob({
              tokens: formattedToken,
              message: {
                title: '🎉 New Tutor Approved!',
                body: 'Congratulations! A new tutor has been approved. Check if you are interested in working with them.',
              },
              type: PUSH_NOTIFICATION_TYPES.BROADCAST,
            });
          }
        } else
          await pushNotificationJob({
            tokens: token?.subscription_token,
            message: {
              title: 'Tutor Status Update',
              body: 'Your tutor profile status has been updated! Check your profile for more details.',
            },
            type: PUSH_NOTIFICATION_TYPES.SINGLE,
          });
      }

      return APIResponse.success(res, tutor, 'Tutor status updated successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get tutor profile
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @param {Function} next - The next middleware function
   * @returns {Promise<void>}
   */
  static async getTutorProfile(req, res, next) {
    try {
      const { tutorId } = req.params;
      const tutor = await TutorService.getTutorProfileById(tutorId);
      return APIResponse.success(res, tutor, 'Tutor profile fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
