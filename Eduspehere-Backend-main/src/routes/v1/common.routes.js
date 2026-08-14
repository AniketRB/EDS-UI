import { Router } from 'express';
import skillsRoutes from './common/skills.routes.js';
import generalRoutes from './common/general.routes.js';
import geminiAIRoutes from './common/geminiAI.routes.js';
import systemLogsRoutes from './common/systemLogs.routes.js';
import campusWallRoutes from './common/campusWall.routes.js';
import { checkRole, validateToken } from '@/middlewares/auth.middleware.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';
const router = Router();

// ------------------------------------------------------------
// Skills Routes
// ------------------------------------------------------------

/**
 * Skills Routes
 * Route: /api/v1/common/skills
 */
router.use('/skills', skillsRoutes);

// ------------------------------------------------------------
// General Routes
// ------------------------------------------------------------

/**
 * General Routes
 * Route: /api/v1/common/general
 */
router.use('/general', generalRoutes);

// ------------------------------------------------------------
// Gemini AI Routes
// ------------------------------------------------------------

/**
 * Gemini AI Routes
 * Route: /api/v1/common/gemini-ai
 */
router.use('/gemini-ai', validateToken, checkRole([USER_TYPES.USER]), geminiAIRoutes);

// ------------------------------------------------------------
// System Logs Routes
// ------------------------------------------------------------

/**
 * System Logs Routes
 * Route: /api/v1/common/system-logs
 */
router.use('/system-logs', systemLogsRoutes);

// ------------------------------------------------------------
// Campus Wall Routes
// ------------------------------------------------------------

/**
 * Campus Wall Routes
 * Route: /api/v1/common/campus-wall
 */
router.use('/campus-wall', campusWallRoutes);

export default router;
