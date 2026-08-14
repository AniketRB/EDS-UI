import { Router } from 'express';
import { SkillsMatrixController } from '@/controllers/v1/SkillsMatrix.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { requireSchoolFeature } from '@/middlewares/feature.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  skillDefinitionSchema,
  studentSkillParamsSchema,
  studentSkillsParamsSchema,
  verifyStudentSkillSchema,
} from '@/schema/edusphere/skillsMatrix.schema.js';

const router = Router();
router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  requireSchoolFeature('skillsMatrix.enabled', 'Skills Matrix'),
);

router.get(
  '/me',
  checkUserType('STUDENT'),
  checkPermissions('school:profile:read'),
  SkillsMatrixController.own,
);
router.post(
  '/definitions',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('academics:manage'),
  validateSchema({ body: skillDefinitionSchema }),
  SkillsMatrixController.createDefinition,
);
router.get(
  '/students/:studentUserId',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']),
  checkPermissions(['academics:read', 'growth:view-assigned']),
  validateSchema({ params: studentSkillsParamsSchema }),
  SkillsMatrixController.forStudent,
);
router.put(
  '/students/:studentUserId/:skillId',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']),
  checkPermissions(['academics:manage', 'growth:view-assigned']),
  validateSchema({ params: studentSkillParamsSchema, body: verifyStudentSkillSchema }),
  SkillsMatrixController.verify,
);
router.delete(
  '/students/:studentUserId/:skillId',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']),
  checkPermissions(['academics:manage', 'growth:view-assigned']),
  validateSchema({ params: studentSkillParamsSchema }),
  SkillsMatrixController.remove,
);

export default router;
