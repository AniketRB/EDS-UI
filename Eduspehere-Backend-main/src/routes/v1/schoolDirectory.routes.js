import { Router } from 'express';
import { SchoolDirectoryController } from '@/controllers/v1/SchoolDirectory.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  facultyDirectoryQuerySchema,
  studentDirectoryQuerySchema,
} from '@/schema/edusphere/schoolDirectory.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']),
);

router.get(
  '/students',
  checkPermissions(['academics:read', 'growth:view-assigned']),
  validateSchema({ query: studentDirectoryQuerySchema }),
  SchoolDirectoryController.students,
);

router.get(
  '/faculty',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('school:users:manage'),
  validateSchema({ query: facultyDirectoryQuerySchema }),
  SchoolDirectoryController.faculty,
);

export default router;
