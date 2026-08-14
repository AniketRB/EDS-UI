import { SCHOOL_ACCESS_MODES } from '@/domain/tenant/schoolAccess.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { AchievementService } from '@/services/v1/achievement.service.js';
import { ConfigurationService } from '@/services/v1/configuration.service.js';

const SYSTEM_ADMIN_ACCESS = SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL;
const configurationErrorResponse = (res, error, fallback) =>
  APIResponse.error(res, error.statusCode ? error.message : fallback, error.statusCode ?? 500);

export class ConfigurationController {
  static async getSchoolConfiguration(req, res) {
    try {
      const data = await ConfigurationService.getSchoolConfiguration(
        req.params.schoolId,
        req.user,
        SYSTEM_ADMIN_ACCESS,
      );
      return APIResponse.success(res, data, 'School configuration fetched successfully');
    } catch (error) {
      return configurationErrorResponse(
        res,
        error,
        'School configuration could not be loaded. Please try again.',
      );
    }
  }

  static async updateSchoolConfiguration(req, res) {
    try {
      const data = await ConfigurationService.updateSchoolConfiguration(
        req.params.schoolId,
        req.body,
        req.user,
        SYSTEM_ADMIN_ACCESS,
      );
      return APIResponse.success(res, data, 'School configuration updated successfully');
    } catch (error) {
      return configurationErrorResponse(
        res,
        error,
        'School configuration could not be saved. Please try again.',
      );
    }
  }

  static async listAchievementCategories(req, res) {
    try {
      const data = await AchievementService.listCategories(
        { includeInactive: true },
        req.user,
        req.params.schoolId,
      );
      return APIResponse.success(res, data, 'Achievement categories fetched successfully');
    } catch (error) {
      return configurationErrorResponse(
        res,
        error,
        'Achievement categories could not be loaded. Please try again.',
      );
    }
  }

  static async createAchievementCategory(req, res) {
    try {
      const data = await AchievementService.createCategory(
        req.body.category,
        req.user,
        req.params.schoolId,
      );
      return APIResponse.success(res, data, 'Achievement category created successfully', 201);
    } catch (error) {
      return configurationErrorResponse(
        res,
        error,
        'Achievement category could not be created. Please try again.',
      );
    }
  }

  static async updateAchievementCategory(req, res) {
    try {
      const data = await AchievementService.updateCategory(
        req.params.categoryId,
        req.body.category,
        req.user,
        req.params.schoolId,
      );
      return APIResponse.success(res, data, 'Achievement category updated successfully');
    } catch (error) {
      return configurationErrorResponse(
        res,
        error,
        'Achievement category could not be updated. Please try again.',
      );
    }
  }
}
