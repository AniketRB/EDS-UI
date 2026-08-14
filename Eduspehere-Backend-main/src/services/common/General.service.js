import config, { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';
import { METADATA_KEYS } from '@/utils/constants/db.constant.js';
import { RedisService } from '../core/Redis.service.js';

export class GeneralService {
  /**
   * Get all programs
   * @returns {Promise<CourseInfo[]>}
   */
  static async getAllPrograms() {
    try {
      const programs = await prisma.courseinfo.findMany();
      return programs;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all branches
   * @returns {Promise<BranchInfo[]>}
   */
  static async getAllBranches() {
    try {
      const branches = await prisma.branchinfo.findMany();
      return branches;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all semesters
   * @returns {Promise<SemesterInfo[]>}
   */
  static async getAllSemesters() {
    try {
      const semesters = await prisma.semesterinfo.findMany();
      return semesters;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all cities
   * @returns {Promise<CityInfo[]>}
   */
  static async getAllCities() {
    try {
      const cities = await prisma.cityinfo.findMany();
      return cities;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all years
   * @returns {Promise<YearInfo[]>}
   */
  static async getAllYears() {
    try {
      const years = await prisma.yearinfo.findMany();
      return years;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all qualification types
   * @returns {Promise<QualificationTypeInfo[]>}
   */
  static async getAllQualificationTypes() {
    try {
      const qualificationTypes = await prisma.qualificationinfo.findMany();
      return qualificationTypes;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all achievement categories
   * @returns {Promise<AchievementCategoryInfo[]>}
   */
  static async getAllAchievementCategories() {
    try {
      const achievementCategories = await prisma.achievementcategoryinfo.findMany();
      return achievementCategories;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Verify registration code
   * @param {string} registrationCode
   * @returns {Promise<boolean>}
   */
  static async verifyRegistrationCode(registrationCode) {
    let isValid = false;
    try {
      const cacheKey = CACHE_KEYS.GENERAL.REGISTRATION_CODE;

      const cachedData = await RedisService.get(cacheKey);

      if (cachedData) {
        isValid = cachedData == registrationCode;
        if (!isValid) {
          throw new CustomError('Invalid registration code', 400);
        }
        return isValid;
      }

      const result = await prisma.webappmetadata.findUnique({
        where: {
          data_key: METADATA_KEYS.REGISTRATION_CODE,
        },
      });

      await RedisService.set(cacheKey, result.data_value, config.REDIS.TTL.HOUR_1);

      if (!result) {
        throw new CustomError('Registration code not found', 404);
      }

      isValid = result.data_value == registrationCode;

      if (!isValid) {
        throw new CustomError('Invalid registration code', 400);
      }

      return isValid;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all user types
   * @returns {Promise<UserType[]>}
   */
  static async getAllUserTypes() {
    try {
      const userTypes = await prisma.usertypeinfo.findMany({
        select: {
          user_type_id: true,
          user_type_name: true,
        },
      });
      return userTypes;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
