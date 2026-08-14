import { Router } from 'express';
import StudentTutorController from '@/controllers/students/StudentTutor.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { StudentSchema } from '@/schema/student.schema.js';

const router = Router();

/**
 * Get my tutor profile
 * Route: /api/v1/student/tutor/my-profile
 * Method: GET
 * Description: Get my tutor profile
 * Access: Private
 */
router.get('/my-profile', StudentTutorController.getMyTutorProfile);

/**
 * Apply for tutor
 * Route: /api/v1/student/tutor/apply
 * Method: POST
 * Description: Apply for tutor
 * Access: Private
 */
router.post(
  '/apply',
  higherOrderUserDataValidation(StudentSchema.applyForTutorSchema),
  StudentTutorController.applyForTutor,
);

/**
 * Get all verified tutors
 * Route: /api/v1/student/tutor/get-all
 * Method: GET
 * Description: Get all verified tutors
 * Access: Private
 */
router.get('/get-all', StudentTutorController.getAllVerifiedTutors);

/**
 * Get tutor reviews
 * Route: /api/v1/student/tutor/review
 * Method: GET
 * Description: Get tutor reviews
 * Access: Private
 */
router.get(
  '/review/:tutorId',
  validateRequestParams(StudentSchema.tutorIdSchema),
  StudentTutorController.getTutorReviews,
);

/**
 * Add review
 * Route: /api/v1/student/tutor/review
 * Method: POST
 * Description: Add review
 * Access: Private
 */
router.post(
  '/review',
  higherOrderUserDataValidation(StudentSchema.reviewSchema),
  StudentTutorController.addReview,
);

export default router;
