import { prisma } from '@/config/app.config.js';
import { PRISMA_ERROR_CODES } from '@/utils/constants/app.constant.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class StudentSkillsService {
  /**
   * Get skills grouped by category for a student
   * @param {number} studentId
   * @returns {Promise<any[]>}
   */
  static async getMySkills(studentId) {
    try {
      const studentSkills = await prisma.studentskillsinfo.findMany({
        where: {
          student_id: studentId,
        },
        select: {
          student_skill_id: true,
          student_skill_level: true,
          skill_acquired_date: true,
          updated_at: true,
          skillsinfo: {
            select: {
              skill_id: true,
              skill_name: true,
              skillcategoryinfo: {
                select: {
                  skill_category_name: true,
                  skill_category_description: true,
                },
              },
            },
          },
        },
      });

      // ✅ Group by category manually
      const grouped = studentSkills.reduce((acc, item) => {
        const category = item.skillsinfo.skillcategoryinfo.skill_category_name;

        if (!acc[category]) {
          acc[category] = {
            skill_category_name: item.skillsinfo.skillcategoryinfo.skill_category_name,
            skill_category_description:
              item.skillsinfo.skillcategoryinfo.skill_category_description,
            skills: [],
          };
        }

        acc[category].skills.push({
          skill_id: item.skillsinfo.skill_id,
          skill_name: item.skillsinfo.skill_name,
          student_skill_id: item.student_skill_id,
          student_skill_level: item.student_skill_level,
          skill_acquired_date: item.skill_acquired_date,
          updated_at: item.updated_at,
        });

        return acc;
      }, {});

      return Object.values(grouped);
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Get all skills by category
   * @param {number} categoryId
   * @param {number} studentId
   * @returns {Promise<SkillsInfo[]>}
   */
  static async getMySkillsByCategory(categoryId, studentId) {
    try {
      const skills = await prisma.studentskillsinfo.findMany({
        where: {
          skillsinfo: {
            skill_category_id: categoryId,
          },
          student_id: studentId,
        },
        select: {
          skillsinfo: {
            select: {
              skill_id: true,
              skill_name: true,
              skillcategoryinfo: {
                select: {
                  skill_category_name: true,
                },
              },
              created_at: true,
              updated_at: true,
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
   * Add skill
   * @param {number} skillId
   * @param {number} level
   * @param {number} studentId
   * @returns {Promise<SkillsInfo>}
   */
  static async addSkill(skillId, level, studentId) {
    try {
      const skill = await prisma.studentskillsinfo.create({
        data: {
          skill_id: skillId,
          student_id: studentId,
          student_skill_level: level,
        },
      });
      return skill;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2002.code) {
        throw new CustomError('Skill already exists', PRISMA_ERROR_CODES.P2002.status);
      }

      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Update skill
   * @param {number} skillId
   * @param {number} level
   * @param {number} studentId
   * @returns {Promise<SkillsInfo>}
   */
  static async updateSkill(skillId, level, studentId) {
    try {
      const skill = await prisma.studentskillsinfo.update({
        where: {
          student_skill_id: skillId,
          student_id: studentId,
        },
        data: {
          student_skill_level: level,
        },
      });
      return skill;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2025.code) {
        throw new CustomError('Skill not found', PRISMA_ERROR_CODES.P2025.status);
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Remove skill
   * @param {number} skillId
   * @param {number} studentId
   * @returns {Promise<SkillsInfo>}
   */
  static async removeSkill(skillId, studentId) {
    try {
      const skill = await prisma.studentskillsinfo.deleteMany({
        where: {
          student_skill_id: skillId,
          student_id: studentId,
        },
      });

      if (skill.count === 0) {
        throw new CustomError('Skill not found', PRISMA_ERROR_CODES.P2025.status);
      }

      return skill;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
