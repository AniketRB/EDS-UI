import { Router } from 'express';
import { DemoSchoolController } from '@/controllers/v1/DemoSchool.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import {
  createDemoSchoolSchema,
  demoSchoolParamsSchema,
  resetDemoSchoolSchema,
} from '@/schema/edusphere/demoSchool.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  checkUserType('SYSTEM_ADMIN'),
  checkPermissions('school:manage'),
);

router.post('/', validateSchema({ body: createDemoSchoolSchema }), DemoSchoolController.create);

router.post(
  '/:schoolId/reset',
  validateSchema({ params: demoSchoolParamsSchema, body: resetDemoSchoolSchema }),
  DemoSchoolController.reset,
);

export default router;
