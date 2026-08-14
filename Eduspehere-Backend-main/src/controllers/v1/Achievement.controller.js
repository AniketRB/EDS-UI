import { APIResponse } from '@/services/core/CustomResponse.js';
import { AchievementService } from '@/services/v1/achievement.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class AchievementController {
  static listCategories(req, res) {
    return respond(
      res,
      () => AchievementService.listCategories(req.query, req.user),
      'Achievement categories fetched successfully',
    );
  }

  static submit(req, res) {
    return respond(
      res,
      () => AchievementService.submit(req.body.achievement, req.user, req.get('Idempotency-Key')),
      'Achievement submitted successfully',
      201,
    );
  }

  static listOwn(req, res) {
    return respond(
      res,
      () => AchievementService.listOwn(req.query, req.user),
      'Own achievements fetched successfully',
    );
  }

  static listVerification(req, res) {
    return respond(
      res,
      () => AchievementService.listVerification(req.query, req.user),
      'Achievement verification queue fetched successfully',
    );
  }

  static review(req, res) {
    return respond(
      res,
      () => AchievementService.review(req.params.achievementId, req.body.review, req.user),
      'Achievement review saved successfully',
    );
  }
}
