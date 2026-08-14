import { Router } from 'express';
import { GrowthMeterController } from '@/controllers/users/students/GrowthMeter.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import { StudentSchema } from '@/schema/student.schema.js';
import { checkRole } from '@/middlewares/auth.middleware.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';
import { SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';

const router = Router();

/**
 * Get Student Timeline
 * Route: /api/v1/users/students/growth-meter/:studentId
 * Method: GET
 * Description: Get student timeline
 * Access: Private
 * Parameters:
 * - studentId: number
 */
router
  .route('/:studentId')
  .get(
    validateRequestParams(ValidationSchema.studentIdSchema),
    GrowthMeterController.getStudentTimeline,
  )
  /**
   * Post Student Growth Meter
   * Route: /api/v1/users/students/growth-meter/:studentId
   * Method: POST
   * Description: Post student growth meter
   * Access: Private
   * Parameters:
   * - studentId: number
   * Body:
   * - value: number
   * - remarks: string
   */
  .post(
    checkRole([USER_TYPES.USER]),
    validateRequestParams(ValidationSchema.studentIdSchema),
    higherOrderUserDataValidation(StudentSchema.studentGrowthMeterSchema),
    actionLogger(SYSTEM_LOG_ACTIONS.GROWTH_METER_UPDATE),
    GrowthMeterController.postStudentGrowthMeter,
  )
  /**
   * Put Student Growth Meter
   * Route: /api/v1/users/students/growth-meter/:studentId
   * Method: PUT
   * Description: Put student growth meter
   * Access: Private
   * Parameters:
   * - studentId: number
   * Body:
   * - value: number
   * - remarks: string
   */
  .put(
    checkRole([USER_TYPES.USER]),
    validateRequestParams(ValidationSchema.studentIdSchema),
    higherOrderUserDataValidation(StudentSchema.updateStudentGrowthMeterSchema),
    actionLogger(SYSTEM_LOG_ACTIONS.GROWTH_METER_UPDATE),
    GrowthMeterController.putStudentGrowthMeter,
  )
  /**
   * Delete Student Growth Meter
   * Route: /api/v1/users/students/growth-meter/:studentId
   * Method: DELETE
   * Description: Delete student growth meter
   * Access: Private
   * Parameters:
   * - studentId: number
   */
  .delete(
    checkRole([USER_TYPES.USER]),
    validateRequestParams(ValidationSchema.studentIdSchema),
    higherOrderUserDataValidation(StudentSchema.deleteStudentGrowthMeterSchema),
    GrowthMeterController.deleteStudentGrowthMeter,
  );

export default router;
