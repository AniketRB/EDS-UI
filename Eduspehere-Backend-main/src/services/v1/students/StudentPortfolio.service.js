import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { generateRandomString } from '@/utils/helpers/app.helpers.js';

export class StudentPortfolioService {
  /**
   * Get portfolio settings for a student.
   * Creates a default row (with a generated slug) if none exists yet.
   */
  static async getSettings(studentId) {
    try {
      let settings = await prisma.studentportfolioinfo.findUnique({
        where: { student_id: studentId },
      });

      if (!settings) {
        settings = await prisma.studentportfolioinfo.create({
          data: {
            student_id: studentId,
            portfolio_slug: generateRandomString(),
          },
        });
      }

      return settings;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Upsert portfolio settings for a student.
   * If custom_slug is being set, ensure it's unique.
   */
  static async updateSettings(studentId, data) {
    try {
      // Check custom_slug uniqueness (exclude own row)
      if (data.custom_slug) {
        const slug = data.custom_slug
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, '');
        if (!slug) throw new CustomError('Invalid custom slug', 400);

        const conflict = await prisma.studentportfolioinfo.findFirst({
          where: {
            custom_slug: slug,
            NOT: { student_id: studentId },
          },
        });
        if (conflict) throw new CustomError('That custom URL is already taken', 409);
        data.custom_slug = slug;
      }

      const settings = await prisma.studentportfolioinfo.upsert({
        where: { student_id: studentId },
        update: data,
        create: {
          student_id: studentId,
          portfolio_slug: generateRandomString(),
          ...data,
        },
      });

      return settings;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }
}
