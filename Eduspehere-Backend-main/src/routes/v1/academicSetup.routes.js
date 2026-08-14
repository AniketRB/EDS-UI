import { Router } from 'express';
import { AcademicSetupController } from '@/controllers/v1/AcademicSetup.controller.js';
import { systemAdminAcademicRelationshipsHandlers } from '@/controllers/v1/AcademicRelationships.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import {
  createAcademicYearSchema,
  createClassSectionSchema,
  createClassSubjectSchema,
  createGradeLevelSchema,
  createSectionSchema,
  createSubjectSchema,
  schoolAcademicParamsSchema,
  systemAdminAcademicYearParamsSchema,
  updateAcademicYearSchema,
} from '@/schema/edusphere/academicSetup.schema.js';
import {
  createStudentEnrollmentSchema,
  createSubjectTeacherMappingSchema,
  createTeacherAssignmentSchema,
  moveStudentEnrollmentSchema,
  systemAdminClassRelationshipParamsSchema,
} from '@/schema/edusphere/academicRelationships.schema.js';

const router = Router({ mergeParams: true });

router.use(
  validateToken,
  requirePasswordChanged,
  checkUserType('SYSTEM_ADMIN'),
  checkPermissions('school:manage'),
  validateSchema({ params: schoolAcademicParamsSchema }),
);

router.get('/', AcademicSetupController.getSetup);
router.post(
  '/academic-years',
  validateSchema({ body: createAcademicYearSchema }),
  AcademicSetupController.createAcademicYear,
);
router.patch(
  '/academic-years/:academicYearId',
  validateSchema({ params: systemAdminAcademicYearParamsSchema, body: updateAcademicYearSchema }),
  AcademicSetupController.updateAcademicYear,
);
router.post(
  '/grade-levels',
  validateSchema({ body: createGradeLevelSchema }),
  AcademicSetupController.createGradeLevel,
);
router.post(
  '/sections',
  validateSchema({ body: createSectionSchema }),
  AcademicSetupController.createSection,
);
router.post(
  '/class-sections',
  validateSchema({ body: createClassSectionSchema }),
  AcademicSetupController.createClassSection,
);
router.post(
  '/subjects',
  validateSchema({ body: createSubjectSchema }),
  AcademicSetupController.createSubject,
);
router.post(
  '/class-subjects',
  validateSchema({ body: createClassSubjectSchema }),
  AcademicSetupController.createClassSubject,
);
router.get(
  '/class-sections/:classSectionId/relationships',
  validateSchema({ params: systemAdminClassRelationshipParamsSchema }),
  systemAdminAcademicRelationshipsHandlers.getClassRelationships,
);
router.post(
  '/teacher-assignments',
  validateSchema({ body: createTeacherAssignmentSchema }),
  systemAdminAcademicRelationshipsHandlers.createTeacherAssignment,
);
router.post(
  '/subject-teacher-mappings',
  validateSchema({ body: createSubjectTeacherMappingSchema }),
  systemAdminAcademicRelationshipsHandlers.createSubjectTeacherMapping,
);
router.post(
  '/enrollments',
  validateSchema({ body: createStudentEnrollmentSchema }),
  systemAdminAcademicRelationshipsHandlers.enrollStudent,
);
router.post(
  '/enrollment-movements',
  validateSchema({ body: moveStudentEnrollmentSchema }),
  systemAdminAcademicRelationshipsHandlers.moveStudent,
);

export default router;
