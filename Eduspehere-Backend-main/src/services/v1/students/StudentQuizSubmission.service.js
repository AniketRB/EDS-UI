import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { getSubmissionJobStatus } from '@/queues/jobs/quizSubmission.job.js';

export class StudentQuizSubmissionService {
  /**
   * Get submission status with processing information
   * @param {number} attemptId - The attempt ID
   * @param {number} studentId - The student ID (for authorization)
   * @returns {Promise<Object>} Submission status
   */
  static getSubmissionStatus = async (attemptId, studentId) => {
    try {
      // Get attempt from database
      const attempt = await prisma.quizattemptinfo.findUnique({
        where: {
          attempt_id: attemptId,
          student_id: studentId, // Ensure student can only see their own attempts
        },
        select: {
          attempt_id: true,
          quiz_id: true,
          student_id: true,
          submitted_at: true,
          score: true,
          max_score: true,
          passed: true,
          is_graded: true,
          updated_at: true,
          quizroominfo: {
            select: {
              quiz_title: true,
            },
          },
          StudentAnswer: {
            select: {
              questionId: true,
              isCorrect: true,
              score: true,
              manuallyGraded: true,
            },
          },
        },
      });

      if (!attempt) {
        throw new CustomError('Quiz attempt not found', 404);
      }

      // Get queue job status
      const jobStatus = await getSubmissionJobStatus(attemptId);

      // Calculate grading progress
      const totalQuestions = attempt.StudentAnswer.length;
      const gradedQuestions = attempt.StudentAnswer.filter(
        (answer) => answer.isCorrect !== null || answer.manuallyGraded,
      ).length;
      const autoGradedQuestions = attempt.StudentAnswer.filter(
        (answer) => answer.isCorrect !== null && !answer.manuallyGraded,
      ).length;
      const manuallyGradedQuestions = attempt.StudentAnswer.filter(
        (answer) => answer.manuallyGraded,
      ).length;
      const pendingQuestions = totalQuestions - gradedQuestions;

      return {
        attempt: {
          id: attempt.attempt_id,
          quizId: attempt.quiz_id,
          quizTitle: attempt.quizroominfo.quiz_title,
          submittedAt: attempt.submitted_at,
          updatedAt: attempt.updated_at,
        },
        grading: {
          isFullyGraded: attempt.is_graded,
          totalQuestions: totalQuestions,
          gradedQuestions: gradedQuestions,
          pendingQuestions: pendingQuestions,
          autoGraded: autoGradedQuestions,
          manuallyGraded: manuallyGradedQuestions,
          progress: Math.round((gradedQuestions / totalQuestions) * 100),
        },
        results: attempt.is_graded
          ? {
              score: attempt.score,
              maxScore: attempt.max_score,
              percentage:
                attempt.max_score > 0 ? Math.round((attempt.score / attempt.max_score) * 100) : 0,
              passed: attempt.passed,
            }
          : null,
        processing: {
          jobStatus: jobStatus.status,
          jobProgress: jobStatus.progress || 0,
          isProcessing: ['waiting', 'active'].includes(jobStatus.status),
          processingComplete: ['completed'].includes(jobStatus.status),
          processingFailed: ['failed'].includes(jobStatus.status),
          estimatedCompletion: this.estimateCompletionTime(jobStatus, pendingQuestions),
        },
      };
    } catch (error) {
      if (error instanceof CustomError) throw error;
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Get submission statistics for a quiz
   * @param {number} quizId - The quiz ID
   * @returns {Promise<Object>} Submission statistics
   */
  static getQuizSubmissionStats = async (quizId) => {
    try {
      const stats = await prisma.quizattemptinfo.aggregate({
        where: { quiz_id: quizId },
        _count: {
          attempt_id: true,
        },
        _avg: {
          score: true,
        },
        _max: {
          score: true,
        },
        _min: {
          score: true,
        },
      });

      const gradingStats = await prisma.quizattemptinfo.groupBy({
        by: ['is_graded'],
        where: { quiz_id: quizId },
        _count: {
          attempt_id: true,
        },
      });

      const passFailStats = await prisma.quizattemptinfo.groupBy({
        by: ['passed'],
        where: {
          quiz_id: quizId,
          is_graded: true,
        },
        _count: {
          attempt_id: true,
        },
      });

      const totalAttempts = stats._count.attempt_id;
      const gradedAttempts = gradingStats.find((g) => g.is_graded)?._count.attempt_id || 0;
      const pendingGrading = gradingStats.find((g) => !g.is_graded)?._count.attempt_id || 0;
      const passedAttempts = passFailStats.find((p) => p.passed)?._count.attempt_id || 0;
      const failedAttempts = passFailStats.find((p) => !p.passed)?._count.attempt_id || 0;

      return {
        total: {
          attempts: totalAttempts,
          graded: gradedAttempts,
          pending: pendingGrading,
        },
        results: {
          passed: passedAttempts,
          failed: failedAttempts,
          passRate: gradedAttempts > 0 ? Math.round((passedAttempts / gradedAttempts) * 100) : 0,
        },
        scores: {
          average: stats._avg.score ? Math.round(stats._avg.score * 100) / 100 : 0,
          highest: stats._max.score || 0,
          lowest: stats._min.score || 0,
        },
        processing: {
          completionRate:
            totalAttempts > 0 ? Math.round((gradedAttempts / totalAttempts) * 100) : 0,
          needsAttention: pendingGrading > 0,
        },
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Estimate completion time based on queue status and question types
   * @private
   */
  static estimateCompletionTime = (jobStatus, pendingQuestions) => {
    if (['completed', 'failed'].includes(jobStatus.status)) {
      return 'Complete';
    }

    if (jobStatus.status === 'waiting') {
      return 'In queue - processing will start shortly';
    }

    if (jobStatus.status === 'active') {
      const progress = jobStatus.progress || 0;
      if (progress > 50) {
        return 'Almost complete - finalizing results';
      }
      return 'Processing answers...';
    }

    if (pendingQuestions > 0) {
      return `Manual grading required for ${pendingQuestions} question(s)`;
    }

    return 'Processing...';
  };
}
