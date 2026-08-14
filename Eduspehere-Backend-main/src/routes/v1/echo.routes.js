import { Router } from 'express';
import { EchoController } from '@/controllers/v1/Echo.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import { requireSchoolFeature } from '@/middlewares/feature.middleware.js';
import {
  createEchoSchema,
  echoParamsSchema,
  listClassEchoFeedQuerySchema,
  listEchoFeedQuerySchema,
  listEchoModerationQuerySchema,
  listOwnEchoQuerySchema,
  listSchoolEchoModerationQuerySchema,
  moderateEchoSchema,
} from '@/schema/edusphere/echo.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  requireSchoolFeature('echo.enabled', 'Echo'),
);

router.get(
  '/feed',
  checkPermissions(['echo:participate', 'echo:moderate']),
  validateSchema({ query: listEchoFeedQuerySchema }),
  EchoController.listFeed,
);
router.get(
  '/class-feed',
  checkPermissions(['echo:participate', 'echo:moderate']),
  validateSchema({ query: listClassEchoFeedQuerySchema }),
  EchoController.listClassFeed,
);
router.get(
  '/school-moderation',
  checkPermissions('echo:moderate'),
  validateSchema({ query: listSchoolEchoModerationQuerySchema }),
  EchoController.listSchoolModeration,
);
router.patch(
  '/:echoId/publish-school',
  checkPermissions('echo:moderate'),
  validateSchema({ params: echoParamsSchema }),
  EchoController.publishSchool,
);
router.get(
  '/mine',
  checkPermissions('echo:participate'),
  validateSchema({ query: listOwnEchoQuerySchema }),
  EchoController.listOwn,
);
router.post(
  '/',
  checkPermissions('echo:participate'),
  validateSchema({ body: createEchoSchema }),
  EchoController.submit,
);
router.get(
  '/moderation',
  checkPermissions('echo:moderate'),
  validateSchema({ query: listEchoModerationQuerySchema }),
  EchoController.listModeration,
);
router.post('/overdue-scan', checkPermissions('echo:moderate'), EchoController.scanOverdue);
router.patch(
  '/:echoId/moderate',
  checkPermissions('echo:moderate'),
  validateSchema({ params: echoParamsSchema, body: moderateEchoSchema }),
  EchoController.moderate,
);

export default router;
