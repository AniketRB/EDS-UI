import config, { prisma } from '@/config/app.config.js';
import { PRISMA_ERROR_CODES, USER_TYPES } from '@/utils/constants/app.constant.js';
import { comparePassword, hashPassword } from '@/utils/helpers/app.helpers.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { sendCustomTelegramMessage, sendErrorTelegramMessage } from '../core/notifier.service.js';

export class AuthService {
  // ------------------------------------------------------------
  // System User Onboarding
  // ------------------------------------------------------------

  /**
   * Validate a system user
   * @param {string} email - The email of the user
   * @param {string} password - The password of the user
   * @returns {Promise<SystemUsersInfo>} The validated system user
   */
  static async validateSystemUser(email, password) {
    try {
      const user = await prisma.userrolesinfo.findUnique({
        where: {
          user_email: email,
        },
        select: {
          user_role_id: true,
          user_full_name: true,
          user_email: true,
          course_id: true,
          branch_id: true,
          user_password: true,
          is_first_year_faculty: true,
          user_image_src: true,
          fcm_token: true,
          usertypeinfo: {
            select: {
              user_type_name: true,
            },
          },
          permissions: true,
          user_name: true,
          user_phone_number: true,
          user_address: true,
          user_dob: true,
          user_type_id: true,
          created_at: true,
          updated_at: true,
        },
      });

      if (!user) {
        throw new CustomError('User does not exist', 404);
      }

      const isPasswordValid = await comparePassword(password, user.user_password);

      if (!isPasswordValid) {
        throw new CustomError('Invalid password', 401);
      }

      delete user.user_password;

      return user;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Create a system user
   * @param {Object} userData - The user data with the following properties: { email: string, password: string, fullName: string, userTypeId: number, courseId: number, branchId: number, isFirstYearFaculty: boolean }
   * @param {number} currentUserId - The id of the current user
   * @returns {Promise<SystemUsersInfo>} The created system user
   */
  static async createSystemUser(userData, currentUserId) {
    try {
      const hashedPassword = hashPassword(userData.password);

      const user = await prisma.userrolesinfo.create({
        data: {
          user_email: userData.email,
          user_password: hashedPassword,
          user_full_name: userData.fullName,
          usertypeinfo: {
            connect: {
              user_type_id: userData.userTypeId,
            },
          },
          courseinfo: {
            connect: {
              course_id: userData.courseId,
            },
          },
          branchinfo: {
            connect: {
              branch_id: userData.branchId,
            },
          },
          is_first_year_faculty: userData.isFirstYearFaculty,
          modifier_user_id: currentUserId,
        },
      });

      delete user.user_password;

      return user;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2002.code) {
        if (error.meta.target.includes('user_email')) {
          throw new CustomError('Email already exists', 400);
        }
      }

      if (error.code === PRISMA_ERROR_CODES.P2025.code) {
        throw new CustomError('User type does not exist', 400);
      }

      throw new CustomError(`Error creating system user: ${error.message}`);
    }
  }

  // ------------------------------------------------------------
  // Update Reset Token
  // ------------------------------------------------------------

  /**
   * Update reset token
   * @param {string} email - The email of the user
   * @param {string} resetToken - The reset token of the user
   * @returns {Promise<ParentsInfo>} The updated user
   */
  static async authUpdateResetToken(email, resetToken, userType = USER_TYPES.USER) {
    try {
      const tableName = userType === USER_TYPES.USER ? 'userrolesinfo' : 'studentinfo';
      const emailField = userType === USER_TYPES.USER ? 'user_email' : 'student_email';
      const fullNameField = userType === USER_TYPES.USER ? 'user_full_name' : 'student_full_name';

      if (userType === USER_TYPES.STUDENT) {
        const student = await prisma.studentinfo.findUnique({
          where: {
            student_email: email,
          },
          select: {
            is_student_verified: true,
            is_student_alumni: true,
          },
        });

        if (!student) {
          throw new CustomError('Student Profile does not exist', 404);
        }

        if (!student.is_student_verified) {
          throw new CustomError(
            'Profile Verification Pending! Kindly wait for the verification to be completed. Then you can reset your password.',
            400,
          );
        }

        if (student.is_student_alumni) {
          throw new CustomError('You are an alumni. You cannot reset your password.', 400);
        }
      }

      const updatedUser = await prisma[tableName].update({
        where: {
          [emailField]: email,
        },
        data: {
          reset_token: resetToken,
          reset_expiry: new Date(Date.now() + 60 * 60 * 1000),
        },
        select: {
          [emailField]: true,
          [fullNameField]: true,
        },
      });

      if (!updatedUser) {
        throw new CustomError('Failed to update reset token', 400);
      }

      return {
        userEmail: updatedUser[emailField],
        userFullName: updatedUser[fullNameField],
      };
    } catch (error) {
      if (error.code === 'P2025') {
        throw new CustomError('Email does not exist', 404);
      }

      throw new CustomError(error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Update User Password
  // ------------------------------------------------------------

  /**
   * Update user password
   * @param {string} email - The email of the user
   * @param {string} password - The password of the user
   * @param {string} userType - The user type of the user
   * @returns {Promise<ParentsInfo>} The updated user
   */
  static async authUpdateUserPassword(email, password, userType = USER_TYPES.USER) {
    try {
      const hashedPassword = hashPassword(password);

      let updatedUser;
      if (userType === USER_TYPES.USER) {
        updatedUser = await prisma.userrolesinfo.update({
          where: {
            user_email: email,
          },
          data: {
            user_password: hashedPassword,
            reset_token: null,
            reset_expiry: null,
          },
          select: {
            user_role_id: true,
          },
        });
      } else {
        updatedUser = await prisma.studentinfo.update({
          where: {
            student_email: email,
          },
          data: {
            student_password: hashedPassword,
            reset_token: null,
            reset_expiry: null,
          },
          select: {
            student_id: true,
          },
        });
      }

      if (!updatedUser) {
        throw new CustomError('Failed to update password', 400);
      }

      return updatedUser;
    } catch (error) {
      if (error.code === 'P2025') {
        throw new CustomError('Email does not exist', 404);
      }

      throw new CustomError(`Error updating password: ${error.message}`, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Check if email exists
  // ------------------------------------------------------------

  /**
   * Check if email exists
   * @param {string} email - The email of the user
   * @param {string} userType - The user type of the user
   * @returns {Promise<ParentsInfo>} The user if email exists
   */
  static async authCheckIfEmailExists(email, userType = USER_TYPES.USER) {
    try {
      let user;
      if (userType === USER_TYPES.USER) {
        user = await prisma.userrolesinfo.findUnique({
          where: { user_email: email },
          select: {
            user_role_id: true,
            user_full_name: true,
            user_email: true,
            reset_token: true,
            reset_expiry: true,
          },
        });
      } else {
        user = await prisma.studentinfo.findUnique({
          where: { student_email: email },
          select: {
            student_id: true,
            student_full_name: true,
            student_email: true,
            reset_token: true,
            reset_expiry: true,
          },
        });
      }

      if (!user) {
        throw new CustomError('Email does not exist', 404);
      }

      return user;
    } catch (error) {
      throw new CustomError(`Error checking if email exists: ${error.message}`, error.statusCode);
    }
  }

  static async createUserSession(userId, refreshToken, userType = USER_TYPES.STUDENT) {
    try {
      const expiresAt = new Date(Date.now() + config.COOKIE.REFRESH_MAX_AGE);
      if (userType === USER_TYPES.STUDENT) {
        const student = await prisma.studentLoginSessionInfo.upsert({
          where: { student_id: userId },
          update: {
            session_token: refreshToken,
            expires_at: expiresAt,
          },
          create: {
            student_id: userId,
            session_token: refreshToken,
            expires_at: expiresAt,
          },
        });

        return student;
      } else if (userType === USER_TYPES.USER) {
        const systemUser = await prisma.systemUserSessionInfo.upsert({
          where: { user_id: userId },
          update: {
            session_token: refreshToken,
            expires_at: expiresAt,
          },
          create: {
            user_id: userId,
            session_token: refreshToken,
            expires_at: expiresAt,
          },
        });
        return systemUser;
      }
    } catch (error) {
      throw new CustomError(`Error creating user session: ${error.message}`, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Validate Student
  // ------------------------------------------------------------

  /**
   * Validate student
   * @param {string} email - The email of the student
   * @param {string} password - The password of the student
   * @returns {Promise<StudentInfo>} The validated student
   */
  static async validateStudent(email, password) {
    try {
      const student = await prisma.studentinfo.findUnique({
        where: { student_email: email },
        select: {
          student_id: true,
          is_student_verified: true,
          is_student_alumni: true,
          student_full_name: true,
          student_email: true,
          student_course_id: true,
          profile_picture: true,
          branch_id: true,
          semester_id: true,
          student_password: true,
          contact_primary_number: true,
        },
      });

      if (!student) {
        throw new CustomError('Student Profile does not exist', 404);
      }

      if (!student.is_student_verified) {
        throw new CustomError('Profile Verification Pending!');
      }

      if (student.is_student_alumni) {
        throw new CustomError('You are an alumni. You cannot login.', 400);
      }

      // This means the password is the default password

      const isPasswordValid = await comparePassword(password, student.student_password);
      if (!isPasswordValid) {
        throw new CustomError('Invalid password', 400);
      }

      delete student.student_password;

      return student;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Create Student
  // ------------------------------------------------------------

  /**
   * Create student
   * @param {Object} studentData - The student data
   * @returns {Promise<StudentInfo>} The created student
   */
  static async createStudent(studentData) {
    try {
      const student = await prisma.studentinfo.create({
        data: {
          student_full_name: studentData.fullName,
          student_father_name: studentData.fatherName,
          student_mother_name: studentData.motherName,
          student_date_of_birth: studentData.dob,
          student_gender: studentData.gender,
          student_email: studentData.email,

          student_password: studentData.password,

          contact_primary_number: studentData.phoneNumber,
          contact_secondary_number: studentData.alternatePhoneNumber,
          contact_address: studentData.address,
          cityinfo: {
            connect: {
              city_id: studentData.cityId,
            },
          },
          contact_email: studentData.email,

          student_career_type: studentData.carrerType,
          student_career_aspiration: studentData.careerGoal,
          student_about: studentData.studentAbout,

          courseinfo: {
            connect: {
              course_id: studentData.programId,
            },
          },
          branchinfo: {
            connect: {
              branch_id: studentData.branchId,
            },
          },
          semesterinfo: {
            connect: {
              semester_id: studentData.semesterId,
            },
          },
          course_admission_year: studentData.admissionYear.toString(),
        },
        select: {
          student_id: true,
          student_full_name: true,
          student_email: true,
        },
      });

      return student;
    } catch (error) {
      await sendCustomTelegramMessage({
        message: 'Error creating student',
        body: {
          studentData,
          error,
        },
      });
      if (error.code === PRISMA_ERROR_CODES.P2002.code) {
        if (error.meta.target.includes('student_email')) {
          throw new CustomError(
            'This email address is already registered with a student account. Please log in with your existing account. If you have forgotten your password, use the "Forgot Password" option to reset it.',
            409,
          );
        } else if (error.meta.target.includes('contact_primary_number')) {
          throw new CustomError(
            'This phone number is already linked to another student account. If this is your number, please log in to that account. If you have forgotten your password, use the "Forgot Password" option to reset it. Otherwise, try signing up with a different phone number.',
            409,
          );
        }
      }

      throw new CustomError(error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Validate Session
  // ------------------------------------------------------------

  /**
   * Validate user session by checking refresh token in database
   * @param {string} userId - The user ID
   * @param {string} refreshToken - The refresh token
   * @param {string} userType - The user type
   * @returns {Promise<boolean>} Whether the session is valid
   */
  static async validateUserSession(userId, refreshToken, userType = USER_TYPES.STUDENT) {
    try {
      let session;

      if (userType === USER_TYPES.STUDENT) {
        session = await prisma.studentLoginSessionInfo.findUnique({
          where: { student_id: userId },
          select: {
            session_token: true,
            expires_at: true,
          },
        });
      } else if (userType === USER_TYPES.USER) {
        session = await prisma.systemUserSessionInfo.findUnique({
          where: { user_id: userId },
          select: {
            session_token: true,
            expires_at: true,
          },
        });
      }

      if (!session || session.session_token !== refreshToken) {
        return false;
      }

      // Check if session has expired
      if (new Date() > new Date(session.expires_at)) {
        return false;
      }

      return true;
    } catch (error) {
      throw new CustomError(`Error validating session: ${error.message}`, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Delete User Session
  // ------------------------------------------------------------

  /**
   * Delete user session
   * @param {string} userId - The user ID
   * @param {string} userType - The user type
   */
  static async deleteUserSession(userId, userType = USER_TYPES.STUDENT) {
    try {
      if (userType === USER_TYPES.STUDENT) {
        await prisma.studentLoginSessionInfo.delete({
          where: { student_id: userId },
        });
      } else if (userType === USER_TYPES.USER) {
        await prisma.systemUserSessionInfo.delete({
          where: { user_id: userId },
        });
      }
    } catch (error) {
      // If record doesn't exist, that's fine
      if (error.code !== 'P2025') {
        throw new CustomError(`Error deleting session: ${error.message}`, error.statusCode);
      }
    }
  }

  // ------------------------------------------------------------
  // Get User Data
  // ------------------------------------------------------------

  /**
   * Get user data by ID
   * @param {string} userId - The user ID
   * @param {string} userType - The user type
   * @returns {Promise<Object>} The user data
   */
  static async getUserById(userId, userType = USER_TYPES.STUDENT) {
    try {
      if (userType === USER_TYPES.STUDENT) {
        const student = await prisma.studentinfo.findUnique({
          where: { student_id: userId },
          select: {
            student_id: true,
            student_full_name: true,
            student_email: true,
            student_course_id: true,
            branch_id: true,
            semester_id: true,
            contact_primary_number: true,
            profile_picture: true,
          },
        });

        if (!student) {
          throw new CustomError('Student not found', 404);
        }

        return student;
      } else if (userType === USER_TYPES.USER) {
        const user = await prisma.userrolesinfo.findUnique({
          where: { user_role_id: userId },
          select: {
            user_role_id: true,
            user_full_name: true,
            user_email: true,
            course_id: true,
            branch_id: true,
            is_first_year_faculty: true,
            user_image_src: true,
            fcm_token: true,
            usertypeinfo: {
              select: {
                user_type_name: true,
              },
            },
            permissions: true,
            user_name: true,
            user_phone_number: true,
            user_address: true,
            user_dob: true,
            user_type_id: true,
            created_at: true,
            updated_at: true,
          },
        });

        if (!user) {
          throw new CustomError('User not found', 404);
        }

        return user;
      }
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Register FCM token
   * @param {string} userId - The user ID
   * @param {string} userType - The user type
   * @param {string} token - The FCM token
   * @returns {Promise<Object>} The updated user
   */
  static async registerFCMToken(userId, userType, { token, platform = 'web' }) {
    try {
      let updatedUser;

      if (userType === USER_TYPES.STUDENT) {
        updatedUser = await prisma.studentinfo.update({
          where: { student_id: userId },
          data: {
            subscription_token: token,
            metadata: {
              token,
              platform,
            },
          },
        });
      } else if (userType === USER_TYPES.USER) {
        updatedUser = await prisma.userrolesinfo.update({
          where: { user_role_id: userId },
          data: {
            fcm_token: token,
          },
        });
      }

      if (!updatedUser) {
        throw new CustomError('Failed to update FCM token', 400);
      }

      return updatedUser;
    } catch (error) {
      if (error.code === 'P2025') {
        throw new CustomError('User not found', 404);
      }

      throw new CustomError(`Error updating FCM token: ${error.message}`, error.statusCode);
    }
  }
}
