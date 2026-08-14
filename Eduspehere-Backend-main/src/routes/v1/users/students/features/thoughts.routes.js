import { Router } from 'express';
import StudentThoughtsController from '@/controllers/students/StudentThoughts.controller.js';
import { UserSchema } from '@/schema/user.schema.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import { checkPermissions } from '@/middlewares/auth.middleware.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';
import { PERMISSIONS, SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';

const router = Router();

/**
 * Get recent thoughts
 * Route: /api/v1/user/students/thoughts/recent
 * Method: GET
 * Description: Get recent thoughts
 * Access: Private
 */
router.get('/recent', StudentThoughtsController.getRecentThoughts);

/**
 * Get all student thoughts
 * Route: /api/v1/user/students/thoughts/get-all/:studentId
 * Method: GET
 * Description: Get all student thoughts
 * Access: Private
 * Parameters:
 * - studentId: number
 */
router.get(
  '/get-all/:studentId',
  validateRequestParams(ValidationSchema.studentIdSchema),
  StudentThoughtsController.getStudentSpecificThoughts,
);

/**
 * Create remark
 * Route: /api/v1/user/students/thoughts/create-remark
 * Method: POST
 * Description: Create remark
 * Access: Private
 * Body: {
 *   remark: string (required)
 * }
 */
router.post(
  '/create-remark',
  higherOrderUserDataValidation(UserSchema.remarkSchema),
  StudentThoughtsController.createRemark,
);

/**
 * Toggle Campus Wall featured status on a thought
 * Route: /api/v1/user/students/thoughts/:thoughtId/feature
 * Method: PATCH
 * Access: Permission `feature_thoughts` (SuperAdmin auto-bypass)
 * Body: { isFeatured: boolean }
 */
router.patch(
  '/:thoughtId/feature',
  checkPermissions(PERMISSIONS.THOUGHTS.FEATURE),
  validateRequestParams(ValidationSchema.thoughtIdParamSchema),
  higherOrderUserDataValidation(ValidationSchema.toggleFeaturedSchema),
  actionLogger(SYSTEM_LOG_ACTIONS.FEATURE_THOUGHT),
  StudentThoughtsController.toggleFeatured,
);

export default router;
