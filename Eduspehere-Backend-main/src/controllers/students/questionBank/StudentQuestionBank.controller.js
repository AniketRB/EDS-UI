import { StudentQuestionBankService } from '@/services/students/questionBank/StudentQuestionBank.service.js';
import { StudentQuestionBankSchema } from '@/schema/studentQuestionBank.schema.js';
import {
  handleValidationError,
  handleServiceError,
  handleSuccess,
} from '@/utils/responseHelpers.js';
import { API_ENDPOINTS } from '@/utils/constants/api.constant.js';

export class StudentQuestionBankController {
  /**
   * Submit a new question for review
   * POST /api/v1/student/question-bank/contribute
   */
  static async contributeQuestion(req, res) {
    try {
      const studentId = req.user.student_id;
      const questionData = StudentQuestionBankSchema.sanitizeQuestionData(req.body);

      // Additional validation
      const optionsValidation = StudentQuestionBankSchema.validateQuestionOptions(
        questionData.question_options,
        questionData.correct_option,
      );
      if (!optionsValidation.valid) {
        return handleValidationError(res, optionsValidation.message);
      }

      if (questionData.question_tags) {
        const tagsValidation = StudentQuestionBankSchema.validateQuestionTags(
          questionData.question_tags,
        );
        if (!tagsValidation.valid) {
          return handleValidationError(res, tagsValidation.message);
        }
      }

      const result = await StudentQuestionBankService.contributeQuestion(studentId, questionData);

      return handleSuccess(res, {
        message: 'Question submitted successfully for review',
        data: result,
      });
    } catch (error) {
      return handleServiceError(res, error);
    }
  }

  /**
   * Get student's submitted questions
   * GET /api/v1/student/question-bank/my-contributions
   */
  static async getMyContributions(req, res) {
    try {
      const studentId = req.user.student_id;
      const { page = 1, limit = 10, subject_id, is_reviewed, search } = req.query;

      const filters = {
        page: parseInt(page),
        limit: parseInt(limit),
        subject_id: subject_id ? parseInt(subject_id) : undefined,
        is_reviewed: is_reviewed === 'true' ? true : is_reviewed === 'false' ? false : undefined,
        search: search?.trim(),
      };

      const result = await StudentQuestionBankService.getStudentContributions(studentId, filters);

      return handleSuccess(res, {
        message: 'Student contributions retrieved successfully',
        data: result,
      });
    } catch (error) {
      return handleServiceError(res, error);
    }
  }

  /**
   * Get a specific submitted question by ID
   * GET /api/v1/student/question-bank/contribution/:questionId
   */
  static async getContributionById(req, res) {
    try {
      const studentId = req.user.student_id;
      const { questionId } = req.params;

      const result = await StudentQuestionBankService.getContributionById(
        studentId,
        parseInt(questionId),
      );

      return handleSuccess(res, {
        message: 'Question contribution retrieved successfully',
        data: result,
      });
    } catch (error) {
      return handleServiceError(res, error);
    }
  }

  /**
   * Update a submitted question (only if not yet reviewed)
   * PUT /api/v1/student/question-bank/contribution/:questionId
   */
  static async updateContribution(req, res) {
    try {
      const studentId = req.user.student_id;
      const { questionId } = req.params;
      const updateData = StudentQuestionBankSchema.sanitizeQuestionData(req.body);

      // Additional validation if options are being updated
      if (updateData.question_options && updateData.correct_option) {
        const optionsValidation = StudentQuestionBankSchema.validateQuestionOptions(
          updateData.question_options,
          updateData.correct_option,
        );
        if (!optionsValidation.valid) {
          return handleValidationError(res, optionsValidation.message);
        }
      }

      if (updateData.question_tags) {
        const tagsValidation = StudentQuestionBankSchema.validateQuestionTags(
          updateData.question_tags,
        );
        if (!tagsValidation.valid) {
          return handleValidationError(res, tagsValidation.message);
        }
      }

      const result = await StudentQuestionBankService.updateContribution(
        studentId,
        parseInt(questionId),
        updateData,
      );

      return handleSuccess(res, {
        message: 'Question contribution updated successfully',
        data: result,
      });
    } catch (error) {
      return handleServiceError(res, error);
    }
  }

  /**
   * Delete a submitted question (only if not yet reviewed)
   * DELETE /api/v1/student/question-bank/contribution/:questionId
   */
  static async deleteContribution(req, res) {
    try {
      const studentId = req.user.student_id;
      const { questionId } = req.params;

      await StudentQuestionBankService.deleteContribution(studentId, parseInt(questionId));

      return handleSuccess(res, {
        message: 'Question contribution deleted successfully',
      });
    } catch (error) {
      return handleServiceError(res, error);
    }
  }

  /**
   * Get subjects available for question submission
   * GET /api/v1/student/question-bank/subjects
   */
  static async getAvailableSubjects(req, res) {
    try {
      const studentId = req.user.student_id;

      const result = await StudentQuestionBankService.getAvailableSubjects(studentId);

      return handleSuccess(res, {
        message: 'Available subjects retrieved successfully',
        data: result,
      });
    } catch (error) {
      return handleServiceError(res, error);
    }
  }

  /**
   * Get question statistics for student
   * GET /api/v1/student/question-bank/stats
   */
  static async getContributionStats(req, res) {
    try {
      const studentId = req.user.student_id;

      const result = await StudentQuestionBankService.getContributionStats(studentId);

      return handleSuccess(res, {
        message: 'Contribution statistics retrieved successfully',
        data: result,
      });
    } catch (error) {
      return handleServiceError(res, error);
    }
  }

  /**
   * Get approved questions by subject (for reference)
   * GET /api/v1/student/question-bank/approved/:subjectId
   */
  static async getApprovedQuestionsBySubject(req, res) {
    try {
      const { subjectId } = req.params;
      const { page = 1, limit = 10, search } = req.query;

      const filters = {
        page: parseInt(page),
        limit: parseInt(limit),
        search: search?.trim(),
      };

      const result = await StudentQuestionBankService.getApprovedQuestionsBySubject(
        parseInt(subjectId),
        filters,
      );

      return handleSuccess(res, {
        message: 'Approved questions retrieved successfully',
        data: result,
      });
    } catch (error) {
      return handleServiceError(res, error);
    }
  }
}
