import { Router } from 'express';
import { StudentSkillsController } from '@/controllers/students/StudentSkills.controller.js';
import { checkRole, validateToken } from '@/middlewares/auth.middleware.js';
import { CommonSchema } from '@/schema/common.schema.js';
import { StudentSchema } from '@/schema/student.schema.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';
import { validateRequestParams } from '@/middlewares/validation.middleware.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';

const router = Router();

/**
 * Get my skills
 * Route: /api/v1/student/skills/get-my-skills
 */
router.get(
  '/get-my-skills',
  validateToken,
  checkRole([USER_TYPES.STUDENT, USER_TYPES.USER]),
  StudentSkillsController.getMySkills,
);

/**
 * Get all skills
 * Route: /api/v1/student/skills/get-all-skills
 */
router.get(
  '/get-all-skills-by-category/:categoryId',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  validateRequestParams(CommonSchema.categoryIdSchema),
  StudentSkillsController.getMySkillsByCategory,
);

router.post(
  '/add-skill',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  higherOrderUserDataValidation(StudentSchema.addSkillSchema),
  StudentSkillsController.addSkill,
);

router.put(
  '/update-skill',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  higherOrderUserDataValidation(StudentSchema.addSkillSchema),
  StudentSkillsController.updateSkill,
);

router.delete(
  '/remove-skill',
  validateToken,
  checkRole([USER_TYPES.STUDENT]),
  higherOrderUserDataValidation(StudentSchema.skillIdSchema),
  StudentSkillsController.removeSkill,
);

export default router;
