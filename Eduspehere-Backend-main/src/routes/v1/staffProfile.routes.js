import { Router } from 'express';
import { StaffProfileController } from '@/controllers/v1/StaffProfile.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  staffUserParamsSchema,
  updateOwnStaffProfileSchema,
} from '@/schema/edusphere/staffProfile.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']),
);

router.get('/me', StaffProfileController.getOwn);
router.get(
  '/teachers/:staffUserId',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('school:users:manage'),
  validateSchema({ params: staffUserParamsSchema }),
  StaffProfileController.getTeacher,
);
router.patch(
  '/me',
  validateSchema({ body: updateOwnStaffProfileSchema }),
  StaffProfileController.updateOwn,
);

export default router;
