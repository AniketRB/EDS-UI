import { Redis } from 'ioredis';
import config from './app.config.js';

const connectionOptions = {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
};
console.log(config.REDIS);

const redis = config.REDIS.URL
  ? new Redis(config.REDIS.URL, connectionOptions)
  : new Redis({
      ...connectionOptions,
      host: config.REDIS.HOST || '127.0.0.1',
      port: Number(config.REDIS.PORT || 6379),
      ...(config.REDIS.USERNAME ? { username: config.REDIS.USERNAME } : {}),
      ...(config.REDIS.PASSWORD ? { password: config.REDIS.PASSWORD } : {}),
      ...(config.REDIS.TLS ? { tls: {} } : {}),
    });

export default redis;
