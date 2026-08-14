import { Router } from 'express';
import { UserSubjectsController } from '@/controllers/users/academics/UserSubject.controller.js';
import {
  validateRequestQuery,
  validateRequestParams,
  higherOrderUserDataValidation,
} from '@/middlewares/validation.middleware.js';
import { CommonSchema } from '@/schema/common.schema.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';
import { PERMISSIONS } from '@/utils/constants/db.constant.js';

const router = Router();

// ── View ─────────────────────────────────────────────────────────────────────

router.get(
  '/get-all',
  checkPermissions(PERMISSIONS.ACADEMICS.VIEW),
  UserSubjectsController.getAllSubjects,
);

router.get(
  '/get-all-mapped',
  checkPermissions(PERMISSIONS.ACADEMICS.VIEW),
  UserSubjectsController.getAllMappedSubjects,
);

router.get(
  '/get-by-filters',
  checkPermissions(PERMISSIONS.ACADEMICS.VIEW),
  validateRequestQuery(CommonSchema.subjectsFetchSchema),
  UserSubjectsController.getAllSubjectsByFilters,
);

router.get(
  '/',
  checkPermissions(PERMISSIONS.ACADEMICS.VIEW),
  UserSubjectsController.getAllSubjectsWithPagination,
);

router.get(
  '/by-course',
  checkPermissions(PERMISSIONS.ACADEMICS.VIEW),
  validateRequestQuery(CommonSchema.subjectsFetchSchema),
  UserSubjectsController.getSubjectsByCourse,
);

router.get(
  '/:subjectId/statistics',
  checkPermissions(PERMISSIONS.ACADEMICS.VIEW),
  validateRequestParams(ValidationSchema.subjectIdSchema),
  UserSubjectsController.getSubjectStatistics,
);

router.get(
  '/:subjectId',
  checkPermissions(PERMISSIONS.ACADEMICS.VIEW),
  validateRequestParams(ValidationSchema.subjectIdSchema),
  UserSubjectsController.getSubjectById,
);

// ── Manage ───────────────────────────────────────────────────────────────────

router.post(
  '/create',
  checkPermissions(PERMISSIONS.ACADEMICS.MANAGE),
  higherOrderUserDataValidation(ValidationSchema.createSubjectSchema),
  UserSubjectsController.createSubject,
);

router.put(
  '/edit/:subjectId',
  checkPermissions(PERMISSIONS.ACADEMICS.MANAGE),
  validateRequestParams(ValidationSchema.subjectIdSchema),
  higherOrderUserDataValidation(ValidationSchema.updateSubjectSchema),
  UserSubjectsController.updateSubject,
);

router.delete(
  '/:subjectId',
  checkPermissions(PERMISSIONS.ACADEMICS.MANAGE),
  validateRequestParams(ValidationSchema.subjectIdSchema),
  UserSubjectsController.deleteSubject,
);

router.post(
  '/association',
  checkPermissions(PERMISSIONS.ACADEMICS.MANAGE),
  higherOrderUserDataValidation(ValidationSchema.assignSubjectToCourseSchema),
  UserSubjectsController.assignSubjectToCourse,
);

router.put(
  '/association',
  checkPermissions(PERMISSIONS.ACADEMICS.MANAGE),
  higherOrderUserDataValidation(ValidationSchema.editSubjectMappingSchema),
  UserSubjectsController.editSubjectMapping,
);

export default router;
