import config from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { IdentityService } from '@/services/v1/identity.service.js';
import { StudentRecoveryService } from '@/services/v1/studentRecovery.service.js';
import { TOKEN_TYPES } from '@/utils/constants/app.constant.js';
import { decodeJwtToken } from '@/utils/helpers/app.helpers.js';

const setAuthCookies = (res, { accessToken, refreshToken }) => {
  if (refreshToken) {
    res.cookie(TOKEN_TYPES.REFRESH, refreshToken, {
      maxAge: config.COOKIE.REFRESH_MAX_AGE,
      httpOnly: true,
      sameSite: config.COOKIE.SAME_SITE,
      secure: config.SECURE_COOKIE,
    });
  }

  res.cookie(TOKEN_TYPES.ACCESS, accessToken, {
    maxAge: config.COOKIE.ACCESS_MAX_AGE,
    httpOnly: true,
    sameSite: config.COOKIE.SAME_SITE,
    secure: config.SECURE_COOKIE,
  });
};

const getPublicAuthResult = (authResult) => {
  const result = { ...authResult };
  delete result.refreshToken;
  return result;
};

const clearAuthCookies = (res) => {
  const options = {
    httpOnly: true,
    sameSite: config.COOKIE.SAME_SITE,
    secure: config.SECURE_COOKIE,
  };
  res.clearCookie(TOKEN_TYPES.ACCESS, options);
  res.clearCookie(TOKEN_TYPES.REFRESH, options);
};

export class IdentityController {
  static async login(req, res) {
    try {
      const result = await IdentityService.login(req.body);
      setAuthCookies(res, result);
      return APIResponse.success(res, getPublicAuthResult(result), 'Login successful');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async refresh(req, res) {
    try {
      const refreshToken = req.cookies?.refreshToken || req.headers?.['x-refresh-token'];
      const decoded = decodeJwtToken(refreshToken, TOKEN_TYPES.REFRESH);
      if (!decoded) return APIResponse.error(res, 'Invalid or expired refresh token', 401);

      const result = await IdentityService.refresh(refreshToken, decoded);
      setAuthCookies(res, result);
      return APIResponse.success(res, getPublicAuthResult(result), 'Token refreshed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async me(req, res) {
    try {
      const user = await IdentityService.getMe(req.user.id ?? req.user.userId);
      return APIResponse.success(res, user, 'User fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async changePassword(req, res) {
    try {
      const data = await IdentityService.changePassword(
        req.user.id ?? req.user.userId,
        req.user.sessionId,
        req.body,
      );
      return APIResponse.success(res, data, 'Password changed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async logout(req, res) {
    try {
      await IdentityService.logout(req.user.id ?? req.user.userId, req.user.sessionId);
      clearAuthCookies(res);
      return APIResponse.success(res, true, 'Logout successful');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async getRecoveryEmail(req, res) {
    try {
      const data = await StudentRecoveryService.getStatus(req.user.id ?? req.user.userId);
      return APIResponse.success(res, data, 'Recovery email status fetched');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async requestRecoveryEmail(req, res) {
    try {
      const data = await StudentRecoveryService.requestEmail(
        req.user.id ?? req.user.userId,
        req.body.email,
        req.app.locals.studentRecoveryEmailDelivery,
      );
      return APIResponse.success(res, data, 'Verification instructions queued');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async verifyRecoveryEmail(req, res) {
    try {
      const data = await StudentRecoveryService.verifyEmail(req.body.token);
      return APIResponse.success(res, data, 'Recovery email verified');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async forgotPassword(req, res) {
    try {
      const data = await StudentRecoveryService.requestPasswordReset(
        req.body.username,
        req.app.locals.studentRecoveryEmailDelivery,
      );
      return APIResponse.success(
        res,
        data,
        'If recovery is configured, reset instructions will be sent',
      );
    } catch {
      return APIResponse.success(
        res,
        { accepted: true },
        'If recovery is configured, reset instructions will be sent',
      );
    }
  }

  static async resetPassword(req, res) {
    try {
      const data = await StudentRecoveryService.resetPassword(req.body.token, req.body.newPassword);
      return APIResponse.success(res, data, 'Password reset successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
