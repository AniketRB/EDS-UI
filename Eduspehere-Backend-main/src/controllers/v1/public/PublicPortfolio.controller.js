import config from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { PublicPortfolioService } from '@/services/v1/public/PublicPortfolio.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class PublicPortfolioController {
  static async getPortfolio(req, res) {
    try {
      const { slug } = req.params;

      if (!slug || slug.length < 4) {
        return APIResponse.error(res, 'Invalid portfolio URL', 400);
      }

      const cacheKey = CACHE_KEYS.STUDENT.PUBLIC_PORTFOLIO_BY_SLUG(slug);
      const cached = await RedisService.get(cacheKey);
      if (cached) {
        return APIResponse.success(res, cached, 'Portfolio fetched successfully');
      }
      const portfolio = await PublicPortfolioService.getPublicPortfolio(slug);

      await RedisService.set(cacheKey, portfolio, config.REDIS.TTL.HOUR_1);

      return APIResponse.success(res, portfolio, 'Portfolio fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }
}
