import config from '@/config/app.config.js';
import redis from '@/config/cache.config.js';
import { APPLICATION_ENV_TYPES } from '@/utils/constants/app.constant.js';

export class RedisService {
  static async set(key, value, ttl = config.REDIS.TTL.MIN_5) {
    value = JSON.stringify(value);
    if (config.ENV === APPLICATION_ENV_TYPES.PROD) {
      await redis.set(key, value, 'EX', ttl);
    }
  }

  static async get(key) {
    const value = await redis.get(key);
    const parsedValue = JSON.parse(value);
    return Array.isArray(parsedValue) ? [...parsedValue] : parsedValue;
  }

  static async del(key) {
    await redis.del(key);
  }

  static async expire(key, ttl) {
    await redis.expire(key, ttl);
  }

  static async keys(pattern) {
    return await redis.keys(pattern);
  }

  static async flushall() {
    await redis.flushall();
  }

  static async flushdb() {
    await redis.flushdb();
  }

  static async getAll(pattern = '*') {
    const keys = await redis.keys(pattern);

    if (!keys.length) {
      return {};
    }

    const pipeline = redis.multi();
    keys.forEach((key) => pipeline.get(key));
    const values = await pipeline.exec();

    const result = {};
    keys.forEach((key, index) => {
      try {
        result[key] = JSON.parse(values[index][1]);
      } catch {
        result[key] = values[index][1];
      }
    });

    return result;
  }

  static async deletePattern(pattern) {
    const keys = await redis.keys(pattern);
    if (keys.length) {
      await redis.del(keys);
    }
  }
  ƒ;
}
