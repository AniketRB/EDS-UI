import { Router } from 'express';
import { ViewingAsController } from '@/controllers/v1/ViewingAs.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  listViewingAsTargetsQuerySchema,
  startViewingAsSessionSchema,
  viewingAsSessionParamsSchema,
} from '@/schema/edusphere/viewingAs.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkPermissions('viewing-as:manage'),
);

router.get(
  '/targets',
  validateSchema({ query: listViewingAsTargetsQuerySchema }),
  ViewingAsController.listTargets,
);
router.post(
  '/sessions',
  validateSchema({ body: startViewingAsSessionSchema }),
  ViewingAsController.start,
);
router.patch(
  '/sessions/:sessionId/end',
  validateSchema({ params: viewingAsSessionParamsSchema }),
  ViewingAsController.end,
);

export default router;
