import { Router } from 'express';
import { DomainEventStreamController } from '@/controllers/v1/DomainEventStream.controller.js';
import { requirePasswordChanged, validateToken } from '@/middlewares/auth.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';

const router = Router();

router.get(
  '/stream',
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  DomainEventStreamController.stream,
);

export default router;
