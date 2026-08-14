import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { StudentSkillsService } from '@/services/v1/students/StudentSkills.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class StudentSkillsController {
  /**
   * Get my skills
   * Route: /api/v1/student/skills/get-my-skills
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   * @returns {Promise<Object>} - Response object
   */
  static async getMySkills(req, res) {
    try {
      const studentId = req.user.studentId || req.query.studentId || 0;
      const skills = await StudentSkillsService.getMySkills(parseInt(studentId));
      return APIResponse.success(res, skills, 'Skills fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all skills by category
   * Route: /api/v1/student/skills/get-all-skills-by-category/:categoryId
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   * @returns {Promise<Object>} - Response object
   */
  static async getMySkillsByCategory(req, res) {
    try {
      const { categoryId } = req.params;
      const studentId = req.user.studentId || req.query.studentId || 0;
      const skills = await StudentSkillsService.getMySkillsByCategory(categoryId, studentId);
      return APIResponse.success(res, skills, 'Skills fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Add skill
   * Route: /api/v1/student/skills/add-skill
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   * @returns {Promise<Object>} - Response object
   */
  static async addSkill(req, res) {
    try {
      const { skillId, level } = req.body;
      const studentId = req.user.studentId || req.query.studentId || 0;
      const skill = await StudentSkillsService.addSkill(skillId, level, studentId);
      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_PORTFOLIO_OVERVIEW(studentId));
      return APIResponse.success(res, skill, 'Skill added successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Update skill
   * Route: /api/v1/student/skills/update-skill
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   * @returns {Promise<Object>} - Response object
   */
  static async updateSkill(req, res) {
    try {
      const { skillId, level } = req.body;
      const studentId = req.user.studentId || req.query.studentId || 0;
      const skill = await StudentSkillsService.updateSkill(skillId, level, studentId);
      return APIResponse.success(res, skill, 'Skill updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Remove skill
   * Route: /api/v1/student/skills/remove-skill
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   * @returns {Promise<Object>} - Response object
   */
  static async removeSkill(req, res) {
    try {
      const { skillId } = req.body;
      const studentId = req.user.studentId || req.query.studentId || 0;
      const skill = await StudentSkillsService.removeSkill(skillId, studentId);
      await RedisService.del(CACHE_KEYS.PROFILE.STUDENT_PORTFOLIO_OVERVIEW(studentId));
      return APIResponse.success(res, skill, 'Skill removed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
