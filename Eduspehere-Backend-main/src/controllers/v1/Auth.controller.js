import config from '@/config/app.config.js';
import { AuthLockoutService } from '@/services/common/authLockout.service.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { AuthService } from '@/services/v1/auth.service.js';
import {
  CACHE_KEYS,
  EMAIL_TYPES,
  TOKEN_TYPES,
  USER_TYPES,
} from '@/utils/constants/app.constant.js';
import {
  comparePassword,
  generateJwtToken,
  generateRandomString,
  hashPassword,
  parsePhoneNumber,
} from '@/utils/helpers/app.helpers.js';
import crypto from 'crypto';
import { emailJob } from '@/queues/jobs/queue.job.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { logAction } from '@/middlewares/logging.middleware.js';
import { SYSTEM_LOG_ACTIONS } from '@/utils/constants/db.constant.js';

export class AuthController {
  /**
   * Setup credentials
   * @description Setup credentials for the user and set the cookies for the user
   * @param {Object} res - The response object
   * @param {Object} payload - The payload object
   * @returns {Object} The response object
   */
  static async setupCredentials(res, payload) {
    const refreshToken = generateJwtToken(payload, TOKEN_TYPES.REFRESH);
    const accessToken = generateJwtToken(payload, TOKEN_TYPES.ACCESS);

    await AuthService.createUserSession(payload.id, refreshToken, payload.userType);

    res.cookie(TOKEN_TYPES.REFRESH, refreshToken, {
      maxAge: config.COOKIE.REFRESH_MAX_AGE,
      httpOnly: true,
      sameSite: config.COOKIE.SAME_SITE,
      secure: config.SECURE_COOKIE,
    });

    res.cookie(TOKEN_TYPES.ACCESS, accessToken, {
      maxAge: config.COOKIE.ACCESS_MAX_AGE,
      httpOnly: true,
      sameSite: config.COOKIE.SAME_SITE,
      secure: config.SECURE_COOKIE,
    });

    return res;
  }

  // ------------------------------------------------------------
  // System User Onboarding
  // ------------------------------------------------------------

  /**
   * Handle post system user login
   * @description Handle post system user login
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Object} The response object
   */
  static async handlePostSystemUserLogin(req, res) {
    try {
      const { email, password } = req.body;
      const ipAddress = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'];

      // Check if account is locked
      const lockoutCheck = await AuthLockoutService.checkAccountLockout(email, USER_TYPES.USER);

      if (lockoutCheck.isLocked) {
        return APIResponse.error(res, lockoutCheck.message, 423); // 423 Locked
      }

      try {
        const user = await AuthService.validateSystemUser(email, password);

        // Clear any existing login attempts on successful login
        await AuthLockoutService.clearLoginAttempts(email, USER_TYPES.USER);

        // Use the denormalized permissions field — kept in sync by the RBAC service
        // and seed. Avoids any Redis stale-cache issue in the auth hot path.
        const permissions = user.permissions ?? [];

        await AuthController.setupCredentials(res, {
          id: user.user_role_id,
          userId: user.user_role_id,
          email: user.user_email,
          userFullName: user.user_full_name,
          userTypeId: user.user_type_id,
          userType: USER_TYPES.USER,
          userTypeName: user.usertypeinfo.user_type_name,
          userName: user.user_name,
          courseId: user.course_id,
          branchId: user.branch_id,
          isFirstYearFaculty: user.is_first_year_faculty,
          permissions,
        });

        // System log
        await logAction(req, SYSTEM_LOG_ACTIONS.LOGIN, {
          id: user?.user_role_id,
          userType: USER_TYPES.USER,
        });

        return APIResponse.success(res, user, 'Login successful');
      } catch (authError) {
        if (authError.statusCode === 401) {
          // Record failed attempt
          const attemptResult = await AuthLockoutService.recordFailedAttempt(
            email,
            USER_TYPES.USER,
            ipAddress,
          );

          let errorMessage = authError.message;
          if (attemptResult.locked) {
            errorMessage = `Too many failed attempts. Account locked for ${attemptResult.lockoutMinutes} minutes.`;
          } else if (attemptResult.showWarning) {
            errorMessage = `${authError.message}. Warning: ${attemptResult.attemptsLeft} attempts remaining before lockout.`;
          }

          return APIResponse.error(res, errorMessage, authError.statusCode);
        } else {
          return APIResponse.error(res, authError.message, authError.statusCode);
        }
      }
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  /**
   * Handle post system user registration
   * @description Handle post system user registration
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Object} The response object
   */
  static async handlePostSystemUserRegistration(req, res) {
    try {
      const userData = req.body;
      const currentUser = req.user;

      userData.password = generateRandomString();
      userData.email = userData?.email?.toLowerCase();

      const user = await AuthService.createSystemUser(userData, currentUser.userId);

      const emailPayload = {
        fullName: userData.fullName,
        email: userData.email,
        password: userData.password,
      };

      await emailJob({
        type: EMAIL_TYPES.WELCOME,
        payload: emailPayload,
        userType: USER_TYPES.USER,
      });

      // System log
      await logAction(req, SYSTEM_LOG_ACTIONS.REGISTER, null, true);

      return APIResponse.success(res, user, 'User registered successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Reset Password
  // ------------------------------------------------------------

  /**
   * Handle post request reset parent password
   * @description Handle post request reset parent password
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Object} The response object
   */
  static async handlePostRequestResetUserPassword(req, res) {
    try {
      const { email, userType } = req.body;

      // Generate a random reset token
      const resetToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashPassword(resetToken);

      // Update the reset token in the db
      const updatedUser = await AuthService.authUpdateResetToken(email, tokenHash, userType);

      // Send the reset password email
      const resetUrl = `${config.WEB_URL(userType)}/reset-password?token=${resetToken}&email=${email}&userType=${userType}`;

      const emailPayload = {
        fullName: updatedUser?.userFullName,
        email: updatedUser?.userEmail,
        resetUrl,
      };

      await emailJob({
        type: EMAIL_TYPES.RESET_PASSWORD,
        payload: emailPayload,
      });

      return APIResponse.success(res, emailPayload, 'Reset password email sent successfully');
    } catch (error) {
      console.error(`Error in handlePostForgotPassword: ${error.message}`);
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  // ----------------------------------------------------------
  // Update User Password
  // ----------------------------------------------------------

  /**
   * Handle post update user password
   * @description Handle post update user password
   * @param {Object} req - The request object
   * @param {Object} res - The response object
   * @returns {Object} The response object
   */
  static async handlePostUpdateUserPassword(req, res) {
    try {
      const { password, confirmPassword, token, email, userType } = req.body;

      if (password !== confirmPassword) {
        return APIResponse.error(res, 'Passwords do not match', 400);
      }

      const emailExists = await AuthService.authCheckIfEmailExists(email, userType);

      // Check if the reset token is valid
      const isTokenValild = await comparePassword(token, emailExists.reset_token);

      if (!isTokenValild) {
        return APIResponse.error(
          res,
          'Invalid token, Kindly request for a new reset password link',
          400,
        );
      }

      // Check if the token is expired
      const tokenSignDate = new Date(emailExists.reset_expiry);
      const currentDate = new Date();

      if (currentDate > tokenSignDate) {
        return APIResponse.error(
          res,
          'Token expired, Kindly request for a new reset password link',
          400,
        );
      }

      const updatedUser = await AuthService.authUpdateUserPassword(email, password, userType);

      // System log
      await logAction(req, SYSTEM_LOG_ACTIONS.PASSWORD_CHANGE, {
        id: updatedUser?.user_role_id || updatedUser?.student_id,
        userType: userType,
      });

      return APIResponse.success(res, null, 'Password updated successfully');
    } catch (error) {
      console.error(`Error in handlePostUpdateUserPassword: ${error.message}`);
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Student Login
  // ------------------------------------------------------------

  /**
   * Handle post student login
   * @description Handle post student login
   */
  static async handlePostStudentLogin(req, res) {
    try {
      const { email, password } = req.body;
      const ipAddress = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'];

      // Check if account is locked
      const lockoutCheck = await AuthLockoutService.checkAccountLockout(email, USER_TYPES.STUDENT);

      if (lockoutCheck.isLocked) {
        return APIResponse.error(res, lockoutCheck.message, 423); // 423 Locked
      }

      try {
        const student = await AuthService.validateStudent(email, password);

        // Clear any existing login attempts on successful login
        await AuthLockoutService.clearLoginAttempts(email, USER_TYPES.STUDENT);

        await AuthController.setupCredentials(res, {
          id: student.student_id,
          userId: student.student_id,
          studentId: student.student_id,
          studentEmail: student.student_email,
          studentFullName: student.student_full_name,
          studentCourseId: student.student_course_id,
          studentBranchId: student.branch_id,
          studentSemesterId: student.semester_id,
          userType: USER_TYPES.STUDENT,
        });
        await logAction(req, SYSTEM_LOG_ACTIONS.LOGIN, {
          id: student.student_id,
          userType: USER_TYPES.STUDENT,
        });

        return APIResponse.success(res, student, 'Login successful');
      } catch (authError) {
        if (authError.statusCode === 401) {
          // Record failed attempt
          const attemptResult = await AuthLockoutService.recordFailedAttempt(
            email,
            USER_TYPES.STUDENT,
            ipAddress,
          );

          let errorMessage = authError.message;
          if (attemptResult.locked) {
            errorMessage = `Too many failed attempts. Account locked for ${attemptResult.lockoutMinutes} minutes.`;
          } else if (attemptResult.showWarning) {
            errorMessage = `${authError.message}. Warning: ${attemptResult.attemptsLeft} attempts remaining before lockout.`;
          }
          return APIResponse.error(res, errorMessage, authError.statusCode || 401);
        } else return APIResponse.error(res, authError?.message, authError.statusCode || 401);
      }
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // ------------------------------------------------------------
  // Student Registration
  // ------------------------------------------------------------

  /**
   * Handle post student registration
   * @description Handle post student registration
   */
  static async handlePostStudentRegistration(req, res) {
    try {
      const studentData = req.body;
      // Parse phone number for default password
      const parsedPhoneNumber = parsePhoneNumber(studentData.phoneNumber);
      const hashedPhoneNumber = hashPassword(parsedPhoneNumber.nationalNumber);
      studentData.email = studentData.email.toLowerCase();

      // Update phone number with hashed value
      studentData.password = hashedPhoneNumber;

      // Create student
      const student = await AuthService.createStudent(studentData);

      const emailPayload = {
        id: student.student_id,
        fullName: studentData.fullName,
        email: studentData.email,
      };

      await emailJob({
        type: EMAIL_TYPES.WELCOME,
        payload: emailPayload,
        userType: USER_TYPES.STUDENT,
      });

      await RedisService.deletePattern(CACHE_KEYS.STUDENT.UNVERIFIED_STUDENTS_PATTERN);

      // System log
      await logAction(
        req,
        SYSTEM_LOG_ACTIONS.REGISTER,
        {
          id: student.student_id,
          userType: USER_TYPES.STUDENT,
        },
        true,
      );

      return APIResponse.success(res, student, 'Registration successful');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Logout
  // ------------------------------------------------------------

  /**
   * Handle post logout
   * @description Handle post logout
   */
  static async handlePostLogout(req, res) {
    try {
      const { userId } = req.user;

      // await AuthService.deleteUserSession(userId);

      res.clearCookie(TOKEN_TYPES.ACCESS);
      res.clearCookie(TOKEN_TYPES.REFRESH);

      return APIResponse.success(res, null, 'Logout successful');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Refresh Token
  // ------------------------------------------------------------

  /**
   * Handle post refresh token
   * @description Handle post refresh token
   */
  static async handlePostRefreshToken(req, res) {
    try {
      const { userId, studentId, userType } = req.user;
      const refreshToken = req.refreshToken;

      // Validate the refresh token against the database
      const isValidSession = await AuthService.validateUserSession(
        userId || studentId,
        refreshToken,
        userType,
      );

      if (!isValidSession) {
        return APIResponse.error(res, 'Invalid or expired session', 401);
      }

      // Get fresh user data
      const userData = await AuthService.getUserById(userId || studentId, userType);

      if (!userData) {
        return APIResponse.error(res, 'User not found', 404);
      }

      // Prepare payload for new tokens
      let payload;

      if (userType === USER_TYPES.STUDENT) {
        payload = {
          id: userData.student_id,
          userId: userData.student_id,
          studentId: userData.student_id,
          name: userData.student_full_name,
          email: userData.student_email,
          userType: USER_TYPES.STUDENT,
          studentCourseId: userData.student_course_id,
          studentBranchId: userData.branch_id,
          studentSemesterId: userData.semester_id,
        };
      } else {
        // Use the denormalized field — kept in sync by the RBAC service
        const refreshedPermissions = userData.permissions ?? [];

        payload = {
          id: userData.user_role_id,
          userId: userData.user_role_id,
          email: userData.user_email,
          userFullName: userData.user_full_name,
          userTypeId: userData.user_type_id,
          userType: USER_TYPES.USER,
          userTypeName: userData.usertypeinfo.user_type_name,
          userName: userData.user_name,
          courseId: userData.course_id,
          branchId: userData.branch_id,
          isFirstYearFaculty: userData.is_first_year_faculty,
          permissions: refreshedPermissions,
        };
      }

      // Generate new tokens
      const newRefreshToken = generateJwtToken(payload, TOKEN_TYPES.REFRESH);
      const newAccessToken = generateJwtToken(payload, TOKEN_TYPES.ACCESS);

      // Update session with new refresh token
      await AuthService.createUserSession(payload.id, newRefreshToken, userType);

      // Set cookies
      res.cookie(TOKEN_TYPES.REFRESH, newRefreshToken, {
        maxAge: config.COOKIE.REFRESH_MAX_AGE,
        httpOnly: true,
        sameSite: config.COOKIE.SAME_SITE,
        secure: config.SECURE_COOKIE,
      });

      res.cookie(TOKEN_TYPES.ACCESS, newAccessToken, {
        maxAge: config.COOKIE.ACCESS_MAX_AGE,
        httpOnly: true,
        sameSite: config.COOKIE.SAME_SITE,
        secure: config.SECURE_COOKIE,
      });

      return APIResponse.success(
        res,
        {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
          user: userData,
        },
        'Token refreshed successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  /**
   * Handle post register fcm token
   * @description Handle post register fcm token
   */
  static async handlePostRegisterFcmToken(req, res) {
    try {
      const { userId, studentId, userType } = req.user;
      const { token, platform = 'web' } = req.body;

      const configPayload = {
        token,
        platform,
      };

      await AuthService.registerFCMToken(userId || studentId, userType, configPayload);

      return APIResponse.success(
        res,
        {
          userId,
          ...configPayload,
        },
        'FCM token registered successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }
}
