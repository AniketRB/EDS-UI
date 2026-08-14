import { Router } from 'express';
import { prisma } from '@/config/app.config.js';
import { HonourBoardController } from '@/controllers/v1/HonourBoard.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  addHousePointsSchema,
  featureGrowthLeaderSchema,
  honourBoardHouseParamsSchema,
  honourBoardLeaderParamsSchema,
} from '@/schema/edusphere/honourBoard.schema.js';
import { APIResponse } from '@/services/core/CustomResponse.js';

const router = Router();

const requireHonourBoardEnabled = async (req, res, next) => {
  try {
    const feature = await prisma.featureFlag.findUnique({
      where: { schoolId_key: { schoolId: req.user.schoolId, key: 'houseCup.enabled' } },
      select: { enabled: true },
    });
    if (!feature?.enabled) {
      return APIResponse.error(res, 'Honour Board is not enabled for this school', 404);
    }
    return next();
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode || 500);
  }
};

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  requireHonourBoardEnabled,
);

router.get(
  '/',
  checkPermissions(['honour-board:read', 'honour-board:manage']),
  HonourBoardController.get,
);

router.post(
  '/houses/:houseId/points',
  checkPermissions('honour-board:manage'),
  validateSchema({ params: honourBoardHouseParamsSchema, body: addHousePointsSchema }),
  HonourBoardController.addHousePoints,
);

router.post(
  '/leaders/:studentId/feature',
  checkPermissions('honour-board:manage'),
  validateSchema({ params: honourBoardLeaderParamsSchema, body: featureGrowthLeaderSchema }),
  HonourBoardController.featureLeader,
);

export default router;
