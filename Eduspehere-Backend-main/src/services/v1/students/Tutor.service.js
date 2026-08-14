import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { PRISMA_ERROR_CODES } from '@/utils/constants/app.constant.js';
import { DataConstant } from '@/utils/constants/data.constant.js';
import { TUTOR_STATUS } from '@/utils/constants/db.constant.js';

export default class TutorService {
  /**
   * Get tutor stats
   * @param {Object} options - Options object
   * @param {boolean} options.isSuperAdmin - Is super admin
   * @param {number} options.courseId - Course ID
   * @param {number} options.branchId - Branch ID
   * @returns {Promise<Object>}
   */
  static async getStats(options) {
    try {
      const { isSuperAdmin, courseId, branchId } = options;
      const stats = await prisma.tutorinfo.findMany({
        select: {
          approval_status: true,
        },
      });
      const total = stats.length;
      const approved = stats.filter((s) => s.approval_status === TUTOR_STATUS.APPROVED).length;
      const pending = stats.filter((s) => s.approval_status === TUTOR_STATUS.PENDING).length;
      const inactive = stats.filter((s) =>
        [TUTOR_STATUS.REJECTED, TUTOR_STATUS.SUSPENDED, TUTOR_STATUS.INACTIVE].includes(
          s.approval_status,
        ),
      ).length;

      return {
        count: total,
        approved,
        pending,
        inactive,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get tutor profile
   * @param {number} studentId
   * @returns {Promise<Object>}
   */
  static async getTutorProfile(studentId) {
    try {
      const tutorProfile = await prisma.tutorinfo.findUnique({
        where: {
          student_id: studentId,
        },
        select: {
          tutor_id: true,
          student_id: true,
          title: true,
          tutor_bio: true,
          avg_rating: true,
          is_available: true,
          approval_status: true,
          approval_date: true,
          remarks: true,
          skills: true,
          attachments: true,
          created_at: true,
          updated_at: true,
          _count: {
            select: {
              ratings: true,
              worksheet: true,
            },
          },
          user: {
            select: {
              user_role_id: true,
              user_full_name: true,
            },
          },
          student: {
            select: {
              ...DataConstant.STUDENT_BASIC_PROFILE_SELECT,
            },
          },
        },
      });
      return tutorProfile;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Apply for tutor
   * @param {Object} student - Student object
   * @param {number} studentId - Student ID
   * @param {string} title - Title
   * @param {string} tutorBio - Tutor bio
   * @param {Array<string>} skills - Skills
   * @returns {Promise<Object>}
   */
  static async applyForTutor(student) {
    try {
      const { studentId, title, tutorBio, skills, attachments } = student;

      const tutorProfile = await prisma.tutorinfo.create({
        data: {
          student_id: studentId,
          title,
          tutor_bio: tutorBio,
          skills: skills.map((s) => s.toLowerCase()),
          attachments,
        },
      });
      return tutorProfile;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2002.code) {
        throw new CustomError('Tutor application already exists!', 400);
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all verified tutors
   * @param {number} studentId - Student ID
   * @param {Object} filter - Filter object
   * @returns {Promise<Array<Object>>}
   */
  static async getAllVerifiedTutors(studentId, filter) {
    try {
      const skills = filter?.skills;
      const skillArray = Array.isArray(skills)
        ? skills.map((s) => s?.toLowerCase())
        : [skills?.toLowerCase()];

      const filtered = skillArray.filter((s) => s !== undefined);

      const tutors = await prisma.tutorinfo.findMany({
        where: {
          student_id: {
            not: studentId,
          },
          ...(filtered.length > 0 && {
            skills: {
              hasSome: filtered,
            },
          }),
          approval_status: TUTOR_STATUS.APPROVED,
        },

        select: {
          tutor_id: true,
          student_id: true,
          title: true,
          tutor_bio: true,
          avg_rating: true,
          is_available: true,
          approval_status: true,
          approval_date: true,
          created_at: true,
          updated_at: true,
          remarks: true,
          skills: true,
          attachments: true,
          user: {
            select: {
              user_role_id: true,
              user_full_name: true,
            },
          },
          ratings: {
            where: {
              student_id: studentId,
            },
            select: {
              rating: true,
            },
            take: 1,
          },
          student: {
            select: {
              ...DataConstant.STUDENT_BASIC_PROFILE_SELECT,
              student_email: true,
              contact_primary_number: true,
            },
          },
          _count: {
            select: {
              ratings: true,
              worksheet: true,
            },
          },
        },
      });
      return tutors;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get tutor reviews
   * @param {number} tutorId - Tutor ID
   * @returns {Promise<Array<Object>>}
   */
  static async getTutorReviews(tutorId) {
    try {
      const reviews = await prisma.tutorratinginfo.findMany({
        where: {
          tutor_id: tutorId,
        },
        select: {
          id: true,
          rating: true,
          review: true,
          created_at: true,
          updated_at: true,
          studentinfo: {
            select: {
              ...DataConstant.STUDENT_BASIC_PROFILE_SELECT,
            },
          },
        },
      });
      return reviews;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get tutor worksheet
   * @param {number} tutorId - Tutor ID
   * @returns {Promise<Array<Object>>}
   */
  static async getTutorWorksheet(tutorId) {
    try {
      const worksheet = await prisma.tutorworksheetinfo.findMany({
        where: {
          tutor_id: tutorId,
        },
        select: {
          id: true,
          title: true,
          attachments: true,
          description: true,
          created_at: true,
          updated_at: true,
          status: true,
          approval_date: true,
          remarks: true,
          user: {
            select: {
              user_role_id: true,
              user_full_name: true,
              user_image_src: true,
            },
          },
        },
      });
      return worksheet;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Post review
   * @param {number} studentId - Student ID
   * @param {Object} options - Options object
   * @param {number} options.tutorId - Tutor ID
   * @param {number} options.rating - Rating
   * @param {string} options.review - Review
   * @returns {Promise<Object>}
   */
  static async postReview(studentId, options) {
    const { tutorId, rating, review } = options;
    let result;

    try {
      // 1. Perform both operations within a single transaction
      await prisma.$transaction(async (prisma) => {
        // 1a. Create the new review
        const newReview = await prisma.tutorratinginfo.create({
          data: {
            studentinfo: {
              connect: {
                student_id: studentId,
              },
            },
            tutor: {
              connect: {
                tutor_id: tutorId,
              },
            },
            rating,
            review,
          },
        });

        // 1b. Calculate the new average rating and update the tutor in the same transaction
        // Use Prisma's aggregation to calculate the new average from all ratings
        const aggregateResult = await prisma.tutorratinginfo.aggregate({
          _avg: {
            rating: true,
          },
          where: {
            tutor_id: tutorId,
          },
        });

        const newAvgRating = aggregateResult._avg.rating;

        // Update the tutor's avg_rating field
        result = await prisma.tutorinfo.update({
          where: {
            tutor_id: tutorId,
          },
          data: {
            avg_rating: newAvgRating,
          },
          select: {
            // Select the newly updated avg_rating to return to the client
            avg_rating: true,
            student_id: true,
          },
        });
      });

      // The 'result' now holds the updated tutor info (with the new avg_rating)
      return result;
    } catch (error) {
      // Handle transaction error
      throw new CustomError(error.message, error.statusCode);
    }
  }

  //--------------------------------------------
  // System User Routes
  //--------------------------------------------

  /**
   * Get all tutors
   * @param {Object} options - Options object
   * @param {boolean} options.isSuperAdmin - Is super admin
   * @param {number} options.courseId - Course ID
   * @param {number} options.branchId - Branch ID
   * @returns {Promise<Array<Object>>}
   */
  static async getAllTutors(options) {
    try {
      const { isSuperAdmin, courseId, branchId } = options;
      const tutors = await prisma.tutorinfo.findMany({
        ...(isSuperAdmin
          ? {}
          : {
              where: {
                student: {
                  ...(courseId !== 0 && { student_course_id: courseId }),
                  ...(branchId !== 0 && { branch_id: branchId }),
                },
              },
            }),
        select: {
          tutor_id: true,
          student_id: true,
          title: true,
          tutor_bio: true,
          avg_rating: true,
          is_available: true,
          approval_status: true,
          approval_date: true,
          created_at: true,
          updated_at: true,
          remarks: true,
          skills: true,
          attachments: true,
          user: {
            select: {
              user_role_id: true,
              user_full_name: true,
            },
          },
          _count: {
            select: {
              ratings: true,
              worksheet: true,
            },
          },
          student: {
            select: {
              ...DataConstant.STUDENT_BASIC_PROFILE_SELECT,
            },
          },
        },
        orderBy: {
          updated_at: 'desc',
        },
      });
      return tutors;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get pending tutors
   * @param {Object} options - Options object
   * @param {boolean} options.isSuperAdmin - Is super admin
   * @param {number} options.courseId - Course ID
   * @param {number} options.branchId - Branch ID
   * @returns {Promise<Array<Object>>}
   */
  static async getPendingTutors(options) {
    try {
      const { isSuperAdmin, courseId, branchId } = options;
      const tutors = await prisma.tutorinfo.findMany({
        where: {
          approval_status: TUTOR_STATUS.PENDING,
          ...(isSuperAdmin
            ? {}
            : {
                student: {
                  ...(courseId !== 0 && { student_course_id: courseId }),
                  ...(branchId !== 0 && { branch_id: branchId }),
                },
              }),
        },
        select: {
          tutor_id: true,
        },
        orderBy: {
          updated_at: 'desc',
        },
      });
      return tutors;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get tutor profile by id
   * @param {number} tutorId - Tutor ID
   * @returns {Promise<Object>}
   */
  static async getTutorProfileById(tutorId) {
    try {
      const tutorProfile = await prisma.tutorinfo.findUnique({
        where: {
          tutor_id: tutorId,
        },
        select: {
          tutor_id: true,
          student_id: true,
          title: true,
          tutor_bio: true,
          avg_rating: true,
          is_available: true,
          approval_status: true,
          approval_date: true,
          remarks: true,
          skills: true,
          attachments: true,
          created_at: true,
          updated_at: true,
          _count: {
            select: {
              ratings: true,
              worksheet: true,
            },
          },
          user: {
            select: {
              user_role_id: true,
              user_full_name: true,
            },
          },
          student: {
            select: {
              ...DataConstant.STUDENT_BASIC_PROFILE_SELECT,
            },
          },
        },
      });
      return tutorProfile;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Take profile action
   * @param {number} tutorId - Tutor ID
   * @param {number} userId - User ID
   * @param {string} action - Action
   * @param {string} remarks - Remarks
   * @returns {Promise<Object>}
   */
  static async takeProfileAction(tutorId, userId, { action, remarks }) {
    try {
      const tutor = await prisma.tutorinfo.update({
        where: {
          tutor_id: tutorId,
        },
        data: {
          approval_status: action,
          remarks,
          user_id: userId,

          // if status is approved, update approval date
          ...(action === TUTOR_STATUS.APPROVED && {
            approval_date: new Date(),
          }),

          // If status is not approved remove approval date
          ...(action !== TUTOR_STATUS.APPROVED && {
            approval_date: null,
          }),
        },
        select: {
          student_id: true,
        },
      });
      return tutor;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2025.code) {
        throw new CustomError('Tutor not found', 404);
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
