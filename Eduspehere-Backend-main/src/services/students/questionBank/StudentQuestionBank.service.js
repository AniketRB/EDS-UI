import { PrismaClient } from '@prisma/client';
import { AppError } from '@/utils/AppError.js';
import { HTTP_STATUS_CODES } from '@/utils/constants/app.constant.js';

const prisma = new PrismaClient();

export class StudentQuestionBankService {
  /**
   * Submit a new question for review
   */
  static async contributeQuestion(studentId, questionData) {
    try {
      // Check if student exists and get their academic details
      const student = await prisma.studentinfo.findUnique({
        where: { student_id: studentId },
        include: {
          courseinfo: true,
          branchinfo: true,
          semesterinfo: true,
        },
      });

      if (!student) {
        throw new AppError('Student not found', HTTP_STATUS_CODES.NOT_FOUND);
      }

      // Verify the subject exists and belongs to student's academic context
      const subject = await prisma.subjectsinfo.findFirst({
        where: {
          subject_id: questionData.subject_id,
          course_id: student.student_course_id,
          branch_id: student.branch_id,
          semester_id: student.semester_id,
        },
      });

      if (!subject) {
        throw new AppError(
          'Subject not found or not available for your course/branch/semester',
          HTTP_STATUS_CODES.BAD_REQUEST,
        );
      }

      // Create the question submission
      const submittedQuestion = await prisma.studentsubmittedquestionsinfo.create({
        data: {
          question_text: questionData.question_text,
          question_image_src: questionData.question_image_src || null,
          question_options: questionData.question_options,
          correct_option: questionData.correct_option,
          subject_id: questionData.subject_id,
          student_id: studentId,
          question_tags: questionData.question_tags || [],
          is_reviewed: false,
          user_role_id: null, // Will be set when faculty reviews
          faculty_remark: null,
        },
        include: {
          subjectsinfo: {
            select: {
              subject_name: true,
              subject_code: true,
            },
          },
          studentinfo: {
            select: {
              student_full_name: true,
              student_email: true,
            },
          },
        },
      });

      return {
        student_question_id: submittedQuestion.student_question_id,
        question_text: submittedQuestion.question_text,
        subject: {
          subject_id: submittedQuestion.subject_id,
          subject_name: submittedQuestion.subjectsinfo.subject_name,
          subject_code: submittedQuestion.subjectsinfo.subject_code,
        },
        question_tags: submittedQuestion.question_tags,
        submitted_at: submittedQuestion.created_at,
        status: 'pending_review',
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        'Failed to submit question for review',
        HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR,
        error.message,
      );
    }
  }

  /**
   * Get student's submitted questions with filters
   */
  static async getStudentContributions(studentId, filters) {
    try {
      const { page, limit, subject_id, is_reviewed, search } = filters;
      const skip = (page - 1) * limit;

      const whereCondition = {
        student_id: studentId,
        ...(subject_id && { subject_id }),
        ...(typeof is_reviewed === 'boolean' && { is_reviewed }),
        ...(search && {
          OR: [
            { question_text: { contains: search, mode: 'insensitive' } },
            { question_tags: { has: search } },
          ],
        }),
      };

      const [questions, totalCount] = await Promise.all([
        prisma.studentsubmittedquestionsinfo.findMany({
          where: whereCondition,
          include: {
            subjectsinfo: {
              select: {
                subject_name: true,
                subject_code: true,
              },
            },
            userrolesinfo: {
              select: {
                user_full_name: true,
              },
            },
          },
          orderBy: { created_at: 'desc' },
          skip,
          take: limit,
        }),
        prisma.studentsubmittedquestionsinfo.count({
          where: whereCondition,
        }),
      ]);

      const formattedQuestions = questions.map((question) => ({
        student_question_id: question.student_question_id,
        question_text: question.question_text,
        question_image_src: question.question_image_src,
        question_options: question.question_options,
        correct_option: question.correct_option,
        subject: {
          subject_id: question.subject_id,
          subject_name: question.subjectsinfo.subject_name,
          subject_code: question.subjectsinfo.subject_code,
        },
        question_tags: question.question_tags,
        is_reviewed: question.is_reviewed,
        reviewer_name: question.userrolesinfo?.user_full_name || null,
        faculty_remark: question.faculty_remark,
        submitted_at: question.created_at,
        status: question.is_reviewed ? 'reviewed' : 'pending_review',
      }));

      return {
        questions: formattedQuestions,
        pagination: {
          page,
          limit,
          total: totalCount,
          pages: Math.ceil(totalCount / limit),
        },
      };
    } catch (error) {
      throw new AppError(
        'Failed to retrieve student contributions',
        HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR,
        error.message,
      );
    }
  }

  /**
   * Get a specific contribution by ID
   */
  static async getContributionById(studentId, questionId) {
    try {
      const question = await prisma.studentsubmittedquestionsinfo.findFirst({
        where: {
          student_question_id: questionId,
          student_id: studentId,
        },
        include: {
          subjectsinfo: {
            select: {
              subject_name: true,
              subject_code: true,
            },
          },
          userrolesinfo: {
            select: {
              user_full_name: true,
            },
          },
        },
      });

      if (!question) {
        throw new AppError('Question not found', HTTP_STATUS_CODES.NOT_FOUND);
      }

      return {
        student_question_id: question.student_question_id,
        question_text: question.question_text,
        question_image_src: question.question_image_src,
        question_options: question.question_options,
        correct_option: question.correct_option,
        subject: {
          subject_id: question.subject_id,
          subject_name: question.subjectsinfo.subject_name,
          subject_code: question.subjectsinfo.subject_code,
        },
        question_tags: question.question_tags,
        is_reviewed: question.is_reviewed,
        reviewer_name: question.userrolesinfo?.user_full_name || null,
        faculty_remark: question.faculty_remark,
        submitted_at: question.created_at,
        status: question.is_reviewed ? 'reviewed' : 'pending_review',
        can_edit: !question.is_reviewed,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        'Failed to retrieve question contribution',
        HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR,
        error.message,
      );
    }
  }

  /**
   * Update a contribution (only if not reviewed)
   */
  static async updateContribution(studentId, questionId, updateData) {
    try {
      // Check if question exists and is not reviewed
      const existingQuestion = await prisma.studentsubmittedquestionsinfo.findFirst({
        where: {
          student_question_id: questionId,
          student_id: studentId,
          is_reviewed: false,
        },
      });

      if (!existingQuestion) {
        throw new AppError(
          'Question not found or has already been reviewed',
          HTTP_STATUS_CODES.BAD_REQUEST,
        );
      }

      // If subject_id is being updated, verify it
      if (updateData.subject_id && updateData.subject_id !== existingQuestion.subject_id) {
        const student = await prisma.studentinfo.findUnique({
          where: { student_id: studentId },
        });

        const subject = await prisma.subjectsinfo.findFirst({
          where: {
            subject_id: updateData.subject_id,
            course_id: student.student_course_id,
            branch_id: student.branch_id,
            semester_id: student.semester_id,
          },
        });

        if (!subject) {
          throw new AppError(
            'Subject not found or not available for your course/branch/semester',
            HTTP_STATUS_CODES.BAD_REQUEST,
          );
        }
      }

      const updatedQuestion = await prisma.studentsubmittedquestionsinfo.update({
        where: { student_question_id: questionId },
        data: {
          ...(updateData.question_text && { question_text: updateData.question_text }),
          ...(updateData.question_image_src !== undefined && {
            question_image_src: updateData.question_image_src,
          }),
          ...(updateData.question_options && { question_options: updateData.question_options }),
          ...(updateData.correct_option && { correct_option: updateData.correct_option }),
          ...(updateData.subject_id && { subject_id: updateData.subject_id }),
          ...(updateData.question_tags !== undefined && {
            question_tags: updateData.question_tags,
          }),
        },
        include: {
          subjectsinfo: {
            select: {
              subject_name: true,
              subject_code: true,
            },
          },
        },
      });

      return {
        student_question_id: updatedQuestion.student_question_id,
        question_text: updatedQuestion.question_text,
        subject: {
          subject_id: updatedQuestion.subject_id,
          subject_name: updatedQuestion.subjectsinfo.subject_name,
          subject_code: updatedQuestion.subjectsinfo.subject_code,
        },
        question_tags: updatedQuestion.question_tags,
        updated_at: updatedQuestion.created_at,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        'Failed to update question contribution',
        HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR,
        error.message,
      );
    }
  }

  /**
   * Delete a contribution (only if not reviewed)
   */
  static async deleteContribution(studentId, questionId) {
    try {
      const question = await prisma.studentsubmittedquestionsinfo.findFirst({
        where: {
          student_question_id: questionId,
          student_id: studentId,
          is_reviewed: false,
        },
      });

      if (!question) {
        throw new AppError(
          'Question not found or has already been reviewed',
          HTTP_STATUS_CODES.BAD_REQUEST,
        );
      }

      await prisma.studentsubmittedquestionsinfo.delete({
        where: { student_question_id: questionId },
      });

      return { deleted: true };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        'Failed to delete question contribution',
        HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR,
        error.message,
      );
    }
  }

  /**
   * Get subjects available for question submission based on student's academic context
   */
  static async getAvailableSubjects(studentId) {
    try {
      const student = await prisma.studentinfo.findUnique({
        where: { student_id: studentId },
      });

      if (!student) {
        throw new AppError('Student not found', HTTP_STATUS_CODES.NOT_FOUND);
      }

      const subjects = await prisma.subjectsinfo.findMany({
        where: {
          course_id: student.student_course_id,
          branch_id: student.branch_id,
          semester_id: student.semester_id,
        },
        select: {
          subject_id: true,
          subject_name: true,
          subject_code: true,
        },
        orderBy: { subject_name: 'asc' },
      });

      return subjects;
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        'Failed to retrieve available subjects',
        HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR,
        error.message,
      );
    }
  }

  /**
   * Get contribution statistics for student
   */
  static async getContributionStats(studentId) {
    try {
      const [totalContributions, reviewedContributions, pendingContributions, subjectWiseStats] =
        await Promise.all([
          // Total contributions
          prisma.studentsubmittedquestionsinfo.count({
            where: { student_id: studentId },
          }),

          // Reviewed contributions
          prisma.studentsubmittedquestionsinfo.count({
            where: {
              student_id: studentId,
              is_reviewed: true,
            },
          }),

          // Pending contributions
          prisma.studentsubmittedquestionsinfo.count({
            where: {
              student_id: studentId,
              is_reviewed: false,
            },
          }),

          // Subject-wise breakdown
          prisma.studentsubmittedquestionsinfo.groupBy({
            by: ['subject_id'],
            where: { student_id: studentId },
            _count: {
              student_question_id: true,
            },
          }),
        ]);

      // Get subject names for the breakdown
      const subjectIds = subjectWiseStats.map((stat) => stat.subject_id);
      const subjects = await prisma.subjectsinfo.findMany({
        where: { subject_id: { in: subjectIds } },
        select: {
          subject_id: true,
          subject_name: true,
          subject_code: true,
        },
      });

      const subjectMap = subjects.reduce((acc, subject) => {
        acc[subject.subject_id] = subject;
        return acc;
      }, {});

      const subjectBreakdown = subjectWiseStats.map((stat) => ({
        subject: subjectMap[stat.subject_id],
        count: stat._count.student_question_id,
      }));

      return {
        total_contributions: totalContributions,
        reviewed_contributions: reviewedContributions,
        pending_contributions: pendingContributions,
        review_rate:
          totalContributions > 0
            ? Math.round((reviewedContributions / totalContributions) * 100)
            : 0,
        subject_breakdown: subjectBreakdown,
      };
    } catch (error) {
      throw new AppError(
        'Failed to retrieve contribution statistics',
        HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR,
        error.message,
      );
    }
  }

  /**
   * Get approved questions by subject (for reference)
   */
  static async getApprovedQuestionsBySubject(subjectId, filters) {
    try {
      const { page, limit, search } = filters;
      const skip = (page - 1) * limit;

      const whereCondition = {
        subject_id: subjectId,
        is_reviewed: true,
        ...(search && {
          OR: [
            { question_text: { contains: search, mode: 'insensitive' } },
            { question_tags: { has: search } },
          ],
        }),
      };

      const [questions, totalCount] = await Promise.all([
        prisma.studentsubmittedquestionsinfo.findMany({
          where: whereCondition,
          select: {
            student_question_id: true,
            question_text: true,
            question_tags: true,
            created_at: true,
            studentinfo: {
              select: {
                student_full_name: true,
              },
            },
          },
          orderBy: { created_at: 'desc' },
          skip,
          take: limit,
        }),
        prisma.studentsubmittedquestionsinfo.count({
          where: whereCondition,
        }),
      ]);

      const formattedQuestions = questions.map((question) => ({
        student_question_id: question.student_question_id,
        question_text: question.question_text,
        question_tags: question.question_tags,
        contributor_name: question.studentinfo.student_full_name,
        submitted_at: question.created_at,
      }));

      return {
        questions: formattedQuestions,
        pagination: {
          page,
          limit,
          total: totalCount,
          pages: Math.ceil(totalCount / limit),
        },
      };
    } catch (error) {
      throw new AppError(
        'Failed to retrieve approved questions',
        HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR,
        error.message,
      );
    }
  }
}
