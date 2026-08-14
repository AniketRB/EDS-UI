import { Router } from 'express';
import { TeachingContextController } from '@/controllers/v1/TeachingContext.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  listTeachingClassStudentsQuerySchema,
  teachingClassParamsSchema,
} from '@/schema/edusphere/teachingContext.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkPermissions('academics:read'),
);

router.get('/', TeachingContextController.get);
router.get(
  '/classes/:classSectionId/students',
  validateSchema({
    params: teachingClassParamsSchema,
    query: listTeachingClassStudentsQuerySchema,
  }),
  TeachingContextController.listStudents,
);

export default router;
