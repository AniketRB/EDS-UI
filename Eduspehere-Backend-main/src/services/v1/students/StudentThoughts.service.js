import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { PRISMA_ERROR_CODES } from '@/utils/constants/app.constant.js';

export default class StudentThoughtsService {
  /**
   * Get all student thoughts
   * @param {number} studentId - The student ID
   * @returns {Promise<Array>} The student thoughts
   */
  static async getAllStudentThoughts(studentId) {
    try {
      const thoughts = await prisma.studentthoughtsinfo.findMany({
        where: {
          student_id: studentId,
          deleted_at: null,
        },
        select: {
          thought_id: true,
          thought_text: true,
          created_at: true,
          updated_at: true,
          remarks: {
            select: {
              remark_id: true,
              remark_text: true,
              created_at: true,
              user: {
                select: {
                  user_role_id: true,
                  user_full_name: true,
                  user_image_src: true,
                },
              },
            },
            orderBy: {
              created_at: 'asc',
            },
          },
        },
        orderBy: {
          created_at: 'desc',
        },
      });
      return thoughts;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Create a new student thought
   * @param {number} studentId - The student ID
   * @param {string} thoughtText - The thought text
   * @returns {Promise<Object>} The created student thought
   */
  static async createThought(studentId, thoughtText) {
    try {
      const thought = await prisma.studentthoughtsinfo.create({
        data: {
          student_id: studentId,
          thought_text: thoughtText,
        },
      });
      return thought;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Delete a student thought
   * @param {number} studentId - The student ID
   * @param {number} thoughtId - The thought ID
   * @returns {Promise<Object>} The deleted student thought
   */
  static async deleteThought(studentId, thoughtId) {
    try {
      const thought = await prisma.studentthoughtsinfo.update({
        where: {
          student_id: studentId,
          thought_id: thoughtId,
        },
        data: {
          deleted_at: new Date(),
        },
      });
      return thought;
    } catch (error) {
      if (error.code === 'P2025') {
        throw new CustomError('Thought not found', 404);
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  // --------------------------------------------
  // User Accessible Routes
  // --------------------------------------------

  /**
   * Get recent thoughts
   * @param {number} courseId - The course ID
   * @param {number} branchId - The branch ID
   * @param {boolean} isFirstYearFaculty - The first year faculty
   * @param {boolean} isSuperAdmin - The super admin
   * @returns {Promise<Array>} The recent thoughts
   */
  static async getRecentThoughts(courseId, branchId, isFirstYearFaculty, isSuperAdmin) {
    try {
      const thoughts = await prisma.studentthoughtsinfo.findMany({
        where: {
          ...(isSuperAdmin
            ? {}
            : {
                studentinfo: {
                  ...(courseId !== 0 && { student_course_id: courseId }),
                  ...(branchId !== 0 && { branch_id: branchId }),
                  ...(isFirstYearFaculty ? { semester_id: { in: [1, 2] } } : {}),
                },
              }),
        },
        select: {
          thought_id: true,
          thought_text: true,
          created_at: true,
          updated_at: true,
          deleted_at: true,
          is_featured: true,
          featured_at: true,
          studentinfo: {
            select: {
              student_id: true,
              student_full_name: true,
              student_course_id: true,
              branch_id: true,
              semester_id: true,
              profile_picture: true,
            },
          },
          remarks: {
            select: {
              remark_id: true,
              remark_text: true,
              created_at: true,
              user: {
                select: {
                  user_role_id: true,
                  user_full_name: true,
                  user_image_src: true,
                },
              },
            },
            orderBy: {
              created_at: 'asc',
            },
          },
        },
        orderBy: {
          created_at: 'desc',
        },
      });
      return thoughts;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all student thoughts by student ID
   * @param {number} studentId - The student ID
   * @returns {Promise<Array>} The student thoughts
   */
  static async getStudentThoughtsByStudentId(studentId) {
    try {
      const thoughts = await prisma.studentthoughtsinfo.findMany({
        where: {
          student_id: studentId,
        },
        select: {
          thought_id: true,
          thought_text: true,
          created_at: true,
          updated_at: true,
          deleted_at: true,
          remarks: {
            select: {
              remark_id: true,
              remark_text: true,
              created_at: true,
              user: {
                select: {
                  user_role_id: true,
                  user_full_name: true,
                  user_image_src: true,
                },
              },
            },
            orderBy: {
              created_at: 'asc',
            },
          },
        },
        orderBy: {
          created_at: 'desc',
        },
      });
      return thoughts;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Toggle the featured flag on a thought. When marking featured, records the
   * acting user and timestamp; when unmarking, clears both so the audit trail
   * only ever reflects the current featured state.
   * @param {number} thoughtId - The thought to update
   * @param {number} userId - The acting user (admin)
   * @param {boolean} isFeatured - New featured state
   * @returns {Promise<Object>} The updated thought (id + featured fields)
   */
  static async setFeaturedStatus(thoughtId, userId, isFeatured) {
    try {
      const thought = await prisma.studentthoughtsinfo.update({
        where: { thought_id: thoughtId, deleted_at: null },
        data: {
          is_featured: isFeatured,
          featured_at: isFeatured ? new Date() : null,
          featured_by: isFeatured ? userId : null,
        },
        select: {
          thought_id: true,
          thought_text: true,
          student_id: true,
          is_featured: true,
          featured_at: true,
          featured_by: true,
          studentinfo: {
            select: { student_full_name: true },
          },
        },
      });
      return thought;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2025.code) {
        throw new CustomError('Thought not found', 404);
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Create a new remark
   * @param {number} userId - The user ID
   * @param {number} thoughtId - The thought ID
   * @param {string} remarkText - The remark text
   * @returns {Promise<Object>} The created remark
   */
  static async createRemark(userId, thoughtId, remarkText) {
    try {
      const remark = await prisma.thoughtremarksinfo.create({
        data: {
          remark_text: remarkText,
          studentthoughtsinfo: {
            connect: {
              thought_id: thoughtId,
            },
          },
          user: {
            connect: {
              user_role_id: userId,
            },
          },
        },
      });
      return remark;
    } catch (error) {
      if (error.code === 'P2025') {
        throw new CustomError("Student's Thought not found", 404);
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
