import { StudentCommonController } from '@/controllers/students/StudentCommon.controller.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { StudentSchema } from '@/schema/student.schema.js';
import { Router } from 'express';

const router = Router();

/**
 * Update growth meter
 * Route: /api/v1/student/common/update-growth-meter
 * Method: POST
 */
router.post(
  '/update-growth-meter',
  higherOrderUserDataValidation(StudentSchema.updateGrowthMeterSchema),
  StudentCommonController.updateGrowthMeter,
);

export default router;
