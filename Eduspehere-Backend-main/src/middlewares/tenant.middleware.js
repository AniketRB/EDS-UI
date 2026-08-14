import { APIResponse } from '@/services/core/CustomResponse.js';

export const requireTenantContext = (req, res, next) => {
  if (!req.user?.schoolId || req.user.kind === 'SYSTEM_ADMIN') {
    return APIResponse.error(res, 'A school tenant context is required', 403);
  }
  return next();
};
