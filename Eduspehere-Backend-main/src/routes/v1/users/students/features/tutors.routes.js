import { Router } from 'express';
import StudentTutorController from '@/controllers/students/StudentTutor.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { UserSchema } from '@/schema/user.schema.js';

const router = Router();

/**
 * Get tutor stats
 * Route: GET /api/v1/users/students/tutor/stats
 * Access: Private
 */
router.get('/stats', StudentTutorController.getStats);

/**
 * Get pending tutors
 * Route: GET /api/v1/users/students/tutor/get-pending
 * Access: Private
 */
router.get('/get-pending', StudentTutorController.getPendingTutors);

/**
 * Get all tutors
 * Route: GET /api/v1/users/students/tutor/get-all
 * Access: Private
 */
router.get('/get-all', StudentTutorController.getAllTutors);

/**
 * Get tutor profile
 * Route: GET /api/v1/users/students/tutor/profile/:tutorId
 * Access: Private
 */
router.get(
  '/profile/:tutorId',
  validateRequestParams(UserSchema.tutorIdSchema),
  StudentTutorController.getTutorProfile,
);

/**
 * Take tutor profile action
 * Route: POST /api/v1/users/students/tutor/action/:tutorId
 * Access: Private
 */
router.put(
  '/action/:tutorId',
  validateRequestParams(UserSchema.tutorIdSchema),
  higherOrderUserDataValidation(UserSchema.tutorProfileActionSchema),
  StudentTutorController.takeProfileAction,
);

/**
 * Get tutor reviews
 * Route: GET /api/v1/users/students/tutor/reviews/:tutorId
 * Access: Private
 */
router.get(
  '/reviews/:tutorId',
  validateRequestParams(UserSchema.tutorIdSchema),
  StudentTutorController.getTutorReviews,
);

/**
 * Get tutor worksheet
 * Route: GET /api/v1/users/students/tutor/worksheet/:tutorId
 * Access: Private
 */
router.get(
  '/worksheet/:tutorId',
  validateRequestParams(UserSchema.tutorIdSchema),
  StudentTutorController.getTutorWorksheet,
);

export default router;
