import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { PRISMA_ERROR_CODES } from '@/utils/constants/app.constant.js';

export class GrowthMeterService {
  /**
   * Get Student Timeline
   * @param {number} studentId - Student ID
   * @returns {Promise<Object>} - Student timeline
   */
  static async getTimeline(studentId) {
    try {
      const timeline = await prisma.growthmetertimeline.findMany({
        where: { student_id: studentId },
        select: {
          meter_id: true,
          student_id: true,
          user: {
            select: {
              user_role_id: true,
              user_full_name: true,
              user_image_src: true,
            },
          },
          value: true,
          remarks: true,
          created_at: true,
          updated_at: true,
        },
        orderBy: {
          created_at: 'desc',
        },
      });
      return timeline;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Post Student Growth Meter
   * @param {number} studentId - Student ID
   * @param {number} value - Growth meter value
   * @param {string} remarks - Growth meter remarks
   * @param {number} userid - User ID
   * @returns {Promise<Object>} - Student growth meter
   */
  static async postStudentGrowthMeter(studentId, growthMeter, remarks, userid) {
    try {
      const timeline = await prisma.growthmetertimeline.create({
        data: {
          student: {
            connect: { student_id: studentId },
          },
          value: growthMeter,
          remarks,
          user: {
            connect: { user_role_id: userid },
          },
        },
        // Class triple is selected too so the caller can bust the matching
        // class-scoped Campus Wall leaderboard cache without an extra query.
        select: {
          student: {
            select: {
              student_full_name: true,
              subscription_token: true,
              student_course_id: true,
              branch_id: true,
              semester_id: true,
            },
          },
        },
      });
      return timeline;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Put Student Growth Meter
   * @param {number} studentId - Student ID
   * @param {number} value - Growth meter value
   * @param {string} remarks - Growth meter remarks
   * @param {number} userid - User ID
   * @returns {Promise<Object>} - Student growth meter
   */
  static async putStudentGrowthMeter(meterId, studentId, growthMeter, remarks, userid) {
    try {
      const timeline = await prisma.growthmetertimeline.update({
        where: { meter_id: meterId, student_id: studentId },
        data: {
          student: {
            connect: { student_id: studentId },
          },
          value: growthMeter,
          remarks,
          user: {
            connect: { user_role_id: userid },
          },
        },
        select: {
          student: {
            select: {
              student_full_name: true,
              subscription_token: true,
              student_course_id: true,
              branch_id: true,
              semester_id: true,
            },
          },
        },
      });
      return timeline;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Delete Student Growth Meter
   * @param {number} studentId - Student ID
   * @param {number} meterId - Growth meter ID
   * @returns {Promise<Object>} - Student growth meter
   */
  static async deleteStudentGrowthMeter(studentId, meterId) {
    try {
      const timeline = await prisma.growthmetertimeline.delete({
        where: { meter_id: meterId, student_id: studentId },
        // Class triple included so the caller can bust the class leaderboard
        // cache for the student whose entry was removed.
        select: {
          meter_id: true,
          student: {
            select: {
              student_course_id: true,
              branch_id: true,
              semester_id: true,
            },
          },
        },
      });
      return timeline;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2025.code) {
        throw new CustomError('Growth meter not found', 404);
      }

      throw new CustomError(error.message, error.statusCode);
    }
  }
}
