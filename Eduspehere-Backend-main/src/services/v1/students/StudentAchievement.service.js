import { prisma } from '@/config/app.config.js';
import { AwsS3Service } from '@/services/core/AwsS3.service.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { ACHIEVEMENT_IMAGE_FOLDER, PRISMA_ERROR_CODES } from '@/utils/constants/app.constant.js';

export class StudentAchievementService {
  /**
   * Get all achievements by student id
   * @param {number} studentId
   * @returns {Promise<AchievementInfo[]>}
   */
  static async getAllAchievements(studentId) {
    try {
      const achievements = await prisma.studentachievementinfo.findMany({
        where: {
          student_id: studentId,
        },
        select: {
          student_achievement_id: true,
          student_achievement_title: true,
          student_achievement_description: true,
          student_achievement_issuing_organization: true,
          student_achievement_start_date: true,
          student_achievement_end_date: true,
          student_achievement_certificate_image_src: true,
          created_at: true,
          updated_at: true,
          achievementcategoryinfo: {
            select: {
              achievement_category_id: true,
              achievement_category_name: true,
            },
          },
        },
      });
      return achievements;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Add achievement
   * @param {Object} options - Add achievement options
   * @param {number} options.categoryId - Category ID
   * @param {number} options.studentId - Student ID
   * @param {string} options.title - Title
   * @param {string} options.description - Description
   * @param {string} options.issuingAuthority - Issuing authority
   * @param {string} options.startDate - Start date
   * @param {string} options.endDate - End date
   * @param {string} options.url - Achievement image url
   * @returns {Promise<AchievementInfo>}
   */
  static async addAchievement(options) {
    try {
      const {
        categoryId,
        studentId,
        title,
        description,
        issuingAuthority,
        startDate,
        endDate,
        url,
      } = options;

      const achievement = await prisma.studentachievementinfo.create({
        data: {
          achievementcategoryinfo: {
            connect: {
              achievement_category_id: categoryId,
            },
          },
          studentinfo: {
            connect: {
              student_id: studentId,
            },
          },
          student_achievement_title: title,
          student_achievement_description: description,
          student_achievement_issuing_organization: issuingAuthority,
          student_achievement_start_date: startDate,
          student_achievement_end_date: endDate,
          student_achievement_certificate_image_src: url,
        },
      });
      return achievement;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Update achievement
   * @param {Object} options - Update achievement options
   * @param {number} options.achievementId - Achievement ID
   * @param {number} options.categoryId - Category ID
   * @param {number} options.studentId - Student ID
   * @param {string} options.title - Title
   * @param {string} options.description - Description
   * @param {string} options.issuingAuthority - Issuing authority
   * @param {string} options.startDate - Start date
   * @param {string} options.endDate - End date
   * @returns {Promise<AchievementInfo>}
   */
  static async updateAchievement(options) {
    try {
      const {
        achievementId,
        categoryId,
        studentId,
        title,
        description,
        issuingAuthority,
        startDate,
        endDate,
      } = options;

      const achievement = await prisma.studentachievementinfo.update({
        where: { student_achievement_id: achievementId, student_id: studentId },
        data: {
          achievementcategoryinfo: {
            connect: {
              achievement_category_id: categoryId,
            },
          },
          studentinfo: {
            connect: {
              student_id: studentId,
            },
          },
          student_achievement_title: title,
          student_achievement_description: description,
          student_achievement_issuing_organization: issuingAuthority,
          student_achievement_start_date: startDate,
          student_achievement_end_date: endDate,
        },
      });
      return achievement;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2025.code) {
        throw new CustomError('Achievement not found', 404);
      }

      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Remove achievement
   * @param {Object} options - Remove achievement options
   * @param {number} options.achievementId - Achievement ID
   * @param {number} options.studentId - Student ID
   * @returns {Promise<AchievementInfo>}
   */
  static async removeAchievement(options) {
    try {
      const { achievementId, studentId } = options;

      const achievement = await prisma.studentachievementinfo.findUnique({
        where: { student_achievement_id: achievementId, student_id: studentId },
      });

      if (!achievement) {
        throw new CustomError('Achievement not found', 404);
      }

      // Delete the image
      if (achievement.student_achievement_certificate_image_src) {
        await AwsS3Service.deleteFileFromS3(
          achievement.student_achievement_certificate_image_src,
          ACHIEVEMENT_IMAGE_FOLDER,
        );
      }

      const deletedAchievement = await prisma.studentachievementinfo.delete({
        where: { student_achievement_id: achievementId, student_id: studentId },
      });
      return deletedAchievement;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2025.code) {
        throw new CustomError('Achievement not found', 404);
      }

      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Update achievement image
   * @param {Object} options - Update achievement image options
   * @param {number} options.achievementId - Achievement ID
   * @param {string} options.url - Achievement image url
   * @returns {Promise<AchievementInfo>}
   */
  static async updateImage(options) {
    try {
      const { achievementId, url } = options;

      const existingAchievement = await prisma.studentachievementinfo.findUnique({
        where: { student_achievement_id: achievementId },
      });

      if (!existingAchievement) {
        throw new CustomError('Achievement not found', 404);
      }

      if (existingAchievement.student_achievement_certificate_image_src) {
        await AwsS3Service.deleteFileFromS3(
          existingAchievement.student_achievement_certificate_image_src,
          ACHIEVEMENT_IMAGE_FOLDER,
        );
      }

      const achievement = await prisma.studentachievementinfo.update({
        where: { student_achievement_id: achievementId },
        data: { student_achievement_certificate_image_src: url },
      });
      return achievement;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2025.code) {
        throw new CustomError('Achievement not found', 404);
      }

      throw new CustomError(error.message, error.statusCode);
    }
  }
}
