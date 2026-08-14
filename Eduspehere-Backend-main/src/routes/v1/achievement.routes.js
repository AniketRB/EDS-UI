import { Router } from 'express';
import { AchievementController } from '@/controllers/v1/Achievement.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  achievementParamsSchema,
  createAchievementSchema,
  listAchievementCategoriesQuerySchema,
  listAchievementVerificationQuerySchema,
  listOwnAchievementsQuerySchema,
  reviewAchievementSchema,
} from '@/schema/edusphere/achievement.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkPermissions(['achievement:submit', 'achievement:verify']),
);

router.post(
  '/',
  checkPermissions('achievement:submit'),
  validateSchema({ body: createAchievementSchema }),
  AchievementController.submit,
);
router.get(
  '/categories',
  validateSchema({ query: listAchievementCategoriesQuerySchema }),
  AchievementController.listCategories,
);
router.get(
  '/mine',
  checkPermissions('achievement:submit'),
  validateSchema({ query: listOwnAchievementsQuerySchema }),
  AchievementController.listOwn,
);
router.get(
  '/verification',
  checkPermissions('achievement:verify'),
  validateSchema({ query: listAchievementVerificationQuerySchema }),
  AchievementController.listVerification,
);
router.patch(
  '/:achievementId/review',
  checkPermissions('achievement:verify'),
  validateSchema({ params: achievementParamsSchema, body: reviewAchievementSchema }),
  AchievementController.review,
);

export default router;
