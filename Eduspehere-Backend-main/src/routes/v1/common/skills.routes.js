import { Router } from 'express';

import { PERMISSIONS } from '@/utils/constants/db.constant.js';
import { SkillsController } from '@/controllers/common/Skills.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { CommonSchema } from '@/schema/common.schema.js';
import { checkPermissions, validateToken } from '@/middlewares/auth.middleware.js';

const router = Router();

// ------------------------------------------------------------
// Get All Skills
// ------------------------------------------------------------

/**
 * Get All Skills
 * Route: /api/v1/common/skills/get-all-skills
 */
router.get(
  '/get-all-skills',
  // validateToken,
  SkillsController.getAllSkills,
);

/**
 * Get Skills By Category
 * Route: /api/v1/common/skills/get-skills-by-category/:categoryId
 */
router.get(
  '/get-skills-by-category/:categoryId',
  // validateToken,
  validateRequestParams(CommonSchema.categoryIdSchema),
  SkillsController.getSkillsByCategory,
);
// ------------------------------------------------------------
// Create Skill
// ------------------------------------------------------------

/**
 * Create Skill
 * Route: /api/v1/common/skills/create-skill
 * body: {
 *  skillName: string,
 *  skillCategoryId: int
 * }
 */
router.post(
  '/create-skill',
  validateToken,
  checkPermissions(PERMISSIONS.MASTER_DATA.MANAGE),
  higherOrderUserDataValidation(CommonSchema.createSkillSchema),
  SkillsController.createSkill,
);

// ------------------------------------------------------------
// Get All Skill Categories
// ------------------------------------------------------------

/**
 * Get All Skill Categories
 * Route: /api/v1/common/skills/get-all-skill-categories
 */
router.get(
  '/categories',
  // validateToken,
  SkillsController.getAllSkillCategories,
);

// ------------------------------------------------------------
// Create Skill Category
// ------------------------------------------------------------

/**
 * Create Skill Category
 * Route: /api/v1/common/skills/create-skill-category
 * body: {
 *  skillCategoryName: string,
 *  skillCategoryDescription: string
 * }
 */
router.post(
  '/create-skill-category',
  validateToken,
  checkPermissions(PERMISSIONS.MASTER_DATA.MANAGE),
  higherOrderUserDataValidation(CommonSchema.createSkillCategorySchema),
  SkillsController.createSkillCategory,
);

export default router;
