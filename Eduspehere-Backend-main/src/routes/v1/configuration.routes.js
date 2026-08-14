import { Router } from 'express';
import { ConfigurationController } from '@/controllers/v1/Configuration.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import {
  schoolAchievementCategoryParamsSchema,
  schoolConfigurationParamsSchema,
  updateSchoolConfigurationSchema,
} from '@/schema/edusphere/configuration.schema.js';
import {
  createAchievementCategorySchema,
  updateAchievementCategorySchema,
} from '@/schema/edusphere/achievement.schema.js';

const router = Router({ mergeParams: true });

router.use(
  validateToken,
  requirePasswordChanged,
  checkUserType('SYSTEM_ADMIN'),
  checkPermissions('school:manage'),
  validateSchema({ params: schoolConfigurationParamsSchema }),
);

router
  .route('/')
  .get(ConfigurationController.getSchoolConfiguration)
  .patch(
    validateSchema({ body: updateSchoolConfigurationSchema }),
    ConfigurationController.updateSchoolConfiguration,
  );

router
  .route('/achievement-categories')
  .get(ConfigurationController.listAchievementCategories)
  .post(
    validateSchema({ body: createAchievementCategorySchema }),
    ConfigurationController.createAchievementCategory,
  );

router.patch(
  '/achievement-categories/:categoryId',
  validateSchema({
    params: schoolAchievementCategoryParamsSchema,
    body: updateAchievementCategorySchema,
  }),
  ConfigurationController.updateAchievementCategory,
);

export default router;
