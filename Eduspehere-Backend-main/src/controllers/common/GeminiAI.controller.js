import { GeminiAIService } from '@/services/common/GeminiAI.service.js';
import { APIResponse } from '@/services/core/CustomResponse.js';

export class GeminiAIController {
  /**
   * Generate quiz questions using Gemini AI
   * Route: /api/v1/common/gemini-ai/generate-questions
   * Method: POST
   */
  static async generateQuizQuestions(req, res) {
    try {
      const {
        subjectName,
        questionType = 'SINGLE_CHOICE',
        context = '',
        count = 1,
        difficulty = 'medium',
        points = 1,
      } = req.body;

      const questions = await GeminiAIService.generateQuizQuestions({
        subjectName,
        questionType,
        context,
        count,
        difficulty,
        points,
      });

      return APIResponse.success(
        res,
        {
          questions,
          metadata: {
            totalGenerated: questions.length,
            requestParams: {
              subjectName,
              questionType,
              context: context || 'No additional context provided',
              count,
              difficulty,
              points,
            },
          },
        },
        `Successfully generated ${questions.length} quiz question(s)`,
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Generate single quiz question using Gemini AI (convenience endpoint)
   * Route: /api/v1/common/gemini-ai/generate-single-question
   * Method: POST
   */
  static async generateSingleQuestion(req, res) {
    try {
      const {
        subjectName,
        questionType = 'SINGLE_CHOICE',
        context = '',
        difficulty = 'medium',
        points = 1,
      } = req.body;

      const question = await GeminiAIService.generateSingleQuestion({
        subjectName,
        questionType,
        context,
        difficulty,
        points,
      });

      return APIResponse.success(
        res,
        {
          question,
          metadata: {
            requestParams: {
              subjectName,
              questionType,
              context: context || 'No additional context provided',
              difficulty,
              points,
            },
          },
        },
        'Successfully generated quiz question',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get supported question types and their configurations
   * Route: /api/v1/common/gemini-ai/question-types
   * Method: GET
   */
  static async getQuestionTypes(req, res) {
    try {
      const questionTypes = Object.entries(GeminiAIService.QUESTION_TYPE_CONFIG).map(
        ([key, config]) => ({
          value: key,
          label: config.label,
          description: config.description,
          minOptions: config.minOptions,
          maxOptions: config.maxOptions,
        }),
      );

      return APIResponse.success(
        res,
        {
          questionTypes,
          metadata: {
            totalTypes: questionTypes.length,
            supportedDifficulties: ['easy', 'medium', 'hard'],
            defaultPoints: 1,
            maxQuestionsPerRequest: 10,
          },
        },
        'Question types fetched successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Test Gemini AI API connection
   * Route: /api/v1/common/gemini-ai/test-connection
   * Method: GET
   */
  static async testConnection(req, res) {
    try {
      const isConnected = await GeminiAIService.testConnection();

      return APIResponse.success(
        res,
        {
          connected: isConnected,
          timestamp: new Date().toISOString(),
          apiEndpoint: GeminiAIService.GEMINI_API_URL.split('/').pop(), // Hide full URL for security
        },
        'Gemini AI connection test completed successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Generate questions with template validation (advanced endpoint)
   * Route: /api/v1/common/gemini-ai/generate-with-template
   * Method: POST
   */
  static async generateQuestionsWithTemplate(req, res) {
    try {
      const {
        subjectName,
        questionType = 'SINGLE_CHOICE',
        context = '',
        count = 1,
        difficulty = 'medium',
        points = 1,
        template, // Optional: custom template for specific question format
      } = req.body;

      let questions;

      if (template) {
        // If template is provided, you could extend the service to use custom templates
        // For now, we'll use the standard generation with template context
        const enhancedContext = template.description
          ? `${context}\n\nTemplate Requirements: ${template.description}`
          : context;

        questions = await GeminiAIService.generateQuizQuestions({
          subjectName,
          questionType,
          context: enhancedContext,
          count,
          difficulty,
          points,
        });
      } else {
        questions = await GeminiAIService.generateQuizQuestions({
          subjectName,
          questionType,
          context,
          count,
          difficulty,
          points,
        });
      }

      return APIResponse.success(
        res,
        {
          questions,
          metadata: {
            totalGenerated: questions.length,
            templateUsed: !!template,
            requestParams: {
              subjectName,
              questionType,
              context: context || 'No additional context provided',
              count,
              difficulty,
              points,
              template: template?.name || 'Default',
            },
          },
        },
        `Successfully generated ${questions.length} quiz question(s) with ${template ? 'custom' : 'default'} template`,
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Bulk generate questions for multiple subjects
   * Route: /api/v1/common/gemini-ai/bulk-generate
   * Method: POST
   */
  static async bulkGenerateQuestions(req, res) {
    try {
      const { subjects } = req.body;

      if (!Array.isArray(subjects) || subjects.length === 0) {
        return APIResponse.error(res, 'Subjects array is required and cannot be empty', 400);
      }

      if (subjects.length > 5) {
        return APIResponse.error(res, 'Maximum 5 subjects allowed per bulk request', 400);
      }

      const results = [];
      let totalQuestionsGenerated = 0;

      for (const subject of subjects) {
        const {
          subjectName,
          questionType = 'SINGLE_CHOICE',
          context = '',
          count = 1,
          difficulty = 'medium',
          points = 1,
        } = subject;

        try {
          const questions = await GeminiAIService.generateQuizQuestions({
            subjectName,
            questionType,
            context,
            count,
            difficulty,
            points,
          });

          results.push({
            subject: subjectName,
            success: true,
            questions,
            count: questions.length,
          });

          totalQuestionsGenerated += questions.length;
        } catch (error) {
          results.push({
            subject: subjectName,
            success: false,
            error: error.message,
            count: 0,
          });
        }
      }

      const successfulSubjects = results.filter((r) => r.success).length;
      const failedSubjects = results.filter((r) => !r.success).length;

      return APIResponse.success(
        res,
        {
          results,
          summary: {
            totalSubjects: subjects.length,
            successfulSubjects,
            failedSubjects,
            totalQuestionsGenerated,
          },
        },
        `Bulk generation completed: ${successfulSubjects}/${subjects.length} subjects successful`,
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}

export default GeminiAIController;
