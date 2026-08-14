import { prisma } from '@/config/app.config.js';
import { AUTH_LOCKOUT_CONFIG, USER_TYPES } from '@/utils/constants/app.constant.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class AuthLockoutService {
  /**
   * Check if an account is locked
   * @param {string} email - User email
   * @param {string} userType - Type of user (STUDENT or USER)
   * @returns {Promise<{isLocked: boolean, remainingMinutes?: number, attemptsLeft?: number}>}
   */
  static async checkAccountLockout(email, userType = USER_TYPES.STUDENT) {
    try {
      const lockoutInfo = await prisma.loginAttempts.findUnique({
        where: {
          email_userType: {
            email,
            userType,
          },
        },
      });

      if (!lockoutInfo) {
        return {
          isLocked: false,
          attemptsLeft: AUTH_LOCKOUT_CONFIG.MAX_LOGIN_ATTEMPTS,
        };
      }

      // Check if locked out
      if (lockoutInfo.lockedUntil && new Date() < new Date(lockoutInfo.lockedUntil)) {
        const remainingTime = new Date(lockoutInfo.lockedUntil) - new Date();
        const remainingMinutes = Math.ceil(remainingTime / 60000);

        return {
          isLocked: true,
          remainingMinutes,
          message: `Account locked. Please try again in ${remainingMinutes} minutes.`,
        };
      }

      // Check if attempts window has expired
      const attemptWindowExpiry = new Date(lockoutInfo.firstAttemptAt);
      attemptWindowExpiry.setMinutes(
        attemptWindowExpiry.getMinutes() + AUTH_LOCKOUT_CONFIG.ATTEMPT_WINDOW_MINUTES,
      );

      if (new Date() > attemptWindowExpiry) {
        // Reset attempts if window expired
        await prisma.loginAttempts.delete({
          where: {
            email_userType: {
              email,
              userType,
            },
          },
        });

        return {
          isLocked: false,
          attemptsLeft: AUTH_LOCKOUT_CONFIG.MAX_LOGIN_ATTEMPTS,
        };
      }

      const attemptsLeft = AUTH_LOCKOUT_CONFIG.MAX_LOGIN_ATTEMPTS - lockoutInfo.attemptCount;

      return {
        isLocked: false,
        attemptsLeft,
        showWarning: attemptsLeft <= AUTH_LOCKOUT_CONFIG.WARNING_THRESHOLD,
      };
    } catch (error) {
      throw new CustomError(`Error checking account lockout: ${error.message}`, 500);
    }
  }

  /**
   * Record a failed login attempt
   * @param {string} email - User email
   * @param {string} userType - Type of user
   * @param {string} ipAddress - IP address of the attempt
   * @returns {Promise<{locked: boolean, attemptsLeft: number, lockoutMinutes?: number}>}
   */
  static async recordFailedAttempt(email, userType = USER_TYPES.STUDENT, ipAddress = null) {
    try {
      const existingRecord = await prisma.loginAttempts.findUnique({
        where: {
          email_userType: {
            email,
            userType,
          },
        },
      });

      let attemptCount = 1;
      let firstAttemptAt = new Date();
      let lockedUntil = null;

      if (existingRecord) {
        // Check if attempt window has expired
        const attemptWindowExpiry = new Date(existingRecord.firstAttemptAt);
        attemptWindowExpiry.setMinutes(
          attemptWindowExpiry.getMinutes() + AUTH_LOCKOUT_CONFIG.ATTEMPT_WINDOW_MINUTES,
        );

        if (new Date() > attemptWindowExpiry) {
          // Reset attempts
          attemptCount = 1;
          firstAttemptAt = new Date();
        } else {
          attemptCount = existingRecord.attemptCount + 1;
          firstAttemptAt = existingRecord.firstAttemptAt;
        }
      }

      // Check if should lock account
      if (attemptCount >= AUTH_LOCKOUT_CONFIG.MAX_LOGIN_ATTEMPTS) {
        lockedUntil = new Date();
        lockedUntil.setMinutes(
          lockedUntil.getMinutes() + AUTH_LOCKOUT_CONFIG.LOCKOUT_DURATION_MINUTES,
        );
      }

      // Update or create record
      await prisma.loginAttempts.upsert({
        where: {
          email_userType: {
            email,
            userType,
          },
        },
        update: {
          attemptCount,
          lastAttemptAt: new Date(),
          lockedUntil,
          ipAddress,
        },
        create: {
          email,
          userType,
          attemptCount,
          firstAttemptAt,
          lastAttemptAt: new Date(),
          lockedUntil,
          ipAddress,
        },
      });

      const attemptsLeft = Math.max(0, AUTH_LOCKOUT_CONFIG.MAX_LOGIN_ATTEMPTS - attemptCount);

      return {
        locked: !!lockedUntil,
        attemptsLeft,
        lockoutMinutes: lockedUntil ? AUTH_LOCKOUT_CONFIG.LOCKOUT_DURATION_MINUTES : null,
        showWarning: attemptsLeft > 0 && attemptsLeft <= AUTH_LOCKOUT_CONFIG.WARNING_THRESHOLD,
      };
    } catch (error) {
      throw new CustomError(`Error recording failed attempt: ${error.message}`, 500);
    }
  }

  /**
   * Clear login attempts on successful login
   * @param {string} email - User email
   * @param {string} userType - Type of user
   */
  static async clearLoginAttempts(email, userType = USER_TYPES.STUDENT) {
    try {
      await prisma.loginAttempts.deleteMany({
        where: {
          email,
          userType,
        },
      });
    } catch (error) {
      // Don't throw error on cleanup failure
      console.error(`Error clearing login attempts: ${error.message}`);
    }
  }

  /**
   * Get detailed lockout information
   * @param {string} email - User email
   * @param {string} userType - Type of user
   * @returns {Promise<Object>} Lockout details
   */
  static async getLockoutInfo(email, userType = USER_TYPES.STUDENT) {
    try {
      const lockoutInfo = await prisma.loginAttempts.findUnique({
        where: {
          email_userType: {
            email,
            userType,
          },
        },
      });

      if (!lockoutInfo) {
        return null;
      }

      return {
        email: lockoutInfo.email,
        userType: lockoutInfo.userType,
        attemptCount: lockoutInfo.attemptCount,
        firstAttemptAt: lockoutInfo.firstAttemptAt,
        lastAttemptAt: lockoutInfo.lastAttemptAt,
        lockedUntil: lockoutInfo.lockedUntil,
        ipAddress: lockoutInfo.ipAddress,
        isCurrentlyLocked:
          lockoutInfo.lockedUntil && new Date() < new Date(lockoutInfo.lockedUntil),
      };
    } catch (error) {
      throw new CustomError(`Error getting lockout info: ${error.message}`, 500);
    }
  }

  /**
   * Manually unlock an account (admin function)
   * @param {string} email - User email
   * @param {string} userType - Type of user
   */
  static async unlockAccount(email, userType = USER_TYPES.STUDENT) {
    try {
      await prisma.loginAttempts.delete({
        where: {
          email_userType: {
            email,
            userType,
          },
        },
      });
    } catch (error) {
      if (error.code !== 'P2025') {
        // Record not found is okay
        throw new CustomError(`Error unlocking account: ${error.message}`, 500);
      }
    }
  }
}
