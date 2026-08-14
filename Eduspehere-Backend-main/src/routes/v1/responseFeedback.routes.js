import { Router } from 'express';
import { ResponseFeedbackController } from '@/controllers/v1/ResponseFeedback.controller.js';
import {
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  responseFeedbackAnalyticsQuerySchema,
  ownResponseFeedbackQuerySchema,
  saveResponseFeedbackSchema,
} from '@/schema/edusphere/responseFeedback.schema.js';

const router = Router();

router.use(validateToken, requirePasswordChanged, requireTenantContext);
router.get(
  '/mine',
  validateSchema({ query: ownResponseFeedbackQuerySchema }),
  ResponseFeedbackController.getOwn,
);
router.post(
  '/',
  validateSchema({ body: saveResponseFeedbackSchema }),
  ResponseFeedbackController.save,
);
router.get(
  '/analytics',
  validateSchema({ query: responseFeedbackAnalyticsQuerySchema }),
  ResponseFeedbackController.analytics,
);

export default router;
