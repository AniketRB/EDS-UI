import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { PRISMA_ERROR_CODES } from '@/utils/constants/app.constant.js';

export class SubjectsService {
  /**
   * Get all subjects
   * @param {boolean} isBypassAllowed - Whether to bypass permissions
   * @param {number} courseId - Course ID
   * @param {number} branchId - Branch ID
   * @param {number} semesterId - Semester ID
   * @param {number} page - Page number
   * @param {number} limit - Number of subjects per page
   * @param {string} search - Search query
   * @returns {Promise<Object>} - Array of subjects and pagination object
   */
  static async getAllSubjects(page = 1, limit = 1000, search = '') {
    try {
      const skip = (page - 1) * limit;

      const where = {};

      if (search) {
        where.OR = [
          { subject_name: { contains: search, mode: 'insensitive' } },
          { subject_code: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [subjects, total] = await Promise.all([
        prisma.subjectsinfo.findMany({
          where,
          select: {
            subject_id: true,
            subject_name: true,
            subject_code: true,
            subject_min_marks: true,
            subject_max_marks: true,
            isfy: true,
            subject_type: true,
            subjectmappinginfo: {
              select: {
                mapping_id: true,
                course_id: true,
                branch_id: true,
                semester_id: true,
              },
            },
          },
          skip,
          take: limit,
          orderBy: { created_at: 'desc' },
        }),
        prisma.subjectsinfo.count({ where }),
      ]);

      return {
        subjects,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all mapped subjects
   * @returns {Promise<Array<Object>>} - Array of mapped subjects
   */
  static async getAllMappedSubjects() {
    try {
      const subjects = await prisma.subjectsinfo.findMany({
        where: {
          // Also fetch first year subjects
          OR: [
            {
              subjectmappinginfo: {
                some: {},
              },
            },
            {
              isfy: true,
            },
          ],
        },
        select: {
          subject_id: true,
          subject_name: true,
          subject_code: true,
          isfy: true,
          subject_type: true,
          subjectmappinginfo: {
            select: {
              mapping_id: true,
              course_id: true,
              branch_id: true,
              semester_id: true,
            },
          },
        },
      });

      return subjects;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get subject by ID
   * @param {number} subjectId - Subject ID
   * @returns {Promise<Object>} - Subject object
   */
  static async getSubjectById(subjectId) {
    try {
      const subject = await prisma.subjectsinfo.findUnique({
        where: { subject_id: parseInt(subjectId) },
        include: {
          courseinfo: {
            select: { course_id: true, course_name: true },
          },
          branchinfo: {
            select: { branch_id: true, branch_name: true },
          },
          semesterinfo: {
            select: { semester_id: true, semester_name: true },
          },
          facultysubjectmappinginfo: {
            include: {
              userrolesinfo: {
                select: { user_role_id: true, user_full_name: true },
              },
            },
          },
          _count: {
            select: {
              quizroominfo: true,
              examresultsinfo: true,
              studentsubmittedquestionsinfo: true,
            },
          },
        },
      });

      if (!subject) {
        throw new CustomError('Subject not found', 404);
      }

      return subject;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @param {Object} subjectData - The subject data to create
   * @param {string} subjectData.subject_name - The name of the subject
   * @param {string} subjectData.subject_code - The code of the subject
   * @param {number} subjectData.subject_min_marks - The minimum marks for the subject
   * @param {number} subjectData.subject_max_marks - The maximum marks for the subject
   * @param {boolean} subjectData.isfy - Whether the subject belongs to first year or not
   * @param {string} subjectData.subject_type - The type of the subject (e.g., Theory, Practical)
   */
  static async createSubject(subjectData) {
    try {
      const {
        subject_name,
        subject_code,
        subject_min_marks,
        subject_max_marks,
        isfy,
        subject_type,
      } = subjectData;

      const existingSubject = await prisma.subjectsinfo.findFirst({
        where: {
          OR: [{ subject_name }, { subject_code }],
        },
      });

      if (existingSubject) {
        throw new CustomError('Subject with this name or code already exists', 409);
      }

      const subject = await prisma.subjectsinfo.create({
        data: {
          subject_name,
          subject_code: subject_code.toUpperCase(),
          subject_min_marks: parseInt(subject_min_marks),
          subject_max_marks: parseInt(subject_max_marks),
          isfy: isfy || false,
          subject_type,
        },
      });

      return subject;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2002.code) {
        throw new CustomError(
          'Subject with this name and code already exists in the semester',
          409,
        );
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @param {number} subjectId - The ID of the subject to update
   * @param {Object} updateData - The subject data to update
   * @param {string} updateData.subject_name - The name of the subject
   * @param {string} updateData.subject_code - The code of the subject
   * @param {number} updateData.subject_min_marks - The minimum marks for the subject
   * @param {number} updateData.subject_max_marks - The maximum marks for the subject
   * @param {boolean} updateData.isfy - Whether the subject belongs to first year or not
   * @param {string} updateData.subject_type - The type of the subject (e.g., Theory, Practical)
   */
  static async updateSubject(subjectId, updateData) {
    try {
      const existingSubject = await prisma.subjectsinfo.findFirst({
        where: {
          OR: [
            { subject_code: updateData.subject_code.toUpperCase() },
            { subject_name: updateData.subject_name },
          ],
          NOT: { subject_id: parseInt(subjectId) },
        },
      });

      if (existingSubject) {
        throw new CustomError('Subject detail conflicts with another subject', 409);
      }

      const subject = await prisma.subjectsinfo.update({
        where: { subject_id: parseInt(subjectId) },
        data: {
          subject_name: updateData.subject_name,
          subject_code: updateData.subject_code.toUpperCase(),
          subject_min_marks: parseInt(updateData.subject_min_marks),
          subject_max_marks: parseInt(updateData.subject_max_marks),
          isfy: updateData.isfy || false,
          subject_type: updateData.subject_type,
        },
      });

      return subject;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2002.code) {
        throw new CustomError(
          'Subject with this name and code already exists in the semester',
          409,
        );
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  static async deleteSubject(subjectId) {
    try {
      const subject = await prisma.subjectsinfo.findUnique({
        where: { subject_id: parseInt(subjectId) },
        include: {
          _count: {
            select: {
              examresultsinfo: true,
              quizroominfo: true,
              studentsubmittedquestionsinfo: true,
            },
          },
        },
      });

      if (!subject) {
        throw new CustomError('Subject not found', 404);
      }

      const totalRelatedData =
        subject._count.examresultsinfo +
        subject._count.quizroominfo +
        subject._count.studentsubmittedquestionsinfo;

      if (totalRelatedData > 0) {
        throw new CustomError(
          'Cannot delete subject with existing exam results, quizzes, or student submissions',
          409,
        );
      }

      await prisma.subjectsinfo.delete({
        where: { subject_id: parseInt(subjectId) },
      });

      return { message: 'Subject deleted successfully' };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  static async getSubjectsByCourse(courseId, branchId, semesterId) {
    try {
      const subjects = await prisma.subjectsinfo.findMany({
        where: {
          course_id: parseInt(courseId),
          branch_id: parseInt(branchId),
          semester_id: parseInt(semesterId),
        },
        include: {
          courseinfo: {
            select: { course_id: true, course_name: true },
          },
          branchinfo: {
            select: { branch_id: true, branch_name: true },
          },
          semesterinfo: {
            select: { semester_id: true, semester_name: true },
          },
        },
        orderBy: { subject_name: 'asc' },
      });

      return subjects;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Assign subject to course
   * @param {number} subjectId - Subject ID
   * @param {number} courseId - Course ID
   * @param {number} branchId - Branch ID
   * @param {number} semesterId - Semester ID
   * @returns {Promise<Object>} - Subject mapping object
   */
  static async assignSubjectToCourse(subjectId, courseId, branchId, semesterId) {
    try {
      const subject = await prisma.subjectsinfo.findUnique({
        where: { subject_id: parseInt(subjectId) },
      });

      if (!subject) {
        throw new CustomError('Subject not found', 404);
      }

      const subjectMapping = await prisma.subjectmappinginfo.create({
        data: {
          subject_id: parseInt(subjectId),
          course_id: parseInt(courseId),
          branch_id: parseInt(branchId),
          semester_id: parseInt(semesterId),
        },
      });

      return subjectMapping;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2002.code) {
        throw new CustomError('Subject already assigned to course', 409);
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Edit subject mapping
   * @param {number} mappingId - Subject mapping ID
   * @param {number} courseId - Course ID
   * @param {number} branchId - Branch ID
   * @param {number} semesterId - Semester ID
   * @returns {Promise<Object>} - Subject mapping object
   */
  static async editSubjectMapping(mappingId, courseId, branchId, semesterId) {
    try {
      const subjectMapping = await prisma.subjectmappinginfo.update({
        where: { mapping_id: parseInt(mappingId) },
        data: {
          course_id: parseInt(courseId),
          branch_id: parseInt(branchId),
          semester_id: parseInt(semesterId),
        },
      });

      return subjectMapping;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
