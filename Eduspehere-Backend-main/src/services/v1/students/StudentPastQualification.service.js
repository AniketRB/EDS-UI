import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { PRISMA_ERROR_CODES } from '@/utils/constants/app.constant.js';
import { DataConstant } from '@/utils/constants/data.constant.js';

export class StudentPastQualificationService {
  /**
   * Get all past qualifications
   * @param {number} studentId
   * @returns {Promise<Object>}
   */
  static async getAllPastQualifications(studentId) {
    try {
      const pastQualifications = await prisma.pastqualificationinfo.findMany({
        where: { student_id: studentId },
        select: {
          ...DataConstant.STUDENT_PAST_QUALIFICATION_PROFILE_SELECT.pastqualificationinfo.select,
        },
      });

      return pastQualifications;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Add past qualification
   * @param {Object} options
   * @param {number} options.studentId
   * @param {number} options.qualificationTypeId
   * @param {string} options.schoolName
   * @param {number} options.percentage
   * @param {number} options.passingYear
   * @param {string} options.gradeType
   * @returns {Promise<Object>}
   */
  static async addPastQualification(options) {
    try {
      const { studentId, qualificationTypeId, schoolName, percentage, passingYear, gradeType } =
        options;

      const pastQualification = await prisma.pastqualificationinfo.create({
        data: {
          student_id: studentId,
          qualification_id: qualificationTypeId,
          past_qualification_school_name: schoolName,
          past_qualification_percentage: percentage,
          passing_year: passingYear,
          grade_type: gradeType,
        },
      });

      return pastQualification;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2002.code) {
        throw new CustomError('Past qualification already exists', PRISMA_ERROR_CODES.P2002.status);
      }

      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Update past qualification
   * @param {Object} options
   * @param {number} options.pastQualificationId
   * @param {number} options.qualificationTypeId
   * @param {string} options.schoolName
   * @param {number} options.percentage
   * @param {number} options.passingYear
   * @param {string} options.gradeType
   * @returns {Promise<Object>}
   */
  static async updatePastQualification(options) {
    try {
      const {
        pastQualificationId,
        qualificationTypeId,
        schoolName,
        percentage,
        passingYear,
        studentId,
        gradeType,
      } = options;

      const pastQualification = await prisma.pastqualificationinfo.update({
        where: {
          past_qualification_id: pastQualificationId,
          student_id: studentId,
        },
        data: {
          qualification_id: qualificationTypeId,
          past_qualification_school_name: schoolName,
          past_qualification_percentage: percentage,
          passing_year: passingYear,
          grade_type: gradeType,
        },
      });

      return pastQualification;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2002.code) {
        throw new CustomError('Past qualification already exists', PRISMA_ERROR_CODES.P2002.status);
      }

      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Delete past qualification
   * @param {Object} options
   * @param {number} options.pastQualificationId
   * @param {number} options.studentId
   * @returns {Promise<Object>}
   */
  static async deletePastQualification(options) {
    try {
      const { pastQualificationId, studentId } = options;

      const pastQualification = await prisma.pastqualificationinfo.deleteMany({
        where: {
          past_qualification_id: pastQualificationId,
          student_id: studentId,
        },
      });

      if (pastQualification.count === 0) {
        throw new CustomError('Past qualification not found', 404);
      }

      return true;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
