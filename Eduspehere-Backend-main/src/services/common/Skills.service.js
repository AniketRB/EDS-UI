import { prisma } from '@/config/app.config.js';
import { PRISMA_ERROR_CODES } from '@/utils/constants/app.constant.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { slugifyString } from '@/utils/helpers/app.helpers.js';

export class SkillsService {
  /**
   * Get all skills
   * @returns {Promise<SkillsInfo[]>}
   */
  static async getAllSkills() {
    try {
      const skills = await prisma.skillsinfo.findMany({
        select: {
          skill_id: true,
          skill_name: true,
          skillcategoryinfo: {
            select: {
              skill_category_id: true,
              skill_category_name: true,
            },
          },
        },
      });
      return skills;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all skill categories
   * @returns {Promise<SkillCategoryInfo[]>}
   */
  static async getAllSkillCategories() {
    try {
      const skillCategories = await prisma.skillcategoryinfo.findMany();
      return skillCategories;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get skills by category
   * @param {number} categoryId
   * @returns {Promise<SkillsInfo[]>}
   */
  static async getSkillsByCategory(categoryId) {
    try {
      const skills = await prisma.skillsinfo.findMany({
        where: {
          skill_category_id: categoryId,
        },
      });
      return skills;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Create skill
   * @param {string} skillName
   * @param {number} skillCategoryId
   * @returns {Promise<SkillsInfo>}
   */
  static async createSkill(skillName, skillCategoryId) {
    try {
      const skill = await prisma.skillsinfo.create({
        data: {
          skill_name: skillName,
          skill_category_id: skillCategoryId,
          skill_slug: slugifyString(skillName),
        },
      });
      return skill;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2002.code) {
        throw new CustomError('Skill already exists', 400);
      }

      if (error.code === PRISMA_ERROR_CODES.P2003.code) {
        throw new CustomError('Skill category not found', 400);
      }

      throw new CustomError(error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Skill Category Methods
  // ------------------------------------------------------------

  /**
   * Create skill category
   * @param {string} categoryName
   * @param {string} categoryDescription
   * @returns {Promise<SkillCategoryInfo>}
   */
  static async createSkillCategory(categoryName, categoryDescription) {
    try {
      const skillCategory = await prisma.skillcategoryinfo.create({
        data: {
          skill_category_name: categoryName,
          skill_category_description: categoryDescription,
        },
      });
      return skillCategory;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
