import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { QUIZ_STATUS } from '@/utils/constants/app.constant.js';

export class UserQuizOptimizedService {
  /**
   * Optimized Auto Mark Quiz with batch processing
   * @param {number} quizId - The quiz ID
   * @param {Object} options - Optional parameters for batch processing
   * @returns {Promise<Object>} The marking results
   */
  static autoMarkQuizOptimized = async (quizId, options = {}) => {
    const {
      batchSize = 50, // Process 50 attempts at a time
      progressCallback = null, // Optional callback for progress updates
    } = options;

    try {
      // 1. Initial validation with minimal data fetch
      const quiz = await prisma.quizroominfo.findUnique({
        where: { quiz_id: quizId },
        select: {
          status: true,
          scheduled_at: true,
          passing_score: true,
          _count: {
            select: {
              quizquestionmappinginfo: true,
              quizattemptinfo: true,
            },
          },
        },
      });

      if (!quiz) {
        throw new CustomError('Quiz not found', 404);
      }

      if (quiz.status !== QUIZ_STATUS.COMPLETED) {
        throw new CustomError('Quiz is not completed', 400);
      }

      if (!quiz.scheduled_at) {
        throw new CustomError('Quiz is not scheduled yet', 400);
      }

      if (quiz._count.quizquestionmappinginfo === 0) {
        throw new CustomError('Quiz has no questions', 400);
      }

      if (quiz._count.quizattemptinfo === 0) {
        throw new CustomError('Quiz attempts not found', 404);
      }

      const passingScore = quiz.passing_score || 0;
      const totalAttempts = quiz._count.quizattemptinfo;

      // 2. Fetch all questions and their correct answers once
      const questions = await prisma.quizquestionsinfo.findMany({
        where: {
          quizquestionmappinginfo: {
            some: { quiz_id: quizId },
          },
        },
        select: {
          question_id: true,
          question_type: true,
          question_points: true,
          quizoptionsinfo: {
            select: {
              option_id: true,
              is_correct: true,
            },
            where: {
              is_correct: true, // Only fetch correct options
            },
          },
        },
      });

      // Create a map for quick lookup
      const questionMap = new Map(
        questions.map((q) => [
          q.question_id,
          {
            type: q.question_type,
            points: q.question_points,
            correctOptionIds: new Set(q.quizoptionsinfo.map((opt) => opt.option_id)),
          },
        ]),
      );

      // 3. Process attempts in batches
      let processedCount = 0;
      const results = [];

      for (let offset = 0; offset < totalAttempts; offset += batchSize) {
        // Fetch batch of attempts with their answers
        const attemptsBatch = await prisma.quizattemptinfo.findMany({
          where: { quiz_id: quizId },
          skip: offset,
          take: batchSize,
          select: {
            attempt_id: true,
            student_id: true,
            StudentAnswer: {
              select: {
                id: true,
                questionId: true,
                selectedOptionId: true,
                textAnswer: true,
              },
            },
          },
        });

        // Process this batch
        const batchResults = await this.processBatch(attemptsBatch, questionMap, passingScore);

        results.push(...batchResults);
        processedCount += attemptsBatch.length;

        // Report progress if callback provided
        if (progressCallback) {
          progressCallback({
            processed: processedCount,
            total: totalAttempts,
            percentage: Math.round((processedCount / totalAttempts) * 100),
          });
        }
      }

      // 4. Calculate aggregate statistics
      const statistics = {
        totalAttempts: results.length,
        totalPassed: results.filter((r) => r.passed).length,
        totalFailed: results.filter((r) => !r.passed).length,
        averageScore: results.reduce((sum, r) => sum + r.percentageScore, 0) / results.length,
        passingRate: (results.filter((r) => r.passed).length / results.length) * 100,
      };

      return {
        success: true,
        passingScore,
        statistics,
        results: results.map((r) => ({
          attemptId: r.attemptId,
          studentId: r.studentId,
          score: r.totalScore,
          maxScore: r.totalPossibleScore,
          percentage: r.percentageScore,
          passed: r.passed,
        })),
      };
    } catch (error) {
      throw new CustomError(error.message, 500);
    }
  };

  /**
   * Process a batch of attempts
   * @private
   */
  static processBatch = async (attemptsBatch, questionMap, passingScore) => {
    // Prepare bulk update data
    const answerUpdates = [];
    const attemptUpdates = [];
    const batchResults = [];

    for (const attempt of attemptsBatch) {
      let totalScore = 0;
      let totalPossibleScore = 0;
      const gradedAnswers = [];

      for (const answer of attempt.StudentAnswer) {
        const question = questionMap.get(answer.questionId);

        if (!question) continue;

        totalPossibleScore += question.points;

        let isCorrect = false;
        let score = 0;

        // Grade based on question type
        if (question.type !== 'SHORT_ANSWER' && answer.selectedOptionId) {
          isCorrect = question.correctOptionIds.has(answer.selectedOptionId);
          score = isCorrect ? question.points : 0;
          totalScore += score;

          // Prepare update for this answer
          answerUpdates.push({
            id: answer.id,
            isCorrect,
            score,
            manuallyGraded: false,
          });

          gradedAnswers.push({
            answerId: answer.id,
            isCorrect,
            score,
          });
        } else if (question.type === 'SHORT_ANSWER') {
          // Mark for manual grading
          gradedAnswers.push({
            answerId: answer.id,
            isCorrect: null,
            score: null,
            needsManualGrading: true,
          });
        }
      }

      // Calculate pass/fail
      const percentageScore = totalPossibleScore > 0 ? (totalScore / totalPossibleScore) * 100 : 0;
      const passed = percentageScore >= passingScore;

      // Prepare attempt update
      attemptUpdates.push({
        attempt_id: attempt.attempt_id,
        score: totalScore,
        max_score: totalPossibleScore,
        passed,
      });

      batchResults.push({
        attemptId: attempt.attempt_id,
        studentId: attempt.student_id,
        totalScore,
        totalPossibleScore,
        percentageScore,
        passed,
        answers: gradedAnswers,
      });
    }

    // Execute bulk updates in a transaction
    await prisma.$transaction(async (tx) => {
      // Bulk update answers using raw SQL for better performance
      if (answerUpdates.length > 0) {
        // Create case statements for bulk update
        const scoreCase = answerUpdates.map((a) => `WHEN ${a.id} THEN ${a.score}`).join(' ');
        const correctCase = answerUpdates.map((a) => `WHEN ${a.id} THEN ${a.isCorrect}`).join(' ');
        const ids = answerUpdates.map((a) => a.id).join(',');

        await tx.$executeRawUnsafe(`
          UPDATE "StudentAnswer"
          SET 
            score = CASE id ${scoreCase} END,
            "isCorrect" = CASE id ${correctCase} END,
            "manuallyGraded" = false
          WHERE id IN (${ids})
        `);
      }

      // Bulk update attempts
      for (const attempt of attemptUpdates) {
        await tx.quizattemptinfo.update({
          where: { attempt_id: attempt.attempt_id },
          data: {
            score: attempt.score,
            max_score: attempt.max_score,
            passed: attempt.passed,
            is_graded: true,
          },
        });
      }
    });

    return batchResults;
  };

  /**
   * Alternative: Use database-side calculation for even better performance
   * This approach does most calculations in the database
   */
  static autoMarkQuizDatabaseOptimized = async (quizId) => {
    try {
      // Validate quiz first
      const quiz = await prisma.quizroominfo.findUnique({
        where: { quiz_id: quizId },
        select: {
          status: true,
          passing_score: true,
        },
      });

      if (!quiz || quiz.status !== QUIZ_STATUS.COMPLETED) {
        throw new CustomError('Quiz not found or not completed', 400);
      }

      // Use a stored procedure or complex query to grade all at once
      const result = await prisma.$executeRaw`
        WITH graded_answers AS (
          SELECT 
            sa.id,
            sa."attemptId",
            sa."questionId",
            sa."selectedOptionId",
            qq.question_points,
            CASE 
              WHEN qq.question_type != 'SHORT_ANSWER' 
                AND qo.is_correct = true 
              THEN qq.question_points 
              ELSE 0 
            END as score,
            CASE 
              WHEN qq.question_type != 'SHORT_ANSWER' 
                AND qo.is_correct = true 
              THEN true 
              WHEN qq.question_type != 'SHORT_ANSWER' 
              THEN false
              ELSE NULL
            END as is_correct
          FROM "StudentAnswer" sa
          INNER JOIN "quizquestionsinfo" qq ON sa."questionId" = qq.question_id
          LEFT JOIN "quizoptionsinfo" qo ON sa."selectedOptionId" = qo.option_id
          INNER JOIN "quizattemptinfo" qa ON sa."attemptId" = qa.attempt_id
          WHERE qa.quiz_id = ${quizId}
            AND qq.question_type != 'SHORT_ANSWER'
        ),
        attempt_scores AS (
          SELECT 
            "attemptId",
            SUM(score) as total_score,
            SUM(question_points) as max_score
          FROM graded_answers
          GROUP BY "attemptId"
        )
        UPDATE "quizattemptinfo" qa
        SET 
          score = COALESCE(ats.total_score, 0),
          max_score = COALESCE(ats.max_score, 0),
          passed = CASE 
            WHEN COALESCE(ats.max_score, 0) > 0 
            THEN (COALESCE(ats.total_score, 0) * 100.0 / ats.max_score) >= ${quiz.passing_score}
            ELSE false
          END,
          is_graded = true
        FROM attempt_scores ats
        WHERE qa.attempt_id = ats."attemptId"
          AND qa.quiz_id = ${quizId}
        RETURNING qa.attempt_id;
      `;

      // Update individual answers
      await prisma.$executeRaw`
        UPDATE "StudentAnswer" sa
        SET 
          score = CASE 
            WHEN qq.question_type != 'SHORT_ANSWER' AND qo.is_correct = true 
            THEN qq.question_points 
            ELSE 0 
          END,
          "isCorrect" = CASE 
            WHEN qq.question_type != 'SHORT_ANSWER' AND qo.is_correct = true 
            THEN true 
            WHEN qq.question_type != 'SHORT_ANSWER' 
            THEN false
            ELSE NULL
          END,
          "manuallyGraded" = CASE 
            WHEN qq.question_type = 'SHORT_ANSWER' 
            THEN false 
            ELSE true 
          END
        FROM "quizquestionsinfo" qq
        LEFT JOIN "quizoptionsinfo" qo ON sa."selectedOptionId" = qo.option_id
        WHERE sa."questionId" = qq.question_id
          AND sa."attemptId" IN (
            SELECT attempt_id 
            FROM "quizattemptinfo" 
            WHERE quiz_id = ${quizId}
          );
      `;

      return {
        success: true,
        message: `Successfully graded quiz ${quizId}`,
        attemptCount: result,
      };
    } catch (error) {
      throw new CustomError(error.message, 500);
    }
  };
}

// Export for use in existing codebase
export const optimizedAutoMarkQuiz = UserQuizOptimizedService.autoMarkQuizOptimized;
export const databaseOptimizedAutoMarkQuiz = UserQuizOptimizedService.autoMarkQuizDatabaseOptimized;
