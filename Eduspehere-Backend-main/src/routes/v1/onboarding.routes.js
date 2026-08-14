import { Router } from 'express';
import { OnboardingController } from '@/controllers/v1/Onboarding.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { listAuditQuerySchema } from '@/schema/edusphere/audit.schema.js';
import {
  createSchoolSchema,
  inviteSchoolUserSchema,
  listSchoolUsersQuerySchema,
  listSchoolsQuerySchema,
  schoolIdParamsSchema,
  updateSchoolProfileSchema,
  updateSchoolStatusSchema,
} from '@/schema/edusphere/onboarding.schema.js';

const router = Router();

router.use(
  validateToken,
  requirePasswordChanged,
  checkUserType('SYSTEM_ADMIN'),
  checkPermissions('school:manage'),
);

router
  .route('/schools')
  .get(validateSchema({ query: listSchoolsQuerySchema }), OnboardingController.listSchoolTenants)
  .post(validateSchema({ body: createSchoolSchema }), OnboardingController.createSchoolTenant);

router
  .route('/schools/:schoolId')
  .get(validateSchema({ params: schoolIdParamsSchema }), OnboardingController.getSchoolTenant)
  .patch(
    validateSchema({ params: schoolIdParamsSchema, body: updateSchoolProfileSchema }),
    OnboardingController.updateSchoolProfile,
  );

router.patch(
  '/schools/:schoolId/status',
  validateSchema({ params: schoolIdParamsSchema, body: updateSchoolStatusSchema }),
  OnboardingController.updateSchoolStatus,
);

router
  .route('/schools/:schoolId/users')
  .get(
    validateSchema({ params: schoolIdParamsSchema, query: listSchoolUsersQuerySchema }),
    OnboardingController.listSchoolUsers,
  )
  .post(
    validateSchema({ params: schoolIdParamsSchema, body: inviteSchoolUserSchema }),
    OnboardingController.inviteSchoolUser,
  );

router.get(
  '/schools/:schoolId/audit',
  validateSchema({ params: schoolIdParamsSchema, query: listAuditQuerySchema }),
  OnboardingController.listSchoolAudit,
);

export default router;
