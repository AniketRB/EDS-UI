import { APIResponse } from '@/services/core/CustomResponse.js';
import { SkillsService } from '@/services/common/Skills.service.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';
import { generateRedisKey } from '@/utils/helpers/app.helpers.js';
export class SkillsController {
  /**
   * Get all skills
   * @param {Request} req
   * @param {Response} res
   * @returns {Promise<APIResponse>}
   */
  static async getAllSkills(req, res) {
    try {
      let skills = await RedisService.get(CACHE_KEYS.SKILLS.ALL);

      if (!skills) {
        skills = await SkillsService.getAllSkills();
        await RedisService.set(CACHE_KEYS.SKILLS.ALL, skills);
      }

      return APIResponse.success(res, skills, 'Skills fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get skills by category
   * @param {Request} req
   * @param {Response} res
   * @returns {Promise<APIResponse>}
   */
  static async getSkillsByCategory(req, res) {
    try {
      const { categoryId } = req.params;
      const redisKey = generateRedisKey(CACHE_KEYS.SKILLS.CATEGORY, categoryId);
      let skills = await RedisService.get(redisKey);

      if (!skills) {
        skills = await SkillsService.getSkillsByCategory(categoryId);
        await RedisService.set(redisKey, skills);
      }

      return APIResponse.success(res, skills, 'Skills fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all skill categories
   * @param {Request} req
   * @param {Response} res
   * @returns {Promise<APIResponse>}
   */
  static async getAllSkillCategories(req, res) {
    try {
      let skillCategories = await RedisService.get(CACHE_KEYS.SKILLS.CATEGORY);

      if (!skillCategories) {
        skillCategories = await SkillsService.getAllSkillCategories();
        await RedisService.set(CACHE_KEYS.SKILLS.CATEGORY, skillCategories);
      }
      return APIResponse.success(res, skillCategories, 'Skill categories fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Create skill
   * @param {Request} req
   * @param {Response} res
   * @returns {Promise<APIResponse>}
   */
  static async createSkill(req, res) {
    try {
      const { skillName, skillCategoryId } = req.body;
      const skill = await SkillsService.createSkill(skillName, skillCategoryId);
      return APIResponse.success(res, skill, 'Skill created successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  // ------------------------------------------------------------
  // Skill Category Handlers
  // ------------------------------------------------------------

  /**
   * Create skill category
   * @param {Request} req
   * @param {Response} res
   * @returns {Promise<APIResponse>}
   */
  static async createSkillCategory(req, res) {
    try {
      const { categoryName, categoryDescription } = req.body;
      const skillCategory = await SkillsService.createSkillCategory(
        categoryName,
        categoryDescription,
      );
      return APIResponse.success(res, skillCategory, 'Skill category created successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
