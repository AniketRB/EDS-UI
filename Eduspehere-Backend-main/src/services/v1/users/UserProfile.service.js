import { prisma } from '@/config/app.config.js';
import { AwsS3Service } from '@/services/core/AwsS3.service.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class UserProfileService {
  /**
   * @description Get all users
   * @param {boolean} isSuperAdmin
   * @param {number} courseId
   * @param {number} branchId
   * @returns {Object}
   */
  static async getAllUsers(user, isSuperAdmin, role = 0) {
    try {
      const users = await prisma.userrolesinfo.findMany({
        where: {
          ...(!isSuperAdmin
            ? {
                ...(user.courseId !== 0 && { course_id: user.courseId }),
                ...(user.branchId !== 0 && { branch_id: user.branchId }),
              }
            : {}),
          ...(role != 0 ? { user_type_id: parseInt(role) } : {}),
        },
        select: {
          user_role_id: true,
          user_full_name: true,
          user_email: true,
          user_phone_number: true,
          user_address: true,
          user_image_src: true,
          user_type_id: true,
          is_first_year_faculty: true,
          course_id: true,
          branch_id: true,
          usertypeinfo: {
            select: {
              user_type_name: true,
            },
          },
          created_at: true,
          updated_at: true,
        },
        orderBy: {
          user_role_id: 'asc',
        },
      });

      users.map((user) => {
        user.user_type_name = user.usertypeinfo.user_type_name;
      });

      return users;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Get all users basic information
   * @param {boolean} isSuperAdmin
   * @param {number} courseId
   * @param {number} branchId
   * @returns {Object}
   */
  static async getAllUsersBasic(user, isSuperAdmin) {
    try {
      const users = await prisma.userrolesinfo.findMany({
        where: {
          ...(!isSuperAdmin
            ? {
                ...(user.courseId !== 0 && { course_id: user.courseId }),
                ...(user.branchId !== 0 && { branch_id: user.branchId }),
              }
            : {}),
        },
        select: {
          user_role_id: true,
          user_full_name: true,
          user_name: true,
        },
        orderBy: {
          user_role_id: 'asc',
        },
      });

      return users;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Get user profile by ID with all related information
   * @param {number} userId
   * @returns {Object}
   */
  static async getUserProfileById(userId) {
    try {
      const userProfile = await prisma.userrolesinfo.findUnique({
        where: { user_role_id: userId },
        select: {
          user_role_id: true,
          user_full_name: true,
          user_name: true,
          user_email: true,
          user_phone_number: true,
          user_address: true,
          user_dob: true,
          user_image_src: true,
          user_type_id: true,
          course_id: true,
          branch_id: true,
          is_first_year_faculty: true,
          modifier_user_id: true,
          created_at: true,
          updated_at: true,

          // User type information
          usertypeinfo: {
            select: {
              user_type_id: true,
              user_type_name: true,
              created_at: true,
            },
          },

          // User permissions
          rolepermissionmappinginfo: {
            select: {
              permission_id: true,
              permissionsinfo: {
                select: {
                  permission_id: true,
                  permission_name: true,
                  permission_slug: true,
                  permission_description: true,
                },
              },
            },
          },

          // Notifications sent by this user
          notificationacknowledgementinfo: {
            select: {
              notification_id: true,
              notification_title: true,
              notification_description: true,
              created_at: true,
            },
            orderBy: {
              created_at: 'desc',
            },
            take: 10, // Get last 10 notifications
          },

          // Subject mappings (for faculty)
          facultysubjectmappinginfo: {
            select: {
              subject_mapping_id: true,
              subjectsmappinginfo: {
                select: {
                  mapping_id: true,
                  courseinfo: {
                    select: {
                      course_name: true,
                    },
                  },
                  branchinfo: {
                    select: {
                      branch_name: true,
                    },
                  },
                  semesterinfo: {
                    select: {
                      semester_name: true,
                    },
                  },
                  subjectinfo: {
                    select: {
                      subject_name: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!userProfile) {
        throw new CustomError('User profile not found', 404);
      }

      // Get activity data (recent logins, quiz attempts, etc.)
      const recentActivity = await this.getUserRecentActivity(userId);

      // Transform permissions data for easier consumption
      const permissions = userProfile.rolepermissionmappinginfo.map((rpm) => ({
        permission_id: rpm.permissionsinfo.permission_id,
        permission_name: rpm.permissionsinfo.permission_name,
        permission_slug: rpm.permissionsinfo.permission_slug,
        permission_description: rpm.permissionsinfo.permission_description,
      }));

      // Transform subject mappings for faculty
      const subjectMappings = userProfile.facultysubjectmappinginfo.map((fsm) => ({
        mapping_id: fsm.subjectsmappinginfo.mapping_id,
        course_name: fsm.subjectsmappinginfo.courseinfo?.course_name,
        branch_name: fsm.subjectsmappinginfo.branchinfo?.branch_name,
        semester_name: fsm.subjectsmappinginfo.semesterinfo?.semester_name,
        subject_name: fsm.subjectsmappinginfo.subjectinfo?.subject_name,
      }));

      return {
        ...userProfile,
        permissions,
        subjectMappings,
        recentActivity,
        rolepermissionmappinginfo: undefined, // Remove raw permissions data
        facultysubjectmappinginfo: undefined, // Remove raw subject mappings
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * @description Get user recent activity
   * @param {number} userId
   * @returns {Object}
   */
  static async getUserRecentActivity(userId) {
    try {
      // Get recent login sessions
      const recentSessions = await prisma.systemUserSessionInfo.findFirst({
        where: { user_id: userId },
        select: {
          session_id: true,
          updated_at: true,
          expires_at: true,
        },
        orderBy: {
          updated_at: 'desc',
        },
      });

      // Get recent quiz activities
      const recentQuizActivities = await prisma.quizroominfo.findMany({
        where: { creator_id: userId },
        select: {
          quiz_id: true,
          quiz_title: true,
          quiz_description: true,
          scheduled_at: true,
          access_code: true,
          time_limit: true,
          created_at: true,
        },
        orderBy: {
          created_at: 'desc',
        },
        take: 5,
      });

      return {
        recentSessions,
        recentQuizActivities,
        totalSessions: recentSessions.length,
        lastLoginTime: recentSessions[0]?.updated_at || null,
      };
    } catch (error) {
      // Return empty activity if there's an error
      return {
        recentSessions: [],
        recentQuizActivities: [],
        totalSessions: 0,
        lastLoginTime: null,
      };
    }
  }

  /**
   * @description Update user profile
   * @param {number} userId
   * @param {Object} data
   * @returns {Object}
   */
  static async updateUserProfile(userId, data) {
    try {
      const { fullName, userName, address, phoneNumber, dob } = data;
      const userProfile = await prisma.userrolesinfo.update({
        where: { user_role_id: userId },
        data: {
          user_full_name: fullName,
          user_name: userName,
          user_address: address,
          user_phone_number: phoneNumber,
          user_dob: dob,
        },
        select: {
          user_role_id: true,
          user_full_name: true,
          user_name: true,
          user_address: true,
          user_phone_number: true,
          user_dob: true,
        },
      });

      return userProfile;
    } catch (error) {
      if (error.code === 'P2002') {
        if (error.meta?.target?.includes('user_name')) {
          throw new CustomError('User name already exists', 400);
        }
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Update user type
   * @param {number} userId
   * @param {Object} data - The data to update the user type
   * @param {number} data.userTypeId - The id of the user type
   * @returns {Object}
   */
  static async updateUserType(userId, data) {
    try {
      const { userTypeId } = data;

      const userProfile = await prisma.userrolesinfo.update({
        where: { user_role_id: userId },
        data: { user_type_id: userTypeId },
      });

      return userProfile;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * @description Update academic permission
   * @param {number} userId
   * @param {Object} data
   * @returns {Object}
   */
  static async updateAcademicPermission(userId, data) {
    try {
      const { isFirstYearFaculty, courseId, branchId } = data;
      const userProfile = await prisma.userrolesinfo.updateMany({
        where: { user_role_id: userId },
        data: {
          is_first_year_faculty: isFirstYearFaculty,
          course_id: courseId,
          branch_id: branchId,
        },
      });

      if (userProfile.count === 0) {
        throw new CustomError('User profile not found', 404);
      }

      return userProfile;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Update user profile image
   * @param {number} userId
   * @param {string} fileUrl
   * @returns {Object}
   */
  static async updateUserProfileImage(userId, fileUrl) {
    try {
      // Delete the old image from the database
      const oldUserProfile = await prisma.userrolesinfo.findUnique({
        where: { user_role_id: userId },
        select: { user_image_src: true },
      });

      if (oldUserProfile.user_image_src) {
        await AwsS3Service.deleteFileFromS3(oldUserProfile.user_image_src);
      }

      // Update the new image
      const userProfile = await prisma.userrolesinfo.updateMany({
        where: { user_role_id: userId },
        data: { user_image_src: fileUrl },
      });

      if (userProfile.count === 0) {
        throw new CustomError('User profile not found', 404);
      }

      return userProfile;
    } catch (error) {
      await AwsS3Service.deleteFileFromS3(fileUrl);
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Get my assigned subjects
   * @param {number} userId
   * @returns {Object}
   */
  static async getMyAssignedSubjects(userId) {
    try {
      const subjects = await prisma.facultysubjectmappinginfo.findMany({
        where: { user_role_id: userId },
        select: {
          subjectsmappinginfo: {
            select: {
              subjectinfo: {
                select: {
                  subject_id: true,
                  subject_code: true,
                  subject_name: true,
                },
              },
              course_id: true,
              branch_id: true,
              semester_id: true,
              mapping_id: true,
            },
          },
        },
      });

      const formattedSubjects = subjects.map((subject) => ({
        ...subject.subjectsmappinginfo.subjectinfo,
        mapping_id: subject.subjectsmappinginfo.mapping_id,
        course_id: subject.subjectsmappinginfo.course_id,
        branch_id: subject.subjectsmappinginfo.branch_id,
        semester_id: subject.subjectsmappinginfo.semester_id,
      }));

      return formattedSubjects;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Get user token
   * @param {number} userId
   * @returns {Object}
   */
  static async getUserToken(userId) {
    try {
      const user = await prisma.userrolesinfo.findUnique({
        where: { user_role_id: userId },
        select: { fcm_token: true },
      });

      if (!user) {
        throw new CustomError('User not found', 404);
      }

      return user.fcm_token;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
