import config, { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';
import { METADATA_KEYS } from '@/utils/constants/db.constant.js';

export class ConfigService {
  /**
   * Get all config
   * @returns {Promise<Array<Object>>}
   */
  static async getAllConfig() {
    try {
      const config = await prisma.webappmetadata.findMany({
        where: {
          data_key: {
            in: Object.values(METADATA_KEYS),
          },
        },
        orderBy: {
          data_key: 'asc',
        },
      });
      return config;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Update config
   * @param {string} data_key
   * @param {string} data_value
   * @returns {Promise<Object>}
   */
  static async updateConfig(data_key, data_value) {
    try {
      const configData = await prisma.webappmetadata.update({
        where: {
          data_key,
        },
        data: {
          data_value,
        },
      });

      if (data_key === METADATA_KEYS.REGISTRATION_CODE) {
        const cacheKey = CACHE_KEYS.GENERAL.REGISTRATION_CODE;
        await RedisService.set(cacheKey, configData.data_value, config.REDIS.TTL.HOUR_1);
      }

      return configData;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  static async getConfig(key) {
    try {
      const configData = await prisma.webappmetadata.findUnique({
        where: {
          data_key: key,
        },
      });
      return configData;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
