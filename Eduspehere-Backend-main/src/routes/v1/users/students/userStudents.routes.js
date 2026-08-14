import { Router } from 'express';
import { UserStudentController } from '@/controllers/users/students/UserStudent.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import userGrowthMeterRoutes from './growthMeter.routes.js';
import { validateMetadata } from '@/middlewares/data.middleware.js';
import { METADATA_KEYS, PERMISSIONS, SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';
import studentThoughtsRoutes from './features/thoughts.routes.js';
import studentTutorRoutes from './features/tutors.routes.js';

const router = Router();

router.use('/thoughts', studentThoughtsRoutes);
router.use('/tutor', studentTutorRoutes);
router.use('/growth-meter', userGrowthMeterRoutes);

// ── Read ─────────────────────────────────────────────────────────────────────

router.get(
  '/get-all',
  checkPermissions(PERMISSIONS.STUDENTS.VIEW),
  UserStudentController.getAllStudents,
);

router.get(
  '/list',
  checkPermissions(PERMISSIONS.STUDENTS.VIEW),
  UserStudentController.getStudentsList,
);

router.get(
  '/get-profile/:studentId',
  checkPermissions(PERMISSIONS.STUDENTS.VIEW),
  validateRequestParams(ValidationSchema.studentIdSchema),
  UserStudentController.getStudentProfile,
);

router.get(
  '/get-duplicate-students',
  checkPermissions(PERMISSIONS.STUDENTS.VIEW),
  UserStudentController.getDuplicateStudents,
);

// ── Verify ───────────────────────────────────────────────────────────────────

router.get(
  '/unverified',
  checkPermissions(PERMISSIONS.STUDENTS.VERIFY),
  UserStudentController.getUnverifiedStudents,
);

router.post(
  '/unverified',
  checkPermissions(PERMISSIONS.STUDENTS.VERIFY),
  higherOrderUserDataValidation(ValidationSchema.studentIdArraySchema),
  actionLogger(SYSTEM_LOG_ACTIONS.VERIFY_STUDENT),
  UserStudentController.verifyStudent,
);

// ── Alumni ───────────────────────────────────────────────────────────────────

router.put(
  '/mark-alumni',
  checkPermissions(PERMISSIONS.STUDENTS.MANAGE_ALUMNI),
  higherOrderUserDataValidation(ValidationSchema.studentIdArraySchema),
  actionLogger(SYSTEM_LOG_ACTIONS.MARK_ALUMNI),
  UserStudentController.markAlumni,
);

// ── Manage ───────────────────────────────────────────────────────────────────

router.patch(
  '/profile/:studentId',
  checkPermissions(PERMISSIONS.STUDENTS.MANAGE),
  validateRequestParams(ValidationSchema.studentIdSchema),
  higherOrderUserDataValidation(ValidationSchema.studentContactSchema),
  UserStudentController.updateStudentContactInfo,
);

router.put(
  '/update-profile',
  checkPermissions(PERMISSIONS.STUDENTS.MANAGE),
  higherOrderUserDataValidation([
    ...ValidationSchema.studentIdArraySchema,
    ...ValidationSchema.academicDetailsSchema,
  ]),
  actionLogger(SYSTEM_LOG_ACTIONS.UPDATE_STUDENT),
  UserStudentController.updateProfile,
);

router.patch(
  '/update-admission-year',
  checkPermissions(PERMISSIONS.STUDENTS.MANAGE),
  higherOrderUserDataValidation([
    ...ValidationSchema.studentIdArraySchema,
    ...ValidationSchema.admissionYearSchema,
  ]),
  actionLogger(SYSTEM_LOG_ACTIONS.UPDATE_STUDENT),
  UserStudentController.updateAdmissionYear,
);

router.delete(
  '/delete',
  checkPermissions(PERMISSIONS.STUDENTS.MANAGE),
  validateMetadata(
    METADATA_KEYS.IS_DELETING_STUDENT_ALLOWED,
    'true',
    'Deleting students is not allowed',
  ),
  higherOrderUserDataValidation(ValidationSchema.studentIdArraySchema),
  actionLogger(SYSTEM_LOG_ACTIONS.DELETE_STUDENT),
  UserStudentController.deleteStudents,
);

export default router;
