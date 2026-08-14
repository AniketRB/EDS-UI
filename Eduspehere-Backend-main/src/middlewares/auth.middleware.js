import config, { prisma } from '@/config/app.config.js';
import {
  buildEffectivePermissions,
  getActiveRoleSlugs,
} from '@/domain/identity/effectivePermissions.js';
import { getAccountAccessFailure } from '@/domain/identity/accountLifecycle.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { TOKEN_TYPES, USER_TYPES } from '@/utils/constants/app.constant.js';
import { decodeJwtToken } from '@/utils/helpers/app.helpers.js';
import rateLimit from 'express-rate-limit';
import { Redis } from 'ioredis';
import RedisStore from 'rate-limit-redis';

let rateLimitRedis;

const getRateLimitRedis = () => {
  if (rateLimitRedis) return rateLimitRedis;

  const options = { maxRetriesPerRequest: null };
  rateLimitRedis = config.REDIS.URL
    ? new Redis(config.REDIS.URL, options)
    : new Redis({
        ...options,
        host: config.REDIS.HOST || '127.0.0.1',
        port: Number(config.REDIS.PORT || 6379),
        ...(config.REDIS.USERNAME ? { username: config.REDIS.USERNAME } : {}),
        ...(config.REDIS.PASSWORD ? { password: config.REDIS.PASSWORD } : {}),
        ...(config.REDIS.TLS ? { tls: {} } : {}),
      });

  return rateLimitRedis;
};

const normalizeAccessList = (values = []) =>
  (Array.isArray(values) ? values : [values]).filter(Boolean);
const normalizeIdentityValue = (value = '') =>
  String(value)
    .replace(/[_\s-]+/g, '')
    .toLowerCase();
const VIEWING_AS_HEADER = 'x-viewing-as-session';
const READ_ONLY_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const accessUserSelect = {
  id: true,
  schoolId: true,
  kind: true,
  status: true,
  mustChangePassword: true,
  school: { select: { status: true } },
  roles: {
    include: {
      role: {
        include: {
          permissions: { include: { permission: true } },
        },
      },
    },
  },
  permissionOverrides: { include: { permission: true } },
};

const canonicalRequestUser = (user, base = {}) => ({
  ...base,
  id: user.id,
  userId: user.id,
  schoolId: user.schoolId,
  kind: user.kind,
  status: user.status,
  schoolStatus: user.school?.status ?? null,
  mustChangePassword: user.mustChangePassword,
  roles: getActiveRoleSlugs(user),
  permissions: buildEffectivePermissions(user),
  userType: user.kind,
  userTypeName: user.kind,
});

const isSystemAdmin = (user = {}) => {
  const kind = normalizeIdentityValue(user.kind || user.userType || user.userTypeName);
  return kind === normalizeIdentityValue(USER_TYPES.SUPER_ADMIN) || kind === 'systemadmin';
};

// --------------------------------------------
// Middleware to validate jwt token
// --------------------------------------------

/**
 * @description Middleware to validate jwt token
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 * @param {Function} next - Next function
 */
export const validateToken = async (req, res, next) => {
  try {
    const token =
      req.header('x-auth-token') ||
      req.cookies?.accessToken ||
      req.headers?.authorization?.split(' ')[1];

    // Check if token is provided
    if (!token) {
      return APIResponse.error(res, 'Access denied. No token provided', 401);
    }

    // Verify token
    const decoded = decodeJwtToken(token, TOKEN_TYPES.ACCESS);

    if (!decoded) {
      return APIResponse.error(res, 'Invalid token', 401);
    }

    const userId = decoded.id ?? decoded.userId;
    if (!userId || !decoded.sessionId) {
      return APIResponse.error(res, 'Invalid token session', 401);
    }

    const [user, session] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: accessUserSelect,
      }),
      prisma.userSession.findUnique({
        where: { id: decoded.sessionId },
        select: { userId: true, expiresAt: true, revokedAt: true },
      }),
    ]);

    if (!user) {
      return APIResponse.error(res, 'Invalid token session', 401);
    }
    if (
      !session ||
      session.userId !== user.id ||
      session.revokedAt ||
      session.expiresAt <= new Date()
    ) {
      return APIResponse.error(res, 'Token session is expired or revoked', 401);
    }
    const accessFailure = getAccountAccessFailure(user);
    if (accessFailure) {
      return APIResponse.error(res, accessFailure.message, accessFailure.statusCode);
    }
    req.user = canonicalRequestUser(user, decoded);
    // Check if user is super admin
    if (req.user.userTypeId === 1 && req.user.userTypeName === USER_TYPES.SUPER_ADMIN) {
      req.user.isSuperAdmin = true;
    }
    if (isSystemAdmin(req.user)) {
      req.user.isSuperAdmin = true;
      req.user.isBypassAllowed = true;
    }
    const viewingAsSessionId = req.header(VIEWING_AS_HEADER);
    if (viewingAsSessionId) {
      const administrator = req.user;
      if (
        !UUID_PATTERN.test(viewingAsSessionId) ||
        !administrator.schoolId ||
        !administrator.permissions.includes('viewing-as:manage')
      ) {
        return APIResponse.error(res, 'Viewing As session is unavailable', 403);
      }
      if (!READ_ONLY_METHODS.has(req.method)) {
        return APIResponse.error(res, 'Viewing As is read-only', 403);
      }
      const now = new Date();
      const viewingSession = await prisma.viewingAsSession.findFirst({
        where: {
          id: viewingAsSessionId,
          schoolId: administrator.schoolId,
          adminUserId: administrator.id,
          readOnly: true,
          endedAt: null,
          expiresAt: { gt: now },
        },
        select: {
          id: true,
          expiresAt: true,
          impersonatedUser: { select: accessUserSelect },
        },
      });
      const target = viewingSession?.impersonatedUser;
      if (!target || !['TEACHER', 'STUDENT'].includes(target.kind)) {
        return APIResponse.error(res, 'Viewing As session is unavailable', 403);
      }
      const targetAccessFailure = getAccountAccessFailure(target);
      if (targetAccessFailure || target.schoolId !== administrator.schoolId) {
        return APIResponse.error(res, 'Viewing As session is unavailable', 403);
      }
      req.originalUser = administrator;
      req.user = canonicalRequestUser(target, {
        sessionId: decoded.sessionId,
        viewingAsSessionId: viewingSession.id,
        viewingAsExpiresAt: viewingSession.expiresAt,
        viewingAsReadOnly: true,
      });
      req.user.isSuperAdmin = false;
      req.user.isBypassAllowed = false;
      res.set({
        'Cache-Control': 'no-store',
        'X-Viewing-As-Expires-At': viewingSession.expiresAt.toISOString(),
        'X-Viewing-As-Mode': 'read-only',
      });
    }
    if (normalizeIdentityValue(req.user.userType) === normalizeIdentityValue(USER_TYPES.STUDENT)) {
      req.student = req.user;
    }

    next();
  } catch (error) {
    return APIResponse.error(res, error.message, 500);
  }
};

export const requirePasswordChanged = (req, res, next) => {
  if (req.user?.mustChangePassword) {
    return APIResponse.error(res, 'Password change is required before continuing', 403);
  }
  return next();
};

// --------------------------------------------
// Middleware to check role of the user
// --------------------------------------------

/**
 * @description Middleware to check role of the user
 * @param {Array} requiredRoles - Required roles
 * @returns {Function} Middleware function
 */
export const checkRole = (requiredRoles = []) => {
  const allowedRoles = normalizeAccessList(requiredRoles).map(normalizeIdentityValue);

  return async (req, res, next) => {
    try {
      const userRole = normalizeIdentityValue(req.user?.userTypeName || req.user?.kind);
      const userType = normalizeIdentityValue(req.user?.userType || req.user?.kind);

      if (isSystemAdmin(req.user)) {
        req.user.isBypassAllowed = true;
        return next();
      }

      if (!allowedRoles.some((role) => role === userType || role === userRole)) {
        return APIResponse.error(res, 'You do not have permission to access this resource', 403);
      }

      req.user.isBypassAllowed = false;

      next();
    } catch (error) {
      return APIResponse.error(res, 'Internal server error', 500);
    }
  };
};

// --------------------------------------------
// Middleware to check user type of the user
// --------------------------------------------

/**
 * @description Middleware to check user type of the user
 * @param {Array} userTypes - User types
 * @returns {Function} Middleware function
 */
export const checkUserType = (userTypes = []) => {
  const allowedTypes = normalizeAccessList(userTypes).map(normalizeIdentityValue);

  return async (req, res, next) => {
    try {
      const userType = normalizeIdentityValue(
        req.user?.userTypeName || req.user?.userType || req.user?.kind,
      );

      if (!isSystemAdmin(req.user) && !allowedTypes.includes(userType)) {
        return APIResponse.error(res, 'You do not have permission to access this resource', 403);
      }

      next();
    } catch (error) {
      return APIResponse.error(res, 'Internal server error', 500);
    }
  };
};

// --------------------------------------------
// Middleware to validate refresh token
// --------------------------------------------

/**
 * @description Middleware to validate refresh token
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 * @param {Function} next - Next function
 */
export const validateRefreshToken = async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refreshToken || req.headers?.['x-refresh-token'];

    // Check if refresh token is provided
    if (!refreshToken) {
      return APIResponse.error(res, 'Access denied. No refresh token provided', 401);
    }

    // Verify refresh token
    const decoded = decodeJwtToken(refreshToken, TOKEN_TYPES.REFRESH);

    if (!decoded) {
      return APIResponse.error(res, 'Invalid or expired refresh token', 401);
    }

    req.user = decoded;
    req.refreshToken = refreshToken;

    next();
  } catch (error) {
    return APIResponse.error(res, error.message, 500);
  }
};

// --------------------------------------------
// Middleware to check permissions
// --------------------------------------------

/**
 * @description Middleware to check permissions. Accepts a single slug or an array
 *              of slugs; an array passes if the user has ANY of the listed slugs.
 * @param {string | string[]} permissionName
 * @returns {Function} Middleware function
 */
export const checkPermissions = (permissionName) => {
  const required = Array.isArray(permissionName) ? permissionName : [permissionName];

  return async (req, res, next) => {
    try {
      // SuperAdmin bypasses all permission checks
      if (req.user?.isSuperAdmin || isSystemAdmin(req.user)) return next();

      const userPermissions = req.user?.permissions || [];

      if (!required.some((slug) => userPermissions.includes(slug))) {
        return APIResponse.error(res, 'You do not have permission to access this resource', 403);
      }

      next();
    } catch (error) {
      return APIResponse.error(res, 'Internal server error', 500);
    }
  };
};

// --------------------------------------------
// Middleware to create rate limiter
// --------------------------------------------

/**
 * @description Middleware to create rate limiter
 * @param {Object} options - Options
 * @returns {Function} Middleware function
 */
export const createRateLimiter = ({ windowMs, max, message }) => {
  const redis = getRateLimitRedis();
  return rateLimit({
    store: new RedisStore({
      sendCommand: (...args) => redis.call(...args),
      prefix: `${config.ENV}:rate-limiter`, // all keys will start with this
    }),
    windowMs,
    max,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        error: 'Too many requests',
        message: message || 'You have exceeded the request limit. Please try again later.',
      });
    },
  });
};
