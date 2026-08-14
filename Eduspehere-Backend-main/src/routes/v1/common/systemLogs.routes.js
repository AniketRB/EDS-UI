import { Router } from 'express';
import { checkRole, checkUserType, validateToken } from '@/middlewares/auth.middleware.js';
import { SystemLogController } from '@/controllers/common/SystemLog.controller.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';

const router = Router();

/**
 * Get System Logs
 * Route: /api/v1/common/system-logs
 * Method: GET
 * @description Get system logs
 */
router.get(
  '/',
  validateToken,
  checkUserType([USER_TYPES.SUPER_ADMIN, USER_TYPES.ADMIN]),
  SystemLogController.handleGetSystemLogs,
);

export default router;
