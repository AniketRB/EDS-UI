import StudentThoughtsController from '@/controllers/students/StudentThoughts.controller.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { StudentSchema } from '@/schema/student.schema.js';
import express from 'express';

const router = express.Router();

/**
 * Get all student thoughts
 * Route: /api/v1/student/thoughts/get-all
 * Method: GET
 */
router.get('/get-all', StudentThoughtsController.getAllMyThoughts);

/**
 * Create student thought
 * Route: /api/v1/student/thoughts/create
 * Method: POST
 */
router.post(
  '/create',
  higherOrderUserDataValidation(StudentSchema.studentThoughtSchema),
  StudentThoughtsController.createThought,
);

/**
 * Delete student thought
 * Route: /api/v1/student/thoughts/delete
 * Method: DELETE
 */
router.delete(
  '/delete',
  higherOrderUserDataValidation(StudentSchema.thoughtIdSchema),
  StudentThoughtsController.deleteThought,
);

export default router;
