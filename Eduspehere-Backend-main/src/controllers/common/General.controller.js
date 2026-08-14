import { pushNotificationJob } from '@/queues/jobs/queue.job.js';
import { GeneralService } from '@/services/common/General.service.js';
import { PushNotificationService } from '@/services/common/pushNotification.service.js';
import { AwsS3Service } from '@/services/core/AwsS3.service.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { sendCustomTelegramMessage } from '@/services/core/notifier.service.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { UserNotificationService } from '@/services/v1/users/UserNotification.service.js';
import {
  CACHE_KEYS,
  FILE_FOLDERS,
  FILE_KEYS,
  NOTIFICATION_URLS,
  PRIORITY_TYPES,
  PUSH_NOTIFICATION_TYPES,
} from '@/utils/constants/app.constant.js';

export class GeneralController {
  /**
   * Get all programs
   * Route: /api/v1/common/programs
   */
  static async getAllPrograms(req, res) {
    try {
      let programs = await RedisService.get(CACHE_KEYS.GENERAL.ALL_PROGRAMS);

      if (!programs) {
        programs = await GeneralService.getAllPrograms();
        await RedisService.set(CACHE_KEYS.GENERAL.ALL_PROGRAMS, programs);
      }

      return APIResponse.success(res, programs, 'Programs fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all branches
   * Route: /api/v1/common/branches
   */
  static async getAllBranches(req, res) {
    try {
      let branches = await RedisService.get(CACHE_KEYS.GENERAL.ALL_BRANCHES);

      if (!branches) {
        branches = await GeneralService.getAllBranches();
        await RedisService.set(CACHE_KEYS.GENERAL.ALL_BRANCHES, branches);
      }

      return APIResponse.success(res, branches, 'Branches fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all cities
   * Route: /api/v1/common/cities
   */
  static async getAllCities(req, res) {
    try {
      let cities = await RedisService.get(CACHE_KEYS.GENERAL.ALL_CITIES);

      if (!cities) {
        cities = await GeneralService.getAllCities();
        await RedisService.set(CACHE_KEYS.GENERAL.ALL_CITIES, cities);
      }

      return APIResponse.success(res, cities, 'Cities fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all semesters
   * Route: /api/v1/common/semesters
   */
  static async getAllSemesters(req, res) {
    try {
      let semesters = await RedisService.get(CACHE_KEYS.GENERAL.ALL_SEMESTERS);

      if (!semesters) {
        semesters = await GeneralService.getAllSemesters();
        await RedisService.set(CACHE_KEYS.GENERAL.ALL_SEMESTERS, semesters);
      }

      return APIResponse.success(res, semesters, 'Semesters fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all years
   * Route: /api/v1/common/years
   */
  static async getAllYears(req, res) {
    try {
      let years = await RedisService.get(CACHE_KEYS.GENERAL.ALL_YEARS);

      if (!years) {
        years = await GeneralService.getAllYears();
        await RedisService.set(CACHE_KEYS.GENERAL.ALL_YEARS, years);
      }

      return APIResponse.success(res, years, 'Years fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all qualification types
   * Route: /api/v1/common/qualification-types
   */
  static async getAllQualificationTypes(req, res) {
    try {
      let qualificationTypes = await RedisService.get(CACHE_KEYS.GENERAL.ALL_QUALIFICATION_TYPES);

      if (!qualificationTypes) {
        qualificationTypes = await GeneralService.getAllQualificationTypes();
        await RedisService.set(CACHE_KEYS.GENERAL.ALL_QUALIFICATION_TYPES, qualificationTypes);
      }
      return APIResponse.success(
        res,
        qualificationTypes,
        'Qualification types fetched successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all achievement categories
   * Route: /api/v1/common/achievement-categories
   */
  static async getAllAchievementCategories(req, res) {
    try {
      let achievementCategories = await RedisService.get(
        CACHE_KEYS.GENERAL.ALL_ACHIEVEMENT_CATEGORIES,
      );

      if (!achievementCategories) {
        achievementCategories = await GeneralService.getAllAchievementCategories();
        await RedisService.set(
          CACHE_KEYS.GENERAL.ALL_ACHIEVEMENT_CATEGORIES,
          achievementCategories,
        );
      }

      return APIResponse.success(
        res,
        achievementCategories,
        'Achievement categories fetched successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Verify registration code
   * Route: /api/v1/common/verify-registration-code
   */
  static async verifyRegistrationCode(req, res) {
    try {
      const { registrationCode } = req.body;

      const isRegistrationCodeValid = await GeneralService.verifyRegistrationCode(registrationCode);

      return APIResponse.success(
        res,
        isRegistrationCodeValid,
        'Registration code verified successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all user types
   * Route: /api/v1/common/general/user-types
   */
  static async getAllUserTypes(req, res) {
    try {
      let userTypes = await RedisService.get(CACHE_KEYS.GENERAL.ALL_USER_TYPES);

      if (!userTypes) {
        userTypes = await GeneralService.getAllUserTypes();
        await RedisService.set(CACHE_KEYS.GENERAL.ALL_USER_TYPES, userTypes);
      }

      return APIResponse.success(res, userTypes, 'User types fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  // --------------------------------------------------
  // File Management Controller
  // --------------------------------------------------

  /**
   * File Upload
   * Route: /api/v1/common/general/file-upload
   * Method: POST
   */
  static async fileUpload(req, res, next) {
    try {
      const { url, originalName, type } = req.files[FILE_KEYS.DOCUMENT];
      await sendCustomTelegramMessage({
        message: 'File uploaded successfully',
        body: {
          url,
          originalName,
          type,
        },
      });

      return APIResponse.success(res, { url, originalName, type }, 'File uploaded successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * File Delete
   * Route: /api/v1/common/general/file-delete
   * Method: DELETE
   */
  static async fileDelete(req, res, next) {
    try {
      const { url } = req.body;

      await AwsS3Service.deleteFileFromS3(url, FILE_FOLDERS.DOCUMENTS);

      return APIResponse.success(res, url, 'File deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  // ---------------------------------------------------
  // Feature Release Controller
  // ---------------------------------------------------

  /**
   * Get feature release dashboard
   * Route: /api/v1/common/general/feature-release
   * Method: GET
   */
  static async getFeatureReleaseDashboard(req, res) {
    try {
      res.render('index');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Create feature release
   * Route: /api/v1/common/general/feature-release
   * Method: POST
   */
  static async createFeatureRelease(req, res) {
    try {
      const { title, description, secretCode } = req.body;
      const daySecret = 'LOVELY-' + new Date().toISOString().slice(0, 10);

      if (secretCode !== daySecret) {
        return APIResponse.error(res, 'Invalid secret code', 400);
      }

      const result = await UserNotificationService.getMultiStudentFcmToken([], true);
      const tokens = result
        ?.map((student) => student?.subscription_token)
        ?.filter((token) => token);

      await pushNotificationJob({
        message: {
          title,
          body: description,
          data: {
            url: NOTIFICATION_URLS.HOME,
          },
        },
        tokens,
        type: PUSH_NOTIFICATION_TYPES.BROADCAST,
        priority: PRIORITY_TYPES.HIGH,
      });

      return APIResponse.success(res, tokens.length, 'Feature release created successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * FCM Token Cleanup
   * Route: /api/v1/common/general/fcm-token-cleanup
   * Method: GET
   */
  static async fcmTokenCleanup(req, res) {
    try {
      const tokenData = await UserNotificationService.getMultiStudentFcmToken([], true);
      const result = await PushNotificationService.sendAnCleanTokens(tokenData);

      return APIResponse.success(res, result, 'FCM token cleanup completed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}

export default GeneralController;
