import { Router } from 'express';
import { StudentPastQualificationController } from '@/controllers/students/StudentPastQualification.controller.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { StudentSchema } from '@/schema/student.schema.js';

const router = Router();

/**
 * Get all past qualifications
 * Route: /api/v1/student/profile/past-qualification/get-all-past-qualifications
 */
router.get('/get-all', StudentPastQualificationController.getAllPastQualifications);

/**
 * Add past qualification
 * Route: /api/v1/student/profile/past-qualification/add-past-qualification
 */
router.post(
  '/add',
  higherOrderUserDataValidation(StudentSchema.addPastQualificationSchema),
  StudentPastQualificationController.addPastQualification,
);

/**
 * Update past qualification
 * Route: /api/v1/student/profile/past-qualification/update-past-qualification
 */
router.put(
  '/update',
  higherOrderUserDataValidation(StudentSchema.updatePastQualificationSchema),
  StudentPastQualificationController.updatePastQualification,
);

/**
 * Delete past qualification
 * Route: /api/v1/student/profile/past-qualification/delete-past-qualification
 */
router.delete(
  '/delete',
  higherOrderUserDataValidation(StudentSchema.pastQualificationIdSchema),
  StudentPastQualificationController.deletePastQualification,
);
export default router;
