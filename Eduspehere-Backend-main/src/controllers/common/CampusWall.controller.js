import config, { prisma } from '@/config/app.config.js';
import { APIResponse, CustomError } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { CampusWallService } from '@/services/common/CampusWall.service.js';
import { ConfigService } from '@/services/v1/users/Config.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';
import { METADATA_KEYS } from '@/utils/constants/db.constant.js';

export class CampusWallController {
  /**
   * Featured thoughts feed for the Campus Wall.
   * Cached short (5 min) — admin feature-toggles bust the key.
   */
  static async getThoughts(req, res, next) {
    try {
      const cacheKey = CACHE_KEYS.CAMPUS_WALL.THOUGHTS;
      const cached = await RedisService.get(cacheKey);
      if (cached) {
        return APIResponse.success(res, cached, 'Campus wall fetched successfully');
      }

      const thoughts = await CampusWallService.getFeaturedThoughts();
      await RedisService.set(cacheKey, thoughts, config.REDIS.TTL.MIN_5);

      return APIResponse.success(res, thoughts, 'Campus wall fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Global growth-rating leaderboard, gated by the THRESHOLD_RATING setting
   * stored in webappmetadata (defaults to 0 if unset so the wall keeps
   * working before admins configure it). Cache busts when any student's
   * student_rating is updated.
   */
  static async getLeaderboard(req, res, next) {
    try {
      const cacheKey = CACHE_KEYS.CAMPUS_WALL.LEADERBOARD;
      const cached = await RedisService.get(cacheKey);
      if (cached) {
        return APIResponse.success(res, cached, 'Leaderboard fetched successfully');
      }

      const thresholdConfig = await ConfigService.getConfig(METADATA_KEYS.THRESHOLD_RATING);
      const threshold = thresholdConfig?.data_value ? parseFloat(thresholdConfig.data_value) : 0;

      const leaderboard = await CampusWallService.getLeaderboard({ threshold });
      await RedisService.set(cacheKey, leaderboard, config.REDIS.TTL.MIN_15);

      return APIResponse.success(res, leaderboard, 'Leaderboard fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Class-scoped leaderboard for the requesting student — every classmate
   * (same course + branch + semester), no threshold gate. Restricted to
   * student users; faculty has no class. Cache is keyed per class so each
   * cohort hits a separate bucket.
   */
  static async getMyClassLeaderboard(req, res, next) {
    try {
      const studentId = req.student?.studentId;
      if (!studentId) {
        throw new CustomError('Only students can view their class leaderboard', 403);
      }

      // JWT only carries studentId; pull the class triple from the row.
      const student = await prisma.studentinfo.findUnique({
        where: { student_id: studentId },
        select: { student_course_id: true, branch_id: true, semester_id: true },
      });
      if (!student) throw new CustomError('Student not found', 404);

      const { student_course_id: courseId, branch_id: branchId, semester_id: semesterId } = student;

      const cacheKey = CACHE_KEYS.CAMPUS_WALL.LEADERBOARD_BY_CLASS(courseId, branchId, semesterId);
      const cached = await RedisService.get(cacheKey);
      if (cached) {
        return APIResponse.success(res, cached, 'Class leaderboard fetched successfully');
      }

      const leaderboard = await CampusWallService.getLeaderboard({
        courseId,
        branchId,
        semesterId,
        includeUnrated: true,
      });
      await RedisService.set(cacheKey, leaderboard, config.REDIS.TTL.MIN_15);

      return APIResponse.success(res, leaderboard, 'Class leaderboard fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Class-scoped leaderboard for an arbitrary class — faculty/admin use.
   * Unlike `getMyClassLeaderboard` which derives the class from the JWT,
   * here the caller picks the class via query params. All three filters are
   * required together (no partial slicing — the cache key and the underlying
   * SQL only make sense at the full triple).
   *
   * Reuses the LEADERBOARD_BY_CLASS cache key so dashboard + student class
   * views of the same class share a Redis hit.
   */
  static async getLeaderboardByClass(req, res, next) {
    try {
      const courseId = parseInt(req.query.courseId, 10);
      const branchId = parseInt(req.query.branchId, 10);
      const semesterId = parseInt(req.query.semesterId, 10);

      if (
        !Number.isInteger(courseId) ||
        !Number.isInteger(branchId) ||
        !Number.isInteger(semesterId)
      ) {
        throw new CustomError(
          'courseId, branchId, and semesterId are all required as integer query params',
          400,
        );
      }

      const cacheKey = CACHE_KEYS.CAMPUS_WALL.LEADERBOARD_BY_CLASS(courseId, branchId, semesterId);
      const cached = await RedisService.get(cacheKey);
      if (cached) {
        return APIResponse.success(res, cached, 'Class leaderboard fetched successfully');
      }

      const leaderboard = await CampusWallService.getLeaderboard({
        courseId,
        branchId,
        semesterId,
        includeUnrated: true,
      });
      await RedisService.set(cacheKey, leaderboard, config.REDIS.TTL.MIN_15);

      return APIResponse.success(res, leaderboard, 'Class leaderboard fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Public student portfolios. Every student who flipped `is_public` on
   * their portfolio settings surfaces here — no admin curation. Cached 15
   * min; the portfolio settings update path busts the key.
   */
  static async getPortfolios(req, res, next) {
    try {
      const cacheKey = CACHE_KEYS.CAMPUS_WALL.PORTFOLIOS;
      const cached = await RedisService.get(cacheKey);
      if (cached) {
        return APIResponse.success(res, cached, 'Public portfolios fetched successfully');
      }

      const portfolios = await CampusWallService.getPublicPortfolios();
      await RedisService.set(cacheKey, portfolios, config.REDIS.TTL.MIN_15);

      return APIResponse.success(res, portfolios, 'Public portfolios fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
