import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';

export class QuestionBankService {
  /**
   * Get all stats from question bank
   * @param {*} userId - The user ID
   * @param {*} userTypeName - The user type name
   * @param {*} courseId - The course ID
   * @param {*} branchId - The branch ID
   * @returns
   */
  static async getStats(userId, userTypeName, courseId, branchId) {
    try {
      const isSuperAdmin = userTypeName === USER_TYPES.SUPER_ADMIN;
      const isAdmin = userTypeName === USER_TYPES.ADMIN;
      const isFaculty = userTypeName === USER_TYPES.FACULTY;
      const isDepartment = userTypeName === USER_TYPES.DEPARTMENT;

      /* ---------------- Subjects ---------------- */

      let subjectWhere = {};

      if (isFaculty) {
        const mySubjects = await prisma.facultysubjectmappinginfo.findMany({
          where: { user_role_id: userId },
          select: { subjectsmappinginfo: { select: { subject_id: true } } },
        });
        const subjectIds = mySubjects.map((s) => s.subjectsmappinginfo.subject_id);
        subjectWhere = { subject_id: { in: subjectIds } };
      }

      if (isAdmin || isDepartment) {
        subjectWhere = {
          subjectmappinginfo: {
            some: {
              ...(courseId !== 0 && { course_id: courseId }),
              ...(branchId !== 0 && { branch_id: branchId }),
            },
          },
        };
      }

      // SuperAdmin => no filter

      const subjects = await prisma.subjectsinfo.findMany({
        where: subjectWhere,
        select: { subject_id: true, subject_name: true },
      });

      const subjectIds = subjects.map((s) => s.subject_id);

      /* ---------------- Subject Questions ---------------- */

      let questionWhere = { subject_id: { in: subjectIds } };

      if (isFaculty) {
        questionWhere = {
          AND: [
            { subject_id: { in: subjectIds } },
            {
              OR: [{ user_role_id: userId }, { subject_id: { in: subjectIds } }],
            },
          ],
        };
      }

      const subjectWiseCounts = await prisma.quizquestionsinfo.groupBy({
        by: ['subject_id'],
        where: questionWhere,
        _count: { _all: true },
      });

      const totalSubjectQuestions = subjectWiseCounts.reduce((a, b) => a + b._count._all, 0);

      /* ---------------- General Questions ---------------- */

      let generalWhere = {
        quizquestionmappinginfo: {
          some: { quizroominfo: { is_general: true } },
        },
      };

      if (isFaculty || isDepartment) {
        generalWhere = {
          AND: [
            generalWhere,
            {
              OR: [
                { user_role_id: userId },
                {
                  quizquestionmappinginfo: {
                    some: {
                      quizroominfo: {
                        is_general: true,
                        audiences: {
                          some: {
                            ...(courseId !== 0 && { course_id: courseId }),
                            ...(branchId !== 0 && { branch_id: branchId }),
                          },
                        },
                      },
                    },
                  },
                },
              ],
            },
          ],
        };
      }

      const generalCount = await prisma.quizquestionsinfo.count({ where: generalWhere });

      /* ---------------- Final Response ---------------- */

      return {
        totalSubjects: subjects.length,
        totalSubjectQuestions,
        totalGeneralQuestions: generalCount,
        totalQuestions: totalSubjectQuestions + generalCount,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get all questions from the question bank
   * @param {number} userId - The user ID
   * @param {string} userTypeName - The user type name
   * @param {number} courseId - The course ID
   * @param {number} branchId - The branch ID
   * @returns {Promise<Array>} The questions
   */
  static async getAllQuestions(userId, userTypeName, courseId, branchId) {
    try {
      const isSuperAdmin = userTypeName === USER_TYPES.SUPER_ADMIN;
      const isAdmin = userTypeName === USER_TYPES.ADMIN;
      const isFaculty = userTypeName === USER_TYPES.FACULTY;
      const isDepartment = userTypeName === USER_TYPES.DEPARTMENT;

      let subjectFilter = {};
      let questionFilter = {};

      if (isFaculty || isDepartment) {
        // Fetch assigned subjects
        const mySubjects = await prisma.facultysubjectmappinginfo.findMany({
          where: { user_role_id: userId },
          select: {
            subjectsmappinginfo: {
              select: { subject_id: true },
            },
          },
        });

        const subjectIds = mySubjects.map((s) => s.subjectsmappinginfo.subject_id);

        subjectFilter = {
          OR: [...(subjectIds.length > 0 ? [{ subject_id: { in: subjectIds } }] : [])],
        };

        questionFilter = {
          OR: [
            ...(subjectIds.length > 0 ? [{ subject_id: { in: subjectIds } }] : []),
            { user_role_id: userId },
          ],
        };
      }

      if (isAdmin || isDepartment) {
        subjectFilter = {
          ...(courseId !== 0 || branchId !== 0
            ? {
                subjectmappinginfo: {
                  some: {
                    ...(courseId !== 0 && { course_id: courseId }),
                    ...(branchId !== 0 && { branch_id: branchId }),
                  },
                },
              }
            : {}),
        };
      }

      if (isSuperAdmin) {
        subjectFilter = {};
      }

      console.log(subjectFilter);

      const result = await prisma.subjectsinfo.findMany({
        where: {
          ...subjectFilter,
          quizquestionsinfo: {
            some: isFaculty ? questionFilter : {},
          },
        },
        select: {
          subject_id: true,
          subject_name: true,
          subject_code: true,
          quizquestionsinfo: {
            where: isFaculty ? questionFilter : {},
            select: {
              question_id: true,
              question_text: true,
              question_type: true,
              question_points: true,
              user_role_id: true,
              quizoptionsinfo: {
                select: {
                  option_id: true,
                  option_text: true,
                  is_correct: true,
                },
              },
            },
          },
        },
      });

      return result;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get general questions from the question bank
   * @param {number} userId - The user ID
   * @param {string} userTypeName - The user type name
   * @param {number} courseId - The course ID
   * @param {number} branchId - The branch ID
   * @returns {Promise<Array>} The questions
   */
  static async getGeneralQuestions(userId, userTypeName, courseId, branchId) {
    try {
      const isSuperAdmin = userTypeName === USER_TYPES.SUPER_ADMIN;
      const isAdmin = userTypeName === USER_TYPES.ADMIN;
      const isFaculty = userTypeName === USER_TYPES.FACULTY;
      const isDepartment = userTypeName === USER_TYPES.DEPARTMENT;

      let whereFilter = {
        quizquestionmappinginfo: {
          some: {
            quizroominfo: {
              is_general: true,
            },
          },
        },
      };

      if (isFaculty || isDepartment) {
        whereFilter = {
          AND: [
            whereFilter,
            {
              OR: [
                { user_role_id: userId },
                {
                  quizquestionmappinginfo: {
                    some: {
                      quizroominfo: {
                        is_general: true,
                        audiences: {
                          some: {
                            ...(courseId !== 0 && { course_id: courseId }),
                            ...(branchId !== 0 && { branch_id: branchId }),
                          },
                        },
                      },
                    },
                  },
                },
              ],
            },
          ],
        };
      }

      const result = await prisma.quizquestionsinfo.findMany({
        where: whereFilter,
        select: {
          question_id: true,
          question_text: true,
          question_type: true,
          question_points: true,
          user_role_id: true,
          quizoptionsinfo: {
            select: {
              option_id: true,
              option_text: true,
              is_correct: true,
            },
          },
        },
      });

      return result;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Save questions to the question bank
   * @param {number} userId - The user ID
   * @param {Object} param1 - The question data
   * @param {number} param1.subjectId - The subject ID
   * @param {Array} param1.questions - The questions
   * @returns {Promise<Array>} The created questions
   */
  static async addQuestions(userId, { subjectId, questions }) {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const createdQuestions = [];

        for (const question of questions) {
          // 1. Create the question
          const createdQuestion = await tx.quizquestionsinfo.create({
            data: {
              question_text: question.questionText,
              question_type: question.questionType,
              question_points: question.points,
              user_role_id: userId,
              subject_id: subjectId,
              // Create options if they exist
              quizoptionsinfo: question.questionOptions
                ? {
                    create: question.questionOptions.map((option) => ({
                      option_text: option.optionText,
                      is_correct: option.isCorrect,
                    })),
                  }
                : undefined,
            },
            select: {
              question_id: true,
            },
          });

          createdQuestions.push(createdQuestion);
        }

        return createdQuestions;
      });

      return result;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
