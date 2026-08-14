import { Router } from 'express';
import { StudentProfileController } from '@/controllers/v1/StudentProfile.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  ownStudentProfileQuerySchema,
  updateOwnStudentProfileSchema,
} from '@/schema/edusphere/studentProfile.schema.js';

const router = Router();

router.get(
  '/me/resume',
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkPermissions('school:profile:read'),
  StudentProfileController.exportOwnResume,
);

router.patch(
  '/me',
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkPermissions('school:profile:read'),
  validateSchema({ body: updateOwnStudentProfileSchema }),
  StudentProfileController.updateOwn,
);

router.get(
  '/me',
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkPermissions('school:profile:read'),
  validateSchema({ query: ownStudentProfileQuerySchema }),
  StudentProfileController.getOwn,
);

export default router;
