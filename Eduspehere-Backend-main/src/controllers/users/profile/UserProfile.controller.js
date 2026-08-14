import { pushNotificationJob } from '@/queues/jobs/queue.job.js';
import { AwsS3Service } from '@/services/core/AwsS3.service.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { UserProfileService } from '@/services/v1/users/UserProfile.service.js';
import { FILE_KEYS, USER_TYPES } from '@/utils/constants/app.constant.js';

export class UserProfileController {
  /**
   * @description Get all users
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async getAllUsers(req, res) {
    try {
      const user = req.user;
      const { role } = req.query;
      const isSuperAdmin = user.isSuperAdmin;
      const users = await UserProfileService.getAllUsers(user, isSuperAdmin, role);
      return APIResponse.success(res, users, 'Users fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * @description Get all users basic information
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async getAllUsersBasic(req, res) {
    try {
      const user = req.user;
      const isSuperAdmin = user.isSuperAdmin;
      const users = await UserProfileService.getAllUsersBasic(user, isSuperAdmin);
      return APIResponse.success(res, users, 'Users fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * @description Get user profile by ID with all related information
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async getUserProfileById(req, res, next) {
    try {
      const { userId } = req.params;
      const userProfile = await UserProfileService.getUserProfileById(parseInt(userId));
      return APIResponse.success(res, userProfile, 'User profile fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * @description Update user profile
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async updateUserProfile(req, res) {
    try {
      const { userId } = req.user;
      const { fullName, userName, address, phoneNumber, dob } = req.body;

      const userProfile = await UserProfileService.updateUserProfile(userId, {
        fullName,
        userName,
        address,
        phoneNumber,
        dob,
      });

      return APIResponse.success(res, userProfile, 'User profile updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * @description Update user type
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async updateUserType(req, res) {
    try {
      const { userId, userTypeId } = req.body;

      const userProfile = await UserProfileService.updateUserType(userId, { userTypeId });

      return APIResponse.success(res, userProfile, 'User type updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * @description Update academic permission
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async updateAcademicPermission(req, res) {
    try {
      const { userId, isFirstYearFaculty, courseId, branchId } = req.body;

      const userProfile = await UserProfileService.updateAcademicPermission(userId, {
        isFirstYearFaculty,
        courseId,
        branchId,
      });

      return APIResponse.success(res, userProfile, 'Academic permission updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * @description Update user profile image
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async updateUserProfileImage(req, res) {
    const { url } = req.files[FILE_KEYS.PROFILE_IMAGE];
    try {
      const { userId } = req.user;

      await UserProfileService.updateUserProfileImage(userId, url);

      return APIResponse.success(res, url, 'User profile image updated successfully');
    } catch (error) {
      try {
        await AwsS3Service.deleteFileFromS3(url);
      } catch (error) {
        return APIResponse.error(res, error.message, error.statusCode);
      }
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * @description Get my assigned subjects
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async getMyAssignedSubjects(req, res) {
    try {
      const { userId } = req.user;
      const subjects = await UserProfileService.getMyAssignedSubjects(userId);
      return APIResponse.success(res, subjects, 'My assigned subjects fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * @description Ping user
   * @param {Object} req
   * @param {Object} res
   * @returns {Object}
   */
  static async pingUser(req, res) {
    try {
      const { userId } = req.params;
      const user = req.user;

      const userToken = await UserProfileService.getUserToken(parseInt(userId));

      if (userToken) {
        await pushNotificationJob({
          message: {
            title: `Ping from ${user?.userFullName}`,
            body: 'Ping',
          },
          tokens: userToken,
          type: 'single',
          priority: 'high',
        });
      }

      return APIResponse.success(res, userToken, 'User pinged successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
