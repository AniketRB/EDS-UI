import { Router } from 'express';
import { SparkController } from '@/controllers/v1/Spark.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import { requireSchoolFeature } from '@/middlewares/feature.middleware.js';
import {
  createSparkPromptSchema,
  generateSparkLibrarySchema,
  importSparkLibrarySchema,
  listSparkLibraryQuerySchema,
  listSparkModerationQuerySchema,
  listSparkPromptsQuerySchema,
  moderateSparkResponseSchema,
  scheduleSparkLibrarySchema,
  sparkLibraryItemParamsSchema,
  sparkPromptParamsSchema,
  sparkPromptActivityQuerySchema,
  sparkResponseParamsSchema,
  sparkSelectionParamsSchema,
  sparkWallSelectionQuerySchema,
  submitSparkResponseSchema,
  updateSparkLibraryItemSchema,
  updateSparkLibraryStatusSchema,
  upsertSparkWallSelectionSchema,
} from '@/schema/edusphere/spark.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  requireSchoolFeature('spark.enabled', 'Spark'),
  checkPermissions(['spark:participate', 'spark:moderate']),
);

router.get('/today', checkPermissions('spark:participate'), SparkController.today);
router.post(
  '/prompts/:promptId/responses',
  checkPermissions('spark:participate'),
  validateSchema({ params: sparkPromptParamsSchema, body: submitSparkResponseSchema }),
  SparkController.submitResponse,
);
router
  .route('/library')
  .get(
    checkPermissions('spark:moderate'),
    validateSchema({ query: listSparkLibraryQuerySchema }),
    SparkController.listLibrary,
  );
router.post(
  '/library/import',
  checkPermissions('spark:moderate'),
  validateSchema({ body: importSparkLibrarySchema }),
  SparkController.importLibrary,
);
router.post(
  '/library/generate',
  checkPermissions('spark:moderate'),
  validateSchema({ body: generateSparkLibrarySchema }),
  SparkController.generateLibrary,
);
router.patch(
  '/library/status',
  checkPermissions('spark:moderate'),
  validateSchema({ body: updateSparkLibraryStatusSchema }),
  SparkController.updateLibraryStatus,
);
router.post(
  '/library/schedule',
  checkPermissions('spark:moderate'),
  validateSchema({ body: scheduleSparkLibrarySchema }),
  SparkController.scheduleLibrary,
);
router.patch(
  '/library/:libraryItemId',
  checkPermissions('spark:moderate'),
  validateSchema({
    params: sparkLibraryItemParamsSchema,
    body: updateSparkLibraryItemSchema,
  }),
  SparkController.updateLibraryItem,
);
router
  .route('/prompts')
  .get(
    checkPermissions('spark:moderate'),
    validateSchema({ query: listSparkPromptsQuerySchema }),
    SparkController.listPrompts,
  )
  .post(
    checkPermissions('spark:moderate'),
    validateSchema({ body: createSparkPromptSchema }),
    SparkController.createPrompt,
  );
router.get(
  '/prompts/:promptId/activity',
  checkPermissions('spark:moderate'),
  validateSchema({
    params: sparkPromptParamsSchema,
    query: sparkPromptActivityQuerySchema,
  }),
  SparkController.promptActivity,
);
router.get(
  '/moderation',
  checkPermissions('spark:moderate'),
  validateSchema({ query: listSparkModerationQuerySchema }),
  SparkController.listModeration,
);
router.patch(
  '/responses/:responseId/moderate',
  checkPermissions('spark:moderate'),
  validateSchema({ params: sparkResponseParamsSchema, body: moderateSparkResponseSchema }),
  SparkController.moderateResponse,
);
router
  .route('/wall-selection')
  .get(
    requireSchoolFeature('classWall.enabled', 'Class Wall'),
    checkPermissions('spark:moderate'),
    validateSchema({ query: sparkWallSelectionQuerySchema }),
    SparkController.getWallSelection,
  )
  .put(
    requireSchoolFeature('classWall.enabled', 'Class Wall'),
    checkPermissions('spark:moderate'),
    validateSchema({ body: upsertSparkWallSelectionSchema }),
    SparkController.saveWallSelection,
  );
router.post(
  '/wall-selection/:selectionId/lock',
  requireSchoolFeature('classWall.enabled', 'Class Wall'),
  checkPermissions('spark:moderate'),
  validateSchema({ params: sparkSelectionParamsSchema }),
  SparkController.lockWallSelection,
);
router.post('/fallback-scan', checkPermissions('spark:moderate'), SparkController.scanFallbacks);

export default router;
