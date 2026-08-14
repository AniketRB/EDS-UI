import { Router } from 'express';
import GeminiAIController from '../../../controllers/common/GeminiAI.controller.js';
import { higherOrderUserDataValidation } from '../../../middlewares/validation.middleware.js';
import { CommonSchema } from '@/schema/common.schema.js';

const router = Router();

/**
 * Generate quiz questions using Gemini AI
 * Route: /api/v1/common/gemini-ai/generate-questions
 * Method: POST
 * Body: {
 *   subjectName: string (required),
 *   questionType: string (optional, default: 'SINGLE_CHOICE'),
 *   context: string (optional),
 *   count: number (optional, default: 1, max: 10),
 *   difficulty: string (optional, default: 'medium'),
 *   points: number (optional, default: 5, max: 100)
 * }
 */
router.post(
  '/generate-questions',
  higherOrderUserDataValidation(CommonSchema.generateQuizQuestionsSchema),
  GeminiAIController.generateQuizQuestions,
);

/**
 * Generate single quiz question using Gemini AI (convenience endpoint)
 * Route: /api/v1/common/gemini-ai/generate-single-question
 * Method: POST
 * Body: {
 *   subjectName: string (required),
 *   questionType: string (optional, default: 'SINGLE_CHOICE'),
 *   context: string (optional),
 *   difficulty: string (optional, default: 'medium'),
 *   points: number (optional, default: 5, max: 100)
 * }
 */
router.post(
  '/generate-single-question',
  higherOrderUserDataValidation(CommonSchema.generateSingleQuestionSchema),
  GeminiAIController.generateSingleQuestion,
);

/**
 * Get supported question types and their configurations
 * Route: /api/v1/common/gemini-ai/question-types
 * Method: GET
 */
router.get('/question-types', GeminiAIController.getQuestionTypes);

/**
 * Test Gemini AI API connection
 * Route: /api/v1/common/gemini-ai/test-connection
 * Method: GET
 */
router.get('/test-connection', GeminiAIController.testConnection);

/**
 * Generate questions with custom template (advanced endpoint)
 * Route: /api/v1/common/gemini-ai/generate-with-template
 * Method: POST
 * Body: {
 *   subjectName: string (required),
 *   questionType: string (optional, default: 'SINGLE_CHOICE'),
 *   context: string (optional),
 *   count: number (optional, default: 1, max: 10),
 *   difficulty: string (optional, default: 'medium'),
 *   points: number (optional, default: 5, max: 100),
 *   template: {
 *     name: string,
 *     description: string
 *   } (optional)
 * }
 */
router.post(
  '/generate-with-template',
  higherOrderUserDataValidation(CommonSchema.generateQuizQuestionsSchema),
  GeminiAIController.generateQuestionsWithTemplate,
);

/**
 * Bulk generate questions for multiple subjects
 * Route: /api/v1/common/gemini-ai/bulk-generate
 * Method: POST
 * Body: {
 *   subjects: [
 *     {
 *       subjectName: string (required),
 *       questionType: string (optional, default: 'SINGLE_CHOICE'),
 *       context: string (optional),
 *       count: number (optional, default: 1, max: 10),
 *       difficulty: string (optional, default: 'medium'),
 *       points: number (optional, default: 5, max: 100)
 *     }
 *   ] (required, max: 5 subjects)
 * }
 */
router.post(
  '/bulk-generate',
  higherOrderUserDataValidation(CommonSchema.bulkGenerateQuestionsSchema),
  GeminiAIController.bulkGenerateQuestions,
);

export default router;
