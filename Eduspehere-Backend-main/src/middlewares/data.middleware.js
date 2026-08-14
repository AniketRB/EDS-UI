import config from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { ConfigService } from '@/services/v1/users/Config.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

// Data Middleware for validating metadata
export const validateMetadata = (key, value, message = 'Action not allowed') => {
  return async (req, res, next) => {
    try {
      const cacheKey = CACHE_KEYS.METADATA.WITH_KEY(key);
      const cachedData = await RedisService.get(cacheKey);

      // ✅ If cached value exists
      if (cachedData) {
        if (cachedData === value) {
          return next(); // allowed
        } else {
          return APIResponse.error(res, message, 400);
        }
      }

      // ❌ If not cached, check database
      const result = await ConfigService.getConfig(key);

      if (!result) {
        return APIResponse.error(res, 'Metadata not found', 404);
      }

      if (result.data_value === value) {
        // Cache valid value
        await RedisService.set(cacheKey, value, config.REDIS.TTL.DAY_1);
        return next();
      } else {
        return APIResponse.error(res, message, 400);
      }
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  };
};
