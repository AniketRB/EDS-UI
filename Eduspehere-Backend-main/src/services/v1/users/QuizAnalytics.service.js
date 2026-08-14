import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class QuizAnalyticsService {
  /**
   * Get Stats
   * @param {number} quizId - The quiz ID
   * @returns {Promise<Object>} The stats data
   */
  static async getStats(quizId) {
    try {
      const stats = await prisma.quizroominfo.findUnique({
        where: {
          quiz_id: quizId,
        },
        select: {
          quiz_title: true,
          passing_score: true,
          average_score: true,
          pass_rate: true,
          total_attempts: true,
          total_passes: true,
          _count: {
            select: {
              quizquestionmappinginfo: true,
            },
          },
        },
      });
      return {
        title: stats.quiz_title,
        passingScore: stats.passing_score,
        avgScore: stats.average_score,
        passRate: stats.pass_rate,
        totalAttempts: stats.total_attempts,
        totalPasses: stats.total_passes,
        totalQuestions: stats._count.quizquestionmappinginfo,
      };
    } catch (error) {
      throw new CustomError(error.message);
    }
  }

  /**
   * Get Top Performers
   * @param {number} quizId - The quiz ID
   * @param {number} limit - The limit
   * @returns {Promise<Array>} The top performers data
   */
  static async getTopPerformers(quizId, limit = 10) {
    try {
      const topPerformers = await prisma.$queryRaw`
        SELECT
          s.student_id,
          s.student_full_name,
          s.profile_picture,
          a.score,
          a.max_score,
          DENSE_RANK() OVER (ORDER BY a.score DESC)::INT AS rank
        FROM quizattemptinfo a
        JOIN studentinfo s ON a.student_id = s.student_id
        WHERE a.quiz_id = ${quizId}
        ORDER BY a.score DESC
        LIMIT ${limit};
      `;
      return topPerformers.map((performer) => ({
        ...performer,
        percentage: (performer.score / performer.max_score) * 100,
        rank: parseInt(performer.rank),
      }));
    } catch (error) {
      throw new CustomError(error.message);
    }
  }

  /**
   * Get Grouped by Score
   * @param {number} quizId - The quiz ID
   * @returns {Promise<Array>} The grouped by score data
   */
  static async getGroupedByScore(quizId) {
    try {
      const groupedByScore = await prisma.$queryRaw`
        SELECT
          FLOOR(score / 10) * 10 AS score_range_start,
          FLOOR(score / 10) * 10 + 9 AS score_range_end,
          COUNT(*) AS students_count
        FROM quizattemptinfo
        WHERE quiz_id = ${quizId}
        GROUP BY score_range_start, score_range_end
        ORDER BY score_range_start;
      `;
      return groupedByScore;
    } catch (error) {
      throw new CustomError(error.message);
    }
  }

  /**
   * Get Pass Fail
   * @param {number} quizId - The quiz ID
   * @returns {Promise<Array>} The pass fail data
   */
  static async getPassFail(quizId) {
    try {
      const passFail = await prisma.$queryRaw`
       SELECT
        COUNT(*) AS total_attempts,
        SUM(CASE WHEN passed = TRUE THEN 1 ELSE 0 END) AS total_pass,
        SUM(CASE WHEN passed = FALSE THEN 1 ELSE 0 END) AS total_fail
      FROM quizattemptinfo
      WHERE quiz_id = ${quizId};
      `;
      return passFail;
    } catch (error) {
      throw new CustomError(error.message);
    }
  }

  /**
   * Get Questions Difficulty
   * @param {number} quizId - The quiz ID
   * @returns {Promise<Array>} The questions difficulty data
   */
  static async getQuestionsDifficulty(quizId) {
    try {
      const questionsDifficulty = await prisma.$queryRaw`
        SELECT 
          q.question_id, 
          q.question_text, 
          COUNT(sa.id) AS total_attempts, 
          SUM(CASE WHEN sa."isCorrect" = true THEN 1 ELSE 0 END) AS correct_count, 
          ROUND( (SUM(CASE WHEN sa."isCorrect" = true THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(sa.id), 0)), 2 ) AS correctness_percentage 
        FROM quizquestionmappinginfo qm 
        JOIN quizquestionsinfo q ON qm.question_id = q.question_id 
        LEFT JOIN student_answers sa ON sa."questionId" = q.question_id AND sa."attemptId" IN ( SELECT attempt_id FROM quizattemptinfo WHERE quiz_id = qm.quiz_id ) 
        WHERE qm.quiz_id = ${quizId} 
        GROUP BY q.question_id, q.question_text 
        ORDER BY correctness_percentage ASC;
      `;

      const questionIds = questionsDifficulty.map((question) => question.question_id);
      const questionOptions = await prisma.quizoptionsinfo.findMany({
        where: {
          question_id: {
            in: questionIds,
          },
        },
        select: {
          question_id: true,
          option_id: true,
          option_text: true,
          is_correct: true,
        },
      });
      return questionsDifficulty.map((question) => ({
        ...question,
        options: questionOptions.filter((option) => option.question_id === question.question_id),
      }));
    } catch (error) {
      throw new CustomError(error.message);
    }
  }
}
