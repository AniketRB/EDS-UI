import crypto from 'node:crypto';
import config, { prisma } from '@/config/app.config.js';
import {
  assertAccountCanAuthenticate,
  isSchoolAccessible,
} from '@/domain/identity/accountLifecycle.js';
import { digestRefreshToken, refreshTokenMatches } from '@/domain/identity/refreshToken.js';
import {
  buildEffectivePermissions,
  getActiveRoleSlugs,
} from '@/domain/identity/effectivePermissions.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { TOKEN_TYPES } from '@/utils/constants/app.constant.js';
import { comparePassword, generateJwtToken, hashPassword } from '@/utils/helpers/app.helpers.js';

export const normalizeEmail = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase();

const LOGIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGIN_ATTEMPTS = 5;

const getLoginAttempt = (client, normalizedEmail, schoolId) =>
  client.loginAttempt.findFirst({
    where: { email: normalizedEmail, schoolId: schoolId ?? null },
    orderBy: { lastAttemptAt: 'desc' },
  });

const assertLoginNotLocked = async (normalizedEmail, schoolId) => {
  const attempt = await getLoginAttempt(prisma, normalizedEmail, schoolId);
  if (attempt?.lockedUntil && attempt.lockedUntil > new Date()) {
    throw new CustomError('Too many failed login attempts. Try again later', 429);
  }
};

const recordFailedLogin = async ({ normalizedEmail, schoolId, userId }) => {
  const now = new Date();
  const lockedUntil = await prisma.$transaction(async (tx) => {
    const existing = await getLoginAttempt(tx, normalizedEmail, schoolId);
    const insideWindow =
      existing && now.getTime() - existing.firstAttemptAt.getTime() < LOGIN_ATTEMPT_WINDOW_MS;
    const attemptCount = insideWindow ? existing.attemptCount + 1 : 1;
    const data = {
      userId: userId ?? existing?.userId ?? null,
      attemptCount,
      firstAttemptAt: insideWindow ? existing.firstAttemptAt : now,
      lastAttemptAt: now,
      lockedUntil:
        attemptCount >= MAX_FAILED_LOGIN_ATTEMPTS ? new Date(now.getTime() + LOGIN_LOCK_MS) : null,
    };

    if (existing) {
      await tx.loginAttempt.update({ where: { id: existing.id }, data });
    } else {
      await tx.loginAttempt.create({
        data: { schoolId: schoolId ?? null, email: normalizedEmail, ...data },
      });
    }

    return data.lockedUntil;
  });
  if (lockedUntil) throw new CustomError('Too many failed login attempts. Try again later', 429);
};

const clearFailedLogins = (normalizedEmail, schoolId, userId) =>
  prisma.loginAttempt.updateMany({
    where: { email: normalizedEmail, schoolId: schoolId ?? null },
    data: {
      userId,
      attemptCount: 0,
      firstAttemptAt: new Date(),
      lastAttemptAt: new Date(),
      lockedUntil: null,
    },
  });

const redactUser = (user) => {
  if (!user) return user;
  const redacted = { ...user };
  delete redacted.passwordHash;
  delete redacted.normalizedEmail;
  delete redacted.normalizedUsername;
  return redacted;
};

const buildPayload = (user, sessionId) => ({
  id: user.id,
  userId: user.id,
  sessionId,
  schoolId: user.schoolId,
  email: user.email,
  username: user.username,
  userFullName: user.fullName,
  userType: user.kind,
  userTypeName: user.kind,
  kind: user.kind,
  status: user.status,
  schoolStatus: user.school?.status ?? null,
  mustChangePassword: user.mustChangePassword,
  roles: getActiveRoleSlugs(user),
  permissions: buildEffectivePermissions(user),
});

const userInclude = {
  school: true,
  roles: {
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  },
  permissionOverrides: {
    include: {
      permission: true,
    },
  },
  studentProfile: true,
  teacherProfile: true,
  adminProfile: true,
};

const publicSessionResult = ({ user, accessToken, refreshToken, payload }) => ({
  user: redactUser(user),
  accessToken,
  refreshToken,
  payload,
});

const generateRefreshToken = (payload) =>
  generateJwtToken({ ...payload, tokenNonce: crypto.randomUUID() }, TOKEN_TYPES.REFRESH);

export class IdentityService {
  static async login({ identifier, email, password, schoolId, schoolSlug }) {
    const normalizedIdentifier = normalizeEmail(identifier ?? email);
    if (!normalizedIdentifier || !password) {
      throw new CustomError('login identifier and password are required', 400);
    }

    let resolvedSchoolId = schoolId;
    if (schoolSlug) {
      const school = await prisma.school.findUnique({ where: { slug: schoolSlug } });
      if (!school) throw new CustomError('School not found', 404);
      if (!isSchoolAccessible(school)) {
        throw new CustomError('School access is unavailable', 403);
      }
      resolvedSchoolId = school.id;
    }

    await assertLoginNotLocked(normalizedIdentifier, resolvedSchoolId);

    const user = await prisma.user.findFirst({
      where: identifier
        ? {
            OR: [
              { normalizedUsername: normalizedIdentifier },
              { normalizedEmail: normalizedIdentifier },
            ],
          }
        : { normalizedEmail: normalizedIdentifier },
      include: userInclude,
    });
    if (resolvedSchoolId && user?.schoolId !== resolvedSchoolId) {
      await recordFailedLogin({
        normalizedEmail: normalizedIdentifier,
        schoolId: resolvedSchoolId,
        userId: null,
      });
      throw new CustomError('Invalid email or password', 401);
    }
    const isValid = user?.passwordHash && (await comparePassword(password, user.passwordHash));
    if (!isValid) {
      await recordFailedLogin({
        normalizedEmail: normalizedIdentifier,
        schoolId: resolvedSchoolId,
        userId: user?.id,
      });
      throw new CustomError('Invalid email or password', 401);
    }
    assertAccountCanAuthenticate(user);
    await clearFailedLogins(normalizedIdentifier, resolvedSchoolId, user.id);

    const sessionId = crypto.randomUUID();
    const payload = buildPayload(user, sessionId);
    const accessToken = generateJwtToken(payload, TOKEN_TYPES.ACCESS);
    const refreshToken = generateRefreshToken(payload);

    await prisma.$transaction([
      prisma.userSession.create({
        data: {
          id: sessionId,
          userId: user.id,
          refreshHash: digestRefreshToken(refreshToken),
          expiresAt: new Date(Date.now() + config.COOKIE.REFRESH_MAX_AGE),
        },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
    ]);

    return publicSessionResult({ user, accessToken, refreshToken, payload });
  }

  static async refresh(refreshToken, decodedUser) {
    const userId = decodedUser.id ?? decodedUser.userId;
    if (!userId || !decodedUser.sessionId) {
      throw new CustomError('Invalid refresh token', 401);
    }

    const session = await prisma.userSession.findUnique({
      where: { id: decodedUser.sessionId },
      include: { user: { include: userInclude } },
    });
    if (
      !session ||
      session.userId !== userId ||
      session.revokedAt ||
      session.expiresAt <= new Date()
    ) {
      throw new CustomError('Refresh session is expired or revoked', 401);
    }
    const refreshMatches = refreshTokenMatches(refreshToken, session.refreshHash);
    if (!refreshMatches) throw new CustomError('Invalid refresh token', 401);

    const user = session.user;
    assertAccountCanAuthenticate(user);
    const payload = buildPayload(user, session.id);
    const accessToken = generateJwtToken(payload, TOKEN_TYPES.ACCESS);
    const rotatedRefreshToken = generateRefreshToken(payload);

    await prisma.userSession.update({
      where: { id: session.id },
      data: {
        refreshHash: digestRefreshToken(rotatedRefreshToken),
        expiresAt: new Date(Date.now() + config.COOKIE.REFRESH_MAX_AGE),
      },
    });

    return publicSessionResult({
      user,
      accessToken,
      refreshToken: rotatedRefreshToken,
      payload,
    });
  }

  static async getMe(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: userInclude,
    });
    assertAccountCanAuthenticate(user);
    return {
      ...redactUser(user),
      permissions: buildEffectivePermissions(user),
    };
  }

  static async changePassword(userId, sessionId, { currentPassword, newPassword }) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        schoolId: true,
        kind: true,
        passwordHash: true,
        status: true,
      },
    });
    if (!user?.passwordHash || !(await comparePassword(currentPassword, user.passwordHash))) {
      throw new CustomError('Current password is incorrect', 401);
    }
    if (await comparePassword(newPassword, user.passwordHash)) {
      throw new CustomError('New password must be different from the current password', 400);
    }
    if (user.kind !== 'STUDENT' && newPassword.length < 15) {
      throw new CustomError('Staff passwords must be at least 15 characters', 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash: hashPassword(newPassword),
          mustChangePassword: false,
          status: user.status === 'INVITED' ? 'ACTIVE' : user.status,
        },
      });
      await tx.userSession.updateMany({
        where: {
          userId: user.id,
          revokedAt: null,
          ...(sessionId ? { id: { not: sessionId } } : {}),
        },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          schoolId: user.schoolId,
          actorUserId: user.id,
          action: 'UPDATE',
          entityType: 'UserCredential',
          entityId: user.id,
          metadata: { source: 'self-password-change' },
        },
      });
    });

    return { passwordChanged: true };
  }

  static async logout(userId, sessionId) {
    await prisma.userSession.updateMany({
      where: {
        userId,
        ...(sessionId ? { id: sessionId } : {}),
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
    return true;
  }
}
