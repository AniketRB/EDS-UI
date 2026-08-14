import { Router } from 'express';
import { GrowthController } from '@/controllers/v1/Growth.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  createGrowthCycleSchema,
  createGrowthIncidentSchema,
  createObservationSchema,
  growthCycleParamsSchema,
  growthEscalationParamsSchema,
  growthLifecycleReasonSchema,
  listGrowthCyclesQuerySchema,
  ownGrowthQuerySchema,
  ownObservationsQuerySchema,
  ownPointHistoryQuerySchema,
} from '@/schema/edusphere/growth.schema.js';
import { requireSchoolFeature } from '@/middlewares/feature.middleware.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  requireSchoolFeature('growth.enabled', 'Growth'),
);

router.get(
  '/cycles',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('growth:manage'),
  validateSchema({ query: listGrowthCyclesQuerySchema }),
  GrowthController.listCycles,
);
router.post(
  '/cycles',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('growth:manage'),
  validateSchema({ body: createGrowthCycleSchema }),
  GrowthController.createCycle,
);
router.patch(
  '/cycles/:cycleId/open',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('growth:manage'),
  validateSchema({ params: growthCycleParamsSchema, body: growthLifecycleReasonSchema }),
  GrowthController.openCycle,
);
router.patch(
  '/cycles/:cycleId/freeze',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('growth:manage'),
  validateSchema({ params: growthCycleParamsSchema, body: growthLifecycleReasonSchema }),
  GrowthController.freezeCycle,
);
router.post(
  '/cycles/:cycleId/recalculate',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('growth:manage'),
  validateSchema({ params: growthCycleParamsSchema, body: growthLifecycleReasonSchema }),
  GrowthController.recalculate,
);
router.patch(
  '/cycles/:cycleId/lock',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('growth:manage'),
  validateSchema({ params: growthCycleParamsSchema, body: growthLifecycleReasonSchema }),
  GrowthController.lockCycle,
);

router.get(
  '/observation-tags',
  checkUserType('TEACHER'),
  checkPermissions('observation:create'),
  GrowthController.listObservationTags,
);
router.post(
  '/observations',
  checkUserType('TEACHER'),
  checkPermissions('observation:create'),
  validateSchema({ body: createObservationSchema }),
  GrowthController.createObservation,
);

router.patch(
  '/escalations/:escalationId/acknowledge',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('incident:create'),
  validateSchema({ params: growthEscalationParamsSchema, body: growthLifecycleReasonSchema }),
  GrowthController.acknowledgeEscalation,
);
router.post(
  '/incidents',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('incident:create'),
  validateSchema({ body: createGrowthIncidentSchema }),
  GrowthController.createIncident,
);

router.get(
  '/me/observations',
  checkUserType('STUDENT'),
  checkPermissions('growth:view-own'),
  validateSchema({ query: ownObservationsQuerySchema }),
  GrowthController.ownObservations,
);

router.get(
  '/me/points',
  checkUserType('STUDENT'),
  checkPermissions('growth:view-own'),
  validateSchema({ query: ownPointHistoryQuerySchema }),
  GrowthController.ownPointHistory,
);

router.get(
  '/me',
  checkUserType('STUDENT'),
  checkPermissions('growth:view-own'),
  validateSchema({ query: ownGrowthQuerySchema }),
  GrowthController.ownGrowth,
);

export default router;
