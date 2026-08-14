import { APIResponse } from '@/services/core/CustomResponse.js';
import { QuizService } from '@/services/v1/quiz.service.js';

export class QuizController {
  static async listForTeacher(req, res) {
    try {
      const data = await QuizService.listTeacherQuizzes(req.query, req.user);
      return APIResponse.success(res, data, 'Teacher quizzes fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async create(req, res) {
    try {
      const data = await QuizService.createTeacherQuiz(req.body.quiz, req.user);
      return APIResponse.success(res, data, 'Quiz created as a locked draft', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async update(req, res) {
    try {
      const data = await QuizService.updateTeacherQuiz(
        req.params.quizId,
        req.body.update,
        req.user,
      );
      return APIResponse.success(res, data, 'Quiz changes saved successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async duplicate(req, res) {
    try {
      const data = await QuizService.duplicateTeacherQuiz(req.params.quizId, req.body, req.user);
      return APIResponse.success(res, data, 'Quiz duplicated as a private draft', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async generateQuestion(req, res) {
    try {
      const data = await QuizService.generateTeacherQuestion(req.body.generation, req.user);
      return APIResponse.success(res, data, 'AI question draft generated for teacher review');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async publish(req, res) {
    try {
      const data = await QuizService.publishTeacherQuiz(req.params.quizId, req.user);
      return APIResponse.success(res, data, 'Quiz published successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async archive(req, res) {
    try {
      const data = await QuizService.archiveTeacherQuiz(req.params.quizId, req.user);
      return APIResponse.success(res, data, 'Quiz archived successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async analytics(req, res) {
    try {
      const data = await QuizService.getTeacherAnalytics(req.params.quizId, req.user);
      return APIResponse.success(res, data, 'Quiz analytics fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async remind(req, res) {
    try {
      const data = await QuizService.remindNonAttempters(req.params.quizId, req.user);
      return APIResponse.success(res, data, 'Quiz reminder processed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async listForStudent(req, res) {
    try {
      const data = await QuizService.listStudentQuizzes(req.query, req.user);
      return APIResponse.success(res, data, 'Student quizzes fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async start(req, res) {
    try {
      const data = await QuizService.startStudentAttempt(req.params.quizId, req.user);
      return APIResponse.success(res, data, 'Quiz attempt ready');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async saveAnswer(req, res) {
    try {
      const data = await QuizService.saveStudentAnswer(
        req.params.quizId,
        req.params.questionId,
        req.body.answer,
        req.user,
      );
      return APIResponse.success(res, data, 'Quiz answer saved');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async submit(req, res) {
    try {
      const data = await QuizService.submitStudentAttempt(req.params.quizId, req.body, req.user);
      return APIResponse.success(res, data, 'Quiz auto-scored successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async result(req, res) {
    try {
      const data = await QuizService.getStudentResult(req.params.quizId, req.user);
      return APIResponse.success(res, data, 'Quiz result fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
