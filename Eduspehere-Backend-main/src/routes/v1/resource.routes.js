import { Router } from 'express';
import { ResourceController } from '@/controllers/v1/Resource.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  createResourceSchema,
  homeworkSubmissionParamsSchema,
  listHomeworkSubmissionsQuerySchema,
  listResourcesQuerySchema,
  resourceParamsSchema,
  reviewHomeworkSchema,
  submitHomeworkSchema,
} from '@/schema/edusphere/resource.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkPermissions(['resources:manage', 'resources:participate']),
);

router
  .route('/')
  .get(validateSchema({ query: listResourcesQuerySchema }), ResourceController.list)
  .post(
    checkPermissions('resources:manage'),
    validateSchema({ body: createResourceSchema }),
    ResourceController.create,
  );
router.patch(
  '/:resourceId/archive',
  checkPermissions('resources:manage'),
  validateSchema({ params: resourceParamsSchema }),
  ResourceController.archive,
);
router.post(
  '/:resourceId/acknowledge',
  checkPermissions('resources:participate'),
  validateSchema({ params: resourceParamsSchema }),
  ResourceController.acknowledge,
);
router.post(
  '/:resourceId/homework-submission',
  checkPermissions('resources:participate'),
  validateSchema({ params: resourceParamsSchema, body: submitHomeworkSchema }),
  ResourceController.submitHomework,
);
router.get(
  '/:resourceId/homework-submissions',
  checkPermissions('resources:manage'),
  validateSchema({ params: resourceParamsSchema, query: listHomeworkSubmissionsQuerySchema }),
  ResourceController.listHomeworkSubmissions,
);
router.patch(
  '/:resourceId/homework-submissions/:submissionId/review',
  checkPermissions('resources:manage'),
  validateSchema({ params: homeworkSubmissionParamsSchema, body: reviewHomeworkSchema }),
  ResourceController.reviewHomework,
);
router.post(
  '/:resourceId/reminder',
  checkPermissions('resources:manage'),
  validateSchema({ params: resourceParamsSchema }),
  ResourceController.sendReminder,
);

export default router;
