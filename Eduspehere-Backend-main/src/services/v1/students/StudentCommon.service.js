import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class StudentCommonService {
  /**
   * Update growth meter
   * @param {number} rating - Rating
   * @param {string} remark - Remark
   * @param {number} studentId - Student ID
   * @returns {Promise<Object>} - Growth meter
   */
  static async updateGrowthMeter(rating, remark, studentId) {
    try {
      const growthMeter = await prisma.studentinfo.update({
        where: { student_id: studentId },
        data: {
          student_rating: rating,
          rating_remarks: remark,
        },
        select: {
          student_rating: true,
          rating_remarks: true,
        },
      });

      return growthMeter;
    } catch (error) {
      throw new CustomError('Failed to update growth meter');
    }
  }
}
