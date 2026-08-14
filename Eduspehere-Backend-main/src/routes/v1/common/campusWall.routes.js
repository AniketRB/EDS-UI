import { Router } from 'express';
import { validateToken, checkPermissions } from '@/middlewares/auth.middleware.js';
import { CampusWallController } from '@/controllers/common/CampusWall.controller.js';
import { PERMISSIONS } from '@/utils/constants/db.constant.js';

const router = Router();

/**
 * Featured thoughts feed.
 * Route: /api/v1/common/campus-wall/thoughts
 * Method: GET
 * Access: any authenticated user (Student or User)
 */
router.get('/thoughts', validateToken, CampusWallController.getThoughts);

/**
 * Public student portfolios.
 * Route: /api/v1/common/campus-wall/portfolios
 * Method: GET
 * Access: any authenticated user (Student or User)
 */
router.get('/portfolios', validateToken, CampusWallController.getPortfolios);

/**
 * Global growth-rating leaderboard.
 * Route: /api/v1/common/campus-wall/leaderboard
 * Method: GET
 * Access: any authenticated user
 */
router.get('/leaderboard', validateToken, CampusWallController.getLeaderboard);

/**
 * Class-scoped leaderboard for the requesting student.
 * Route: /api/v1/common/campus-wall/leaderboard/my-class
 * Method: GET
 * Access: Student only
 */
router.get('/leaderboard/my-class', validateToken, CampusWallController.getMyClassLeaderboard);

/**
 * Class-scoped leaderboard for an arbitrary class (faculty/admin use).
 * Query params (all required, all-or-none): courseId, branchId, semesterId
 * Route: /api/v1/common/campus-wall/leaderboard/by-class
 * Method: GET
 * Access: Faculty/Admin with `view_campus_wall` permission. SuperAdmin bypasses.
 */
router.get(
  '/leaderboard/by-class',
  validateToken,
  checkPermissions(PERMISSIONS.CAMPUS_WALL.VIEW),
  CampusWallController.getLeaderboardByClass,
);

export default router;
