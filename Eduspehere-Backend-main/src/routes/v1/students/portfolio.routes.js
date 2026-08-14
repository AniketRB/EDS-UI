import { Router } from 'express';
import { StudentPortfolioController } from '@/controllers/v1/students/StudentPortfolio.controller.js';
import { validateToken, checkRole } from '@/middlewares/auth.middleware.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';

const router = Router();

/**
 * GET /api/v1/student/portfolio/settings
 * Fetch portfolio settings (creates default row if first time)
 */
router.get(
  '/settings',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  StudentPortfolioController.getSettings,
);

/**
 * PUT /api/v1/student/portfolio/settings
 * Update portfolio settings
 */
router.put(
  '/settings',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  StudentPortfolioController.updateSettings,
);

export default router;
