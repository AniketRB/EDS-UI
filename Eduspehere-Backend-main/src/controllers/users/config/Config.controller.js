import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { ConfigService } from '@/services/v1/users/Config.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class ConfigController {
  /**
   * Get all config
   * @param {Object} req
   * @param {Object} res
   * @param {Function} next
   * @returns {Object}
   */
  static async getAllConfig(req, res, next) {
    try {
      const cacheKey = CACHE_KEYS.METADATA.ALL;
      const cachedConfig = await RedisService.get(cacheKey);

      if (cachedConfig) {
        return APIResponse.success(res, cachedConfig, 'Config fetched successfully');
      }

      const config = await ConfigService.getAllConfig();

      await RedisService.set(cacheKey, config);

      return APIResponse.success(res, config, 'Config fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update config
   * @param {Object} req
   * @param {Object} res
   * @param {Function} next
   * @returns {Object}
   */
  static async updateConfig(req, res, next) {
    try {
      const { data_key, data_value } = req.body;
      const config = await ConfigService.updateConfig(data_key, data_value);
      await RedisService.set(CACHE_KEYS.METADATA.WITH_KEY(data_key), data_value);
      await RedisService.del(CACHE_KEYS.METADATA.ALL);
      return APIResponse.success(res, config, 'Config updated successfully');
    } catch (error) {
      next(error);
    }
  }
}
