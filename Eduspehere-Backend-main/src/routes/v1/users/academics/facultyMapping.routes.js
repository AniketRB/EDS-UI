import { FacultyMappingController } from '@/controllers/users/academics/facultyMapping.controller.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import { PERMISSIONS, SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';
import { Router } from 'express';

const router = Router();

router.get(
  '/',
  checkPermissions(PERMISSIONS.ACADEMICS.VIEW),
  FacultyMappingController.getFacultyMapping,
);

router.post(
  '/assign',
  checkPermissions(PERMISSIONS.ACADEMICS.MANAGE),
  higherOrderUserDataValidation(ValidationSchema.assignFacultyToSubjectSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.ASSIGN_FACULTY_TO_SUBJECT),
  FacultyMappingController.assignFacultyToSubject,
);

router.post(
  '/remove',
  checkPermissions(PERMISSIONS.ACADEMICS.MANAGE),
  higherOrderUserDataValidation(ValidationSchema.removeFacultyFromSubjectSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.REMOVE_FACULTY_FROM_SUBJECT),
  FacultyMappingController.removeFacultyFromSubject,
);

export default router;
