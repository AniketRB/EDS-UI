import { Router } from 'express';
import { PlannerController } from '@/controllers/v1/Planner.controller.js';
import { TeacherTimetableController } from '@/controllers/v1/TeacherTimetable.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  createPlannerEventSchema,
  listPlannerEventsQuerySchema,
} from '@/schema/edusphere/planner.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkPermissions('planner:manage'),
);

router.get('/timetable', TeacherTimetableController.listOwn);

router
  .route('/')
  .get(validateSchema({ query: listPlannerEventsQuerySchema }), PlannerController.list)
  .post(validateSchema({ body: createPlannerEventSchema }), PlannerController.create);

export default router;
