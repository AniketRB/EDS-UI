import crypto from 'node:crypto';
import config from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const CLAIM_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return count
`;

const RELEASE_SCRIPT = `
local count = redis.call('DECR', KEYS[1])
if count <= 0 then redis.call('DEL', KEYS[1]) end
return count
`;

export const claimDropRateLimit = async ({
  schoolId,
  deviceToken,
  windowSeconds,
  maxSubmissions,
}) => {
  if (!config.DROP_RATE_LIMIT_SECRET) {
    throw new CustomError('The Drop rate limiter is not configured', 503);
  }
  const digest = crypto
    .createHmac('sha256', config.DROP_RATE_LIMIT_SECRET)
    .update(deviceToken)
    .digest('hex');
  const key = `edusphere:drop:${schoolId}:${digest}`;
  const { default: redis } = await import('@/config/cache.config.js');
  const count = Number(await redis.eval(CLAIM_SCRIPT, 1, key, windowSeconds));
  if (count > maxSubmissions) {
    throw new CustomError('A Drop was already submitted in the current cooldown window', 429);
  }

  return {
    release: () => redis.eval(RELEASE_SCRIPT, 1, key),
  };
};
