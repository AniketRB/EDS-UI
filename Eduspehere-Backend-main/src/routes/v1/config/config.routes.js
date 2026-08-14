import { ConfigController } from '@/controllers/users/config/Config.controller.js';
import { actionLogger } from '@/middlewares/logging.middleware.js';
import { SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';
import { Router } from 'express';

const router = Router();

/**
 * Config Routes
 * Route: /api/v1/user/config/get-all
 */
router.route('/get-all').get(ConfigController.getAllConfig);

/**
 * Config Routes
 * Route: /api/v1/user/config/update
 */
router
  .route('/update')
  .put(actionLogger(SYSTEM_LOG_ACTIONS.UPDATE_CONFIG), ConfigController.updateConfig);

export default router;
