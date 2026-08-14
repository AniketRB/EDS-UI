import { Router } from 'express';
import { IdentityController } from '@/controllers/v1/Identity.controller.js';
import { requirePasswordChanged, validateToken } from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  requestRecoveryEmailSchema,
  resetPasswordSchema,
  verifyRecoveryEmailSchema,
} from '@/schema/edusphere/auth.schema.js';
import rateLimit from 'express-rate-limit';
import config from '@/config/app.config.js';
import { APPLICATION_ENV_TYPES } from '@/utils/constants/app.constant.js';

const router = Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.ENV === APPLICATION_ENV_TYPES.TEST ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
  },
});

router.post(
  '/login',
  loginRateLimiter,
  validateSchema({ body: loginSchema }),
  IdentityController.login,
);
router.post('/refresh-token', IdentityController.refresh);
router.get('/me', validateToken, IdentityController.me);
router.post(
  '/change-password',
  validateToken,
  validateSchema({ body: changePasswordSchema }),
  IdentityController.changePassword,
);
router.post('/logout', validateToken, IdentityController.logout);
router
  .route('/recovery-email')
  .get(validateToken, requirePasswordChanged, IdentityController.getRecoveryEmail)
  .post(
    validateToken,
    requirePasswordChanged,
    validateSchema({ body: requestRecoveryEmailSchema }),
    IdentityController.requestRecoveryEmail,
  );
router.post(
  '/recovery-email/verify',
  loginRateLimiter,
  validateSchema({ body: verifyRecoveryEmailSchema }),
  IdentityController.verifyRecoveryEmail,
);
router.post(
  '/forgot-password',
  loginRateLimiter,
  validateSchema({ body: forgotPasswordSchema }),
  IdentityController.forgotPassword,
);
router.post(
  '/reset-password',
  loginRateLimiter,
  validateSchema({ body: resetPasswordSchema }),
  IdentityController.resetPassword,
);

export default router;
