import { prisma } from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';

export const requireSchoolFeature =
  (featureKey, label, { client = prisma } = {}) =>
  async (req, res, next) => {
    try {
      const feature = await client.featureFlag.findUnique({
        where: {
          schoolId_key: {
            schoolId: req.user.schoolId,
            key: featureKey,
          },
        },
        select: { enabled: true },
      });

      if (!feature?.enabled) {
        return APIResponse.error(res, `${label} is not enabled for this school`, 404);
      }

      return next();
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  };
