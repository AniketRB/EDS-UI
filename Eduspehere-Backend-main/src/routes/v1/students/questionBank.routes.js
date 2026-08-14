import { Router } from 'express';
import { StudentQuestionBankController } from '@/controllers/students/questionBank/StudentQuestionBank.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { StudentQuestionBankSchema } from '@/schema/studentQuestionBank.schema.js';
import { ValidationSchema } from '@/schema/validation.schema.js';

const router = Router();

/**
 * Student Question Contributions Routes
 * Base Route: /api/v1/student/question-bank
 */

/**
 * Submit a new question for review
 * Route: POST /api/v1/student/question-bank/contribute
 */
router.post(
  '/contribute',
  higherOrderUserDataValidation(StudentQuestionBankSchema.contributeQuestionSchema),
  StudentQuestionBankController.contributeQuestion,
);

/**
 * Get student's submitted questions
 * Route: GET /api/v1/student/question-bank/my-contributions
 */
router.get('/my-contributions', StudentQuestionBankController.getMyContributions);

/**
 * Get a specific submitted question by ID
 * Route: GET /api/v1/student/question-bank/contribution/:questionId
 */
router.get(
  '/contribution/:questionId',
  validateRequestParams(ValidationSchema.dynamicIdSchema('questionId')),
  StudentQuestionBankController.getContributionById,
);

/**
 * Update a submitted question (only if not yet reviewed)
 * Route: PUT /api/v1/student/question-bank/contribution/:questionId
 */
router.put(
  '/contribution/:questionId',
  validateRequestParams(ValidationSchema.dynamicIdSchema('questionId')),
  higherOrderUserDataValidation(StudentQuestionBankSchema.updateContributionSchema),
  StudentQuestionBankController.updateContribution,
);

/**
 * Delete a submitted question (only if not yet reviewed)
 * Route: DELETE /api/v1/student/question-bank/contribution/:questionId
 */
router.delete(
  '/contribution/:questionId',
  validateRequestParams(ValidationSchema.dynamicIdSchema('questionId')),
  StudentQuestionBankController.deleteContribution,
);

/**
 * Get subjects available for question submission
 * Route: GET /api/v1/student/question-bank/subjects
 */
router.get('/subjects', StudentQuestionBankController.getAvailableSubjects);

/**
 * Get question statistics for student
 * Route: GET /api/v1/student/question-bank/stats
 */
router.get('/stats', StudentQuestionBankController.getContributionStats);

/**
 * Get approved questions by subject (for reference)
 * Route: GET /api/v1/student/question-bank/approved/:subjectId
 */
router.get(
  '/approved/:subjectId',
  validateRequestParams([
    {
      field: 'subjectId',
      type: 'INTEGER',
      required: true,
    },
  ]),
  StudentQuestionBankController.getApprovedQuestionsBySubject,
);

export default router;
