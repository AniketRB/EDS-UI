import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { QUESTION_TYPES, QUIZ_STATUS } from '@/utils/constants/app.constant.js';
import {
  scheduleQuizActivation,
  cancelQuizSchedule,
  rescheduleQuiz,
} from '@/queues/jobs/quizScheduler.job.js';
import { formatAudience } from '@/utils/app.utils.js';

export class UserQuizService {
  /**
   * Get Quiz Home Dashboard
   * @param {number} userId - The user ID
   * @param {boolean} isSuperAdmin - The isSuperAdmin
   * @param {number} userCourseId - The user's course ID
   * @param {number} userBranchId - The user's branch ID
   * @returns {Promise<Object>} The quiz home dashboard data
   */
  static getQuizHomeDashboard = async (userId, isSuperAdmin, userCourseId, userBranchId) => {
    try {
      // Get overall quiz statistics
      const quizStats = await this.getQuizStatistics(
        userId,
        isSuperAdmin,
        userCourseId,
        userBranchId,
      );

      // Get recent quizzes (last 5 created)
      const recentQuizzes = await this.getRecentQuizzes(
        userId,
        isSuperAdmin,
        userCourseId,
        userBranchId,
      );

      // Get active quizzes
      const activeQuizzes = await this.getActiveQuizzes(
        userId,
        isSuperAdmin,
        userCourseId,
        userBranchId,
      );

      // Get upcoming scheduled quizzes
      const upcomingQuizzes = await this.getUpcomingQuizzes(
        userId,
        isSuperAdmin,
        userCourseId,
        userBranchId,
      );

      // Get quiz attempts summary
      const attemptsSummary = await this.getQuizAttemptsSummaryForDashboard(
        userId,
        isSuperAdmin,
        userCourseId,
        userBranchId,
      );

      return {
        statistics: quizStats,
        recentQuizzes,
        activeQuizzes,
        upcomingQuizzes,
        attemptsSummary,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Statistics for Dashboard
   * @param {number} userId
   * @param {boolean} isSuperAdmin
   * @param {number} userCourseId
   * @param {number} userBranchId
   * @returns {Promise<Object>}
   */
  static getQuizStatistics = async (userId, isSuperAdmin, userCourseId, userBranchId) => {
    try {
      const whereCondition = isSuperAdmin
        ? {}
        : {
            OR: [
              { creator_id: userId },
              ...(userCourseId !== 0 ? [{ course_id: userCourseId }] : []),
              ...(userBranchId !== 0 ? [{ branch_id: userBranchId }] : []),
            ],
          };

      const [totalQuizzes, activeQuizzes, completedQuizzes, draftQuizzes] = await Promise.all([
        prisma.quizroominfo.count({ where: whereCondition }),
        prisma.quizroominfo.count({ where: { ...whereCondition, status: QUIZ_STATUS.ACTIVE } }),
        prisma.quizroominfo.count({ where: { ...whereCondition, status: QUIZ_STATUS.COMPLETED } }),
        prisma.quizroominfo.count({ where: { ...whereCondition, status: QUIZ_STATUS.DRAFT } }),
      ]);

      return {
        totalQuizzes,
        activeQuizzes,
        completedQuizzes,
        draftQuizzes,
        scheduledQuizzes: totalQuizzes - activeQuizzes - completedQuizzes - draftQuizzes,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get Recent Quizzes
   * @param {number} userId
   * @param {boolean} isSuperAdmin
   * @param {number} userCourseId
   * @param {number} userBranchId
   * @returns {Promise<Array>}
   */
  static getRecentQuizzes = async (userId, isSuperAdmin, userCourseId, userBranchId) => {
    try {
      const whereCondition = isSuperAdmin
        ? {}
        : {
            OR: [
              { creator_id: userId },
              ...(userCourseId !== 0 ? [{ course_id: userCourseId }] : []),
              ...(userBranchId !== 0 ? [{ branch_id: userBranchId }] : []),
            ],
          };

      const result = await prisma.quizroominfo.findMany({
        where: whereCondition,
        select: {
          quiz_id: true,
          quiz_title: true,
          quiz_description: true,
          status: true,
          scheduled_at: true,
          created_at: true,
          creator_id: true,
          is_general: true,
          audiences: true,
          subjectsmappinginfo: {
            select: {
              course_id: true,
              branch_id: true,
              semester_id: true,
              subjectinfo: {
                select: {
                  subject_id: true,
                  subject_name: true,
                },
              },
            },
          },
          userrolesinfo: {
            select: { user_full_name: true },
          },
          _count: {
            select: {
              quizquestionmappinginfo: true,
              quizattemptinfo: true,
            },
          },
        },
        orderBy: { created_at: 'desc' },
        take: 5,
      });

      return result.map((quiz) => {
        const audience = quiz.is_general ? formatAudience(quiz.audiences) : null;
        return {
          quiz_id: quiz.quiz_id,
          quiz_title: quiz.quiz_title,
          quiz_description: quiz.quiz_description,
          status: quiz.status,
          scheduled_at: quiz.scheduled_at,
          created_at: quiz.created_at,
          course_id: quiz.is_general ? audience.courseId : quiz.subjectsmappinginfo?.course_id,
          branch_id: quiz.is_general ? audience.branchId : quiz.subjectsmappinginfo?.branch_id,
          semester_id: quiz.is_general
            ? audience.semesterId
            : quiz.subjectsmappinginfo?.semester_id,
          subject_id: quiz.subjectsmappinginfo?.subjectinfo?.subject_id,
          subject_name: quiz.subjectsmappinginfo?.subjectinfo?.subject_name,
          creator_name: quiz.userrolesinfo?.user_full_name,
          total_questions: quiz._count.quizquestionmappinginfo,
          total_attempts: quiz._count.quizattemptinfo,
          creator_id: quiz.creator_id,
          is_general: quiz.is_general,
        };
      });
    } catch (error) {
      console.error('Error fetching recent quizzes:', error);
      throw new CustomError(error.message, error.statusCode ?? 500);
    }
  };

  /**
   * Get Active Quizzes
   * @param {number} userId
   * @param {boolean} isSuperAdmin
   * @param {number} userCourseId
   * @param {number} userBranchId
   * @returns {Promise<Array>}
   */
  static getActiveQuizzes = async (userId, isSuperAdmin, userCourseId, userBranchId) => {
    try {
      const whereCondition = {
        status: QUIZ_STATUS.ACTIVE,
        ...(isSuperAdmin
          ? {}
          : {
              OR: [
                { creator_id: userId },
                ...(userCourseId !== 0 ? [{ course_id: userCourseId }] : []),
                ...(userBranchId !== 0 ? [{ branch_id: userBranchId }] : []),
              ],
            }),
      };

      const activeQuizzes = await prisma.quizroominfo.findMany({
        where: whereCondition,
        include: {
          subjectsmappinginfo: {
            select: {
              course_id: true,
              branch_id: true,
              semester_id: true,
              subjectinfo: {
                select: {
                  subject_id: true,
                  subject_name: true,
                },
              },
            },
          },
          userrolesinfo: {
            select: { user_full_name: true },
          },
          _count: {
            select: {
              quizquestionmappinginfo: true,
              quizattemptinfo: true,
            },
          },
          audiences: true,
        },
        orderBy: { scheduled_at: 'asc' },
        take: 10,
      });

      return activeQuizzes.map((quiz) => ({
        quiz_id: quiz.quiz_id,
        quiz_title: quiz.quiz_title,
        quiz_description: quiz.quiz_description,
        scheduled_at: quiz.scheduled_at,
        time_limit: quiz.time_limit,
        passing_score: quiz.passing_score,
        course_id: quiz.subjectsmappinginfo?.course_id,
        branch_id: quiz.subjectsmappinginfo?.branch_id,
        semester_id: quiz.subjectsmappinginfo?.semester_id,
        subject_id: quiz.subjectsmappinginfo?.subject_id,
        subject_name: quiz.subjectsmappinginfo?.subjectinfo?.subject_name,
        creator_id: quiz.creator_id,
        creator_name: quiz.userrolesinfo?.user_full_name,
        total_questions: quiz._count.quizquestionmappinginfo,
        total_attempts: quiz._count.quizattemptinfo,
        is_general: quiz.is_general,
        audiences: quiz.audiences,
      }));
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get Upcoming Scheduled Quizzes
   * @param {number} userId
   * @param {boolean} isSuperAdmin
   * @param {number} userCourseId
   * @param {number} userBranchId
   * @returns {Promise<Array>}
   */
  static getUpcomingQuizzes = async (userId, isSuperAdmin, userCourseId, userBranchId) => {
    try {
      const whereCondition = {
        status: QUIZ_STATUS.SCHEDULED,
        scheduled_at: {
          gte: new Date(),
        },
        ...(isSuperAdmin
          ? {}
          : {
              OR: [
                { creator_id: userId },
                ...(userCourseId !== 0 ? [{ course_id: userCourseId }] : []),
                ...(userBranchId !== 0 ? [{ branch_id: userBranchId }] : []),
              ],
            }),
      };

      const upcomingQuizzes = await prisma.quizroominfo.findMany({
        where: whereCondition,
        include: {
          subjectsmappinginfo: {
            select: {
              course_id: true,
              branch_id: true,
              semester_id: true,
              subjectinfo: {
                select: {
                  subject_id: true,
                  subject_name: true,
                },
              },
            },
          },
          _count: {
            select: {
              quizquestionmappinginfo: true,
            },
          },
          audiences: true,
        },
        orderBy: { scheduled_at: 'asc' },
        take: 5,
      });

      return upcomingQuizzes.map((quiz) => ({
        quiz_id: quiz.quiz_id,
        quiz_title: quiz.quiz_title,
        quiz_description: quiz.quiz_description,
        scheduled_at: quiz.scheduled_at,
        time_limit: quiz.time_limit,
        course_id: quiz.subjectsmappinginfo?.course_id,
        branch_id: quiz.subjectsmappinginfo?.branch_id,
        semester_id: quiz.subjectsmappinginfo?.semester_id,
        subject_id: quiz.subjectsmappinginfo?.subjectinfo?.subject_id,
        subject_name: quiz.subjectsmappinginfo?.subjectinfo?.subject_name,
        total_questions: quiz._count.quizquestionmappinginfo,
        is_general: quiz.is_general,
        audiences: quiz.audiences,
      }));
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Performance Summary
   * @param {number} userId
   * @param {boolean} isSuperAdmin
   * @param {number} userCourseId
   * @param {number} userBranchId
   * @returns {Promise<Object>}
   */
  static getQuizPerformanceSummary = async (userId, isSuperAdmin, userCourseId, userBranchId) => {
    try {
      const whereCondition = isSuperAdmin
        ? {}
        : {
            OR: [
              { creator_id: userId },
              ...(userCourseId !== 0 ? [{ course_id: userCourseId }] : []),
              ...(userBranchId !== 0 ? [{ branch_id: userBranchId }] : []),
            ],
          };

      const performanceData = await prisma.quizattemptinfo.groupBy({
        by: ['passed'],
        where: {
          quizroominfo: whereCondition,
        },
        _count: {
          passed: true,
        },
      });

      const totalAttempts = performanceData.reduce((sum, item) => sum + item._count.passed, 0);
      const passedAttempts =
        performanceData.find((item) => item.passed === true)?._count.passed || 0;
      const failedAttempts =
        performanceData.find((item) => item.passed === false)?._count.passed || 0;

      const passRate = totalAttempts > 0 ? ((passedAttempts / totalAttempts) * 100).toFixed(1) : 0;

      return {
        totalAttempts,
        passedAttempts,
        failedAttempts,
        passRate: parseFloat(passRate),
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Attempts Summary for Dashboard
   * @param {number} userId
   * @param {boolean} isSuperAdmin
   * @param {number} userCourseId
   * @param {number} userBranchId
   * @returns {Promise<Array>}
   */
  static getQuizAttemptsSummaryForDashboard = async (
    userId,
    isSuperAdmin,
    userCourseId,
    userBranchId,
  ) => {
    try {
      const whereCondition = isSuperAdmin
        ? {}
        : {
            OR: [
              { creator_id: userId },
              ...(userCourseId !== 0 ? [{ course_id: userCourseId }] : []),
              ...(userBranchId !== 0 ? [{ branch_id: userBranchId }] : []),
            ],
          };

      const recentAttempts = await prisma.quizattemptinfo.findMany({
        where: {
          quizroominfo: whereCondition,
        },
        select: {
          attempt_id: true,
          quiz_id: true,
          is_graded: true,
          passed: true,
          submitted_at: true,
          score: true,
          max_score: true,
          quizroominfo: {
            select: {
              quiz_title: true,
              quiz_id: true,
            },
          },
          studentinfo: {
            select: {
              student_full_name: true,
              student_id: true,
            },
          },
        },
        orderBy: { submitted_at: 'desc' },
        take: 10,
      });

      return recentAttempts.map((attempt) => ({
        attempt_id: attempt.attempt_id,
        quiz_id: attempt.quiz_id,
        quiz_title: attempt.quizroominfo.quiz_title,
        student_id: attempt.student_id,
        student_name: attempt.studentinfo.student_full_name,
        score: attempt.score,
        max_score: attempt.max_score,
        passed: attempt.passed,
        is_graded: attempt.is_graded,
        submitted_at: attempt.submitted_at,
      }));
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Room
   * @param {number} userId - The user ID
   * @param {boolean} isSuperAdmin - The isSuperAdmin
   * @returns {Promise<Object>} The quiz room details
   */
  static getQuizRooms = async (userId, isSuperAdmin) => {
    try {
      const quizRooms = await prisma.quizroominfo.findMany({
        where: {
          ...(isSuperAdmin ? {} : { creator_id: userId }),
          deleted_at: null,
        },
        select: {
          quiz_id: true,
          quiz_title: true,
          quiz_description: true,
          time_limit: true,
          scheduled_at: true,
          status: true,
          creator_id: true,
          is_general: true,
          audiences: true,
          userrolesinfo: {
            select: {
              user_full_name: true,
            },
          },
          subjectsmappinginfo: {
            select: {
              mapping_id: true,
              course_id: true,
              branch_id: true,
              semester_id: true,
              subjectinfo: {
                select: {
                  subject_id: true,
                  subject_name: true,
                },
              },
            },
          },
          _count: {
            select: {
              quizquestionmappinginfo: true,
              quizattemptinfo: true,
            },
          },
          created_at: true,
        },
      });

      // Calculate statistics for each quiz status
      const statistics = {
        [QUIZ_STATUS.ACTIVE]: quizRooms.filter((quiz) => quiz.status === QUIZ_STATUS.ACTIVE).length,
        [QUIZ_STATUS.COMPLETED]: quizRooms.filter((quiz) => quiz.status === QUIZ_STATUS.COMPLETED)
          .length,
        [QUIZ_STATUS.SCHEDULED]: quizRooms.filter((quiz) => quiz.status === QUIZ_STATUS.SCHEDULED)
          .length,
        [QUIZ_STATUS.DRAFT]: quizRooms.filter((quiz) => quiz.status === QUIZ_STATUS.DRAFT).length,
        TOTAL: quizRooms.length,
      };

      // const quizRoomsData = quizRooms.map((quizRoom) => ({
      //   ...quizRoom,
      //   subject: quizRoom.subjectsmappinginfo.subjectinfo,
      // }));

      return {
        statistics,
        quizRooms,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Format quiz room response for client side
   * @param {Object} quizRoom - Raw quiz room data from database
   * @returns {Object} Formatted quiz room data
   */
  static formatQuizRoomResponse = (quizRoom) => {
    if (!quizRoom) {
      throw new CustomError('Quiz room not found', 404);
    }

    // Format quiz metadata
    const metadata = {
      id: quizRoom.quiz_id,
      title: quizRoom.quiz_title,
      description: quizRoom.quiz_description,
      timeLimit: quizRoom.time_limit || 0,
      shuffleQuestions: quizRoom.shuffle_questions,
      totalQuestions: quizRoom._count.quizquestionmappinginfo,
      totalAttempts: quizRoom._count.quizattemptinfo,
      passingScore: quizRoom?.passing_score || 0,
      passRate: quizRoom?.pass_rate || 0,
      averageScore: quizRoom?.average_score || 0,
      accessCode: quizRoom?.access_code || 'N/A',
      createdAt: quizRoom?.created_at,
      scheduledAt: quizRoom?.scheduled_at,
      status: quizRoom?.status,
      instructions: quizRoom?.instructions,
      isGeneral: quizRoom?.is_general,
      audiences: quizRoom?.audiences,
      averageScore: quizRoom?.average_score || 0,
      passRate: quizRoom?.pass_rate || 0,
      totalAttempts: quizRoom?.total_attempts || 0,
      totalPasses: quizRoom?.total_passes || 0,
      creator: {
        id: quizRoom?.userrolesinfo?.user_role_id,
        name: quizRoom?.userrolesinfo?.user_full_name,
        imageSrc: quizRoom?.userrolesinfo?.user_image_src,
        courseId: quizRoom?.userrolesinfo?.course_id,
        branchId: quizRoom?.userrolesinfo?.branch_id,
      },
      courseDetails: {
        courseId: quizRoom?.subjectsmappinginfo?.course_id,
        branchId: quizRoom?.subjectsmappinginfo?.branch_id,
        semesterId: quizRoom?.subjectsmappinginfo?.semester_id,
        subjectId: quizRoom?.subjectsmappinginfo?.subject_id,
        subjectName: quizRoom?.subjectsmappinginfo?.subjectinfo?.subject_name,
      },
    };

    return {
      metadata,
    };
  };

  /**
   * Get Quiz Room By Quiz ID
   * @param {number} quizId - The quiz ID
   * @param {number} userId - The user ID
   * @returns {Promise<Object>} The quiz room details
   */
  static getQuizRoomByQuizId = async (quizId, userId) => {
    try {
      const quizRoom = await prisma.quizroominfo.findUnique({
        where: { quiz_id: quizId },
        select: {
          quiz_id: true,
          quiz_title: true,
          quiz_description: true,
          course_id: true,
          branch_id: true,
          semester_id: true,
          passing_score: true,
          access_code: true,
          created_at: true,
          scheduled_at: true,
          status: true,
          instructions: true,
          is_general: true,
          audiences: true,
          average_score: true,
          pass_rate: true,
          total_attempts: true,
          total_passes: true,
          subjectsmappinginfo: {
            select: {
              subject_id: true,
              course_id: true,
              branch_id: true,
              semester_id: true,
              subjectinfo: {
                select: {
                  subject_id: true,
                  subject_name: true,
                },
              },
            },
          },
          time_limit: true,
          shuffle_questions: true,
          userrolesinfo: {
            select: {
              user_role_id: true,
              user_full_name: true,
              user_image_src: true,
              course_id: true,
              branch_id: true,
            },
          },
          _count: {
            select: {
              quizquestionmappinginfo: true,
              quizattemptinfo: true,
            },
          },
        },
      });

      if (quizRoom.status === QUIZ_STATUS.DELETED) {
        throw new CustomError('Quiz room is deleted', 404);
      }

      return this.formatQuizRoomResponse(quizRoom);
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Attempts Summary
   * @param {number} quizId - The quiz ID
   * @param {number} userId - The user ID
   * @returns {Promise<Object>} The quiz attempts summary
   */
  static getQuizAttemptsSummary = async (quizId, userId) => {
    try {
      const quizAttemptsSummary = await prisma.quizattemptinfo.findMany({
        where: {
          quiz_id: quizId,
        },
        select: {
          attempt_id: true,
          studentinfo: {
            select: {
              student_id: true,
              student_full_name: true,
            },
          },
          submitted_at: true,
          max_score: true,
          score: true,
          passed: true,
          is_graded: true,
        },
      });
      return quizAttemptsSummary;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Format quiz attempt summary response for client side
   * @param {Object} attemptSummary - Raw quiz attempt summary data from database
   * @returns {Object} Formatted quiz attempt summary data
   */
  static formatQuizAttemptSummaryResponse = (attemptSummary) => {
    if (!attemptSummary) {
      throw new CustomError('Quiz attempt not found', 404);
    }

    const { quiz_id, attempt_id, studentinfo, submitted_at, score, max_score, passed } =
      attemptSummary;

    // Flatten questions from mapping
    const allQuestions = attemptSummary.quizroominfo.quizquestionmappinginfo.map(
      (m) => m.quizquestionsinfo,
    );

    // Map answers by questionId for quick lookup
    const answerMap = new Map(attemptSummary.StudentAnswer.map((a) => [a.questionId, a]));

    let totalPossiblePoints = 0;
    let totalEarnedPoints = 0;
    let gradedCount = 0;

    const answers = allQuestions.map((question) => {
      const answer = answerMap.get(question.question_id);
      const isShortAnswer = question.question_type === 'SHORT_ANSWER';

      const earned = answer?.score || 0;
      totalPossiblePoints += question.question_points;
      totalEarnedPoints += earned;

      const isGraded = answer?.isCorrect !== null || answer?.manuallyGraded;
      if (isGraded) gradedCount++;

      return {
        questionId: question.question_id,
        questionText: question.question_text,
        questionType: question.question_type,
        points: {
          possible: question.question_points,
          earned,
        },
        studentResponse: {
          text: isShortAnswer
            ? answer?.textAnswer || null
            : question.quizoptionsinfo.find((opt) => opt.option_id === answer?.selectedOptionId)
                ?.option_text || null,
          optionId: answer?.selectedOptionId || null,
        },
        grading: {
          isCorrect: answer?.isCorrect ?? null,
          manuallyGraded: answer?.manuallyGraded || false,
          needsGrading: answer ? answer.isCorrect === null && !answer.manuallyGraded : false,
        },
        options: !isShortAnswer
          ? question.quizoptionsinfo.map((opt) => ({
              id: opt.option_id,
              text: opt.option_text,
              isCorrect: opt.is_correct,
              isSelected: opt.option_id === answer?.selectedOptionId,
            }))
          : [],
      };
    });

    const metadata = {
      quizId: quiz_id,
      attemptId: attempt_id,
      student: {
        id: studentinfo.student_id,
        name: studentinfo.student_full_name,
      },
      submittedAt: submitted_at,
    };

    const scoring = {
      currentScore: score,
      maxPossibleScore: max_score,
      passed,
      isFullyGraded: gradedCount === answers.length,
      pendingGrading: answers.length - gradedCount,
    };

    const statistics = {
      totalQuestions: answers.length,
      questionTypes: answers.reduce((acc, a) => {
        acc[a.questionType] = (acc[a.questionType] || 0) + 1;
        return acc;
      }, {}),
      gradingProgress: {
        graded: gradedCount,
        total: answers.length,
        percentageComplete: answers.length ? Math.round((gradedCount / answers.length) * 100) : 0,
      },
      scoreBreakdown: {
        totalPossiblePoints,
        pointsEarned: totalEarnedPoints,
        percentageScore: max_score ? Math.round((score / max_score) * 100) : 0,
      },
    };

    return { metadata, scoring, statistics, answers };
  };

  /**
   * Get Quiz Attempt Summary By ID
   * @param {number} quizId - The quiz ID
   * @param {number} attemptId - The attempt ID
   * @param {number} userId - The user ID
   * @returns {Promise<Object>} The quiz attempt summary
   */
  static getQuizAttemptSummaryById = async (quizId, attemptId, userId) => {
    try {
      const quizAttemptSummary = await prisma.quizattemptinfo.findUnique({
        where: { quiz_id: quizId, attempt_id: attemptId },
        select: {
          quiz_id: true,
          attempt_id: true,
          submitted_at: true,
          max_score: true,
          score: true,
          passed: true,
          studentinfo: {
            select: {
              student_id: true,
              student_full_name: true,
            },
          },
          StudentAnswer: {
            select: {
              questionId: true,
              isCorrect: true,
              selectedOptionId: true,
              manuallyGraded: true,
              textAnswer: true,
              score: true,
            },
          },
          quizroominfo: {
            select: {
              quizquestionmappinginfo: {
                orderBy: { question_id: 'asc' }, // ensures consistent question order
                select: {
                  quizquestionsinfo: {
                    select: {
                      question_id: true,
                      question_text: true,
                      question_type: true,
                      question_points: true,
                      quizoptionsinfo: {
                        orderBy: { option_id: 'asc' },
                        select: {
                          option_id: true,
                          option_text: true,
                          is_correct: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      return this.formatQuizAttemptSummaryResponse(quizAttemptSummary);
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Create Quiz
   * @param {Object} quizData - The quiz data
   * @param {number} userId - The user ID
   * @returns {Promise<Object>} The quiz details
   */
  static createQuiz = async (quizData, userId) => {
    try {
      const quiz = await prisma.quizroominfo.create({
        data: {
          quiz_title: quizData?.quizTitle,
          quiz_description: quizData?.quizDescription,
          subject_mapping_id: quizData?.subjectMappingId,
          time_limit: quizData?.timeLimit,
          passing_score: quizData?.passingScore,
          shuffle_questions: quizData?.shuffleQuestions,
          access_code: quizData?.accessCode,
          scheduled_at: quizData?.scheduledAt ? new Date(quizData.scheduledAt) : null,
          status: quizData?.scheduledAt ? QUIZ_STATUS.SCHEDULED : QUIZ_STATUS.DRAFT,
          creator_id: userId,
          is_general: quizData?.subjectMappingId ? false : quizData?.isGeneral,
          audiences: quizData?.audience
            ? {
                create: {
                  courseinfo: {
                    connect: { course_id: quizData?.audience?.courseId },
                  },
                  branchinfo: {
                    connect: { branch_id: quizData?.audience?.branchId },
                  },
                  semesterinfo: {
                    connect: { semester_id: quizData?.audience?.semesterId },
                  },
                },
              }
            : undefined,
        },
        include: {
          audiences: true,
        },
      });

      // If quiz is scheduled, add to queue for automatic activation
      if (quizData?.scheduledAt) {
        await scheduleQuizActivation({
          quizId: quiz.quiz_id,
          scheduledAt: quizData.scheduledAt,
          timeLimit: quizData.timeLimit,
        });
      }

      return quiz;
    } catch (error) {
      if (error.code === 'P2002') {
        throw new CustomError('Quiz already exists', 400);
      } else if (error.code === 'P2003') {
        throw new CustomError('Subject mapping does not exist', 400);
      } else if (error.code === 'P2025') {
        throw new CustomError('Subject mapping does not exist', 400);
      } else {
        throw new CustomError(error.message, error.statusCode);
      }
    }
  };

  /**
   * Get Quiz Questions
   * @param {number} quizId - The quiz ID
   * @param {number} userId - The user ID
   * @returns {Promise<Object>} The question details
   */
  static getQuizQuestions = async (quizId, userId) => {
    try {
      const quizQuestions = await prisma.quizroominfo.findUnique({
        where: {
          quiz_id: quizId,
        },
        select: {
          quiz_title: true,
          quiz_id: true,
          is_general: true,
          audiences: true,
          subjectsmappinginfo: {
            select: {
              subjectinfo: {
                select: {
                  subject_id: true,
                  subject_name: true,
                },
              },
            },
          },
          quizquestionmappinginfo: {
            select: {
              quizquestionsinfo: {
                select: {
                  question_id: true,
                  question_text: true,
                  question_type: true,
                  question_points: true,
                  quizoptionsinfo: {
                    select: {
                      option_text: true,
                      is_correct: true,
                    },
                  },
                  created_at: true,
                },
              },
            },
          },
        },
      });

      return {
        quizTitle: quizQuestions?.quiz_title,
        subjectName: quizQuestions?.subjectsmappinginfo?.subjectinfo?.subject_name,
        isGeneral: quizQuestions?.is_general,
        audience: quizQuestions?.audiences,
        questions: quizQuestions.quizquestionmappinginfo.map((question) => ({
          quizId,
          ...question.quizquestionsinfo,
        })),
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Add Question
   * @param {Object} questions - The questions
   * @param {number} quizId - The quiz ID
   * @param {number} userId - The user ID
   * @returns {Promise<Object>} The question details
   */
  static addQuestion = async (questions, quizId, userId) => {
    try {
      const subjectId = await prisma.quizroominfo.findUnique({
        where: {
          quiz_id: quizId,
        },
        select: {
          subject_mapping_id: true,
          subjectsmappinginfo: {
            select: {
              subject_id: true,
            },
          },
          is_general: true,
        },
      });

      if (!subjectId?.subject_mapping_id && !subjectId?.is_general) {
        throw new CustomError('Quiz room not configured properly', 404);
      }

      // throw new CustomError('Test Error', 400);
      // Start a transaction since we're making multiple related changes
      return await prisma.$transaction(async (tx) => {
        const createdQuestions = [];

        for (const question of questions) {
          // 1. Create the question
          const createdQuestion = await tx.quizquestionsinfo.create({
            data: {
              question_text: question.questionText,
              question_type: question.questionType,
              question_points: question.points,
              user_role_id: userId,
              subject_mapping_id: subjectId?.is_general ? null : subjectId?.subject_mapping_id,
              subject_id: subjectId?.is_general ? null : subjectId?.subjectsmappinginfo?.subject_id,
              // Create options if they exist
              quizoptionsinfo: question.questionOptions
                ? {
                    create: question.questionOptions.map((option) => ({
                      option_text: option.optionText,
                      is_correct: option.isCorrect,
                    })),
                  }
                : undefined,
              // Link to quiz
              quizquestionmappinginfo: {
                create: {
                  quiz_id: quizId,
                  question_points: question.points,
                  custom_instruction: question?.instructions,
                  difficulty_level: question?.level,
                },
              },
            },
            include: {
              quizoptionsinfo: true,
              quizquestionmappinginfo: true,
            },
          });

          createdQuestions.push(createdQuestion);
        }

        return createdQuestions;
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Update Quiz Status
   * @param {number} quizId - The quiz ID
   * @param {number} userId - The user ID
   * @param {string} status - The status
   * @param {string} scheduledAt - The scheduled at
   * @param {number} timeLimit - The time limit
   * @param {number} passingScore - The passing score
   * @param {string} instructions - The instructions
   * @returns {Promise<Object>} The quiz details
   */
  static updateQuizStatus = async (
    quizId,
    { title, status, scheduledAt, timeLimit, passingScore, instructions },
  ) => {
    try {
      const quiz = await prisma.quizroominfo.update({
        where: { quiz_id: quizId },
        data: {
          quiz_title: title,
          status,
          scheduled_at: scheduledAt,
          time_limit: timeLimit,
          passing_score: passingScore,
          instructions,
          // is_general: true,
        },
        include: {
          audiences: true,
          subjectsmappinginfo: true,
        },
      });

      // Handle scheduling based on status change
      if (status === QUIZ_STATUS.SCHEDULED && scheduledAt) {
        // Schedule or reschedule the quiz
        await rescheduleQuiz({
          quizId: quiz.quiz_id,
          quizTitle: quiz.quiz_title,
          scheduledAt: scheduledAt,
          timeLimit: timeLimit,
          groupIds: {
            courseId: quiz?.is_general
              ? quiz?.audiences?.[0]?.course_id
              : quiz?.subjectsmappinginfo?.course_id,
            branchId: quiz?.is_general
              ? quiz?.audiences?.[0]?.branch_id
              : quiz?.subjectsmappinginfo?.branch_id,
            semesterId: quiz?.is_general
              ? quiz?.audiences?.[0]?.semester_id
              : quiz?.subjectsmappinginfo?.semester_id,
          },
        });
      } else if (status === QUIZ_STATUS.ACTIVE) {
        // If manually activating, instant scheduling
        await rescheduleQuiz({
          quizId: quiz.quiz_id,
          quizTitle: quiz.quiz_title,
          scheduledAt: new Date(),
          timeLimit: timeLimit,
          groupIds: {
            courseId: quiz?.is_general
              ? quiz?.audiences?.[0]?.course_id
              : quiz?.subjectsmappinginfo?.course_id,
            branchId: quiz?.is_general
              ? quiz?.audiences?.[0]?.branch_id
              : quiz?.subjectsmappinginfo?.branch_id,
            semesterId: quiz?.is_general
              ? quiz?.audiences?.[0]?.semester_id
              : quiz?.subjectsmappinginfo?.semester_id,
          },
        });
        if (!quiz.scheduled_at) {
          throw new CustomError('Quiz is not scheduled yet', 400);
        }
      } else if (status === QUIZ_STATUS.COMPLETED || status === QUIZ_STATUS.DRAFT) {
        // Cancel any scheduled jobs if moving to completed or draft
        await cancelQuizSchedule(quizId);
      }

      return quiz;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Delete Quiz
   * @param {number} quizId - The quiz ID
   * @param {number} userId - The user ID
   * @returns {Promise<Object>} The quiz details
   */
  static deleteQuiz = async (quizId, userId) => {
    try {
      const quiz = await prisma.quizroominfo.update({
        where: { quiz_id: quizId },
        data: {
          status: QUIZ_STATUS.DELETED,
          deleted_at: new Date(),
        },
      });
      return quiz;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  static autoMarkQuiz = async (quizId) => {
    try {
      // Use the optimized version for better performance
      const result = await this.autoMarkQuizOptimized(quizId);
      //
      return result;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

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
          quiz_id: true,
          quiz_title: true,
          status: true,
          scheduled_at: true,
          passing_score: true,
          is_general: true,
          audiences: true,
          subjectsmappinginfo: {
            select: {
              course_id: true,
              branch_id: true,
              semester_id: true,
            },
          },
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
        throw new CustomError(
          'Quiz is not completed. Please mark the quiz as completed first',
          400,
        );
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

      const totalQuizScore = questions.reduce((total, q) => total + q.question_points, 0);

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
        const batchResults = await this.processBatch(
          attemptsBatch,
          questionMap,
          passingScore,
          totalQuizScore,
        );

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
        averageScore:
          results.length > 0
            ? results.reduce((sum, r) => sum + r.totalScore, 0) / results.length
            : 0,
        passingRate:
          results.length > 0 ? (results.filter((r) => r.passed).length / results.length) * 100 : 0,
      };

      await prisma.quizroominfo.update({
        where: { quiz_id: quizId },
        data: {
          average_score: statistics?.averageScore || 0,
          pass_rate: statistics?.passingRate || 0,
          total_attempts: statistics?.totalAttempts || 0, // if you added this col
          total_passes: statistics?.totalPassed || 0, // if you added this col
        },
      });

      return {
        success: true,
        totalAttempts: results.length,
        passingScore,
        statistics,
        quizId: quiz.quiz_id,
        quizTitle: quiz.quiz_title,
        groupId: {
          courseId: quiz.is_general
            ? quiz?.audiences?.[0]?.course_id
            : quiz?.subjectsmappinginfo?.course_id,
          branchId: quiz.is_general
            ? quiz?.audiences?.[0]?.branch_id
            : quiz?.subjectsmappinginfo?.branch_id,
          semesterId: quiz.is_general
            ? quiz?.audiences?.[0]?.semester_id
            : quiz?.subjectsmappinginfo?.semester_id,
        },
        results: results.map((r) => ({
          attemptId: r.attemptId,
          studentId: r.studentId,
          totalScore: r.totalScore,
          totalPossibleScore: r.totalPossibleScore,
          percentageScore: r.percentageScore,
          passed: r.passed,
          answers: r.answers,
        })),
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Process a batch of attempts
   * @private
   */
  static processBatch = async (attemptsBatch, questionMap, passingScore, totalQuizScore) => {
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
      const passed = totalScore >= passingScore;

      // Prepare attempt update
      attemptUpdates.push({
        attempt_id: attempt.attempt_id,
        score: totalScore,
        max_score: totalQuizScore,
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

    // Execute bulk updates in smaller transactions to avoid locks
    const TRANSACTION_BATCH_SIZE = 100;

    // Process answer updates in chunks
    for (let i = 0; i < answerUpdates.length; i += TRANSACTION_BATCH_SIZE) {
      const chunk = answerUpdates.slice(i, i + TRANSACTION_BATCH_SIZE);

      await prisma.$transaction(
        async (tx) => {
          for (const update of chunk) {
            await tx.studentAnswer.update({
              where: { id: update.id },
              data: {
                isCorrect: update.isCorrect,
                score: update.score,
                manuallyGraded: update.manuallyGraded,
              },
            });
          }
        },
        { timeout: 60000 },
      );
    }

    // Process attempt updates in chunks
    for (let i = 0; i < attemptUpdates.length; i += TRANSACTION_BATCH_SIZE) {
      const chunk = attemptUpdates.slice(i, i + TRANSACTION_BATCH_SIZE);

      await prisma.$transaction(
        async (tx) => {
          for (const update of chunk) {
            await tx.quizattemptinfo.update({
              where: { attempt_id: update.attempt_id },
              data: {
                score: update.score,
                max_score: update.max_score,
                passed: update.passed,
                is_graded: true,
              },
            });
          }
        },
        { timeout: 60000 },
      );
    }

    return batchResults;
  };

  /**
   * Update Question from question bank
   * @param {number} quizId - The quiz ID
   * @param {number[]} questionIds - The question IDs
   * @returns {Promise<Object>} The updated question
   */
  static updateQuestion = async (quizId, questionIds) => {
    try {
      const quiz = await prisma.quizquestionmappinginfo.createMany({
        data: questionIds.map((questionId) => ({
          quiz_id: quizId,
          question_id: questionId,
        })),
      });

      return quiz;
    } catch (error) {
      if (error.code === 'P2002') {
        throw new CustomError('Question already added', 409);
      }
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Delete Question
   * @param {number} quizId - The quiz ID
   * @param {number} questionId - The question ID
   * @returns {Promise<Object>} The deleted question
   */
  static deleteQuestion = async (quizId, questionId) => {
    try {
      const quiz = await prisma.quizquestionmappinginfo.delete({
        where: {
          quiz_id_question_id: {
            quiz_id: quizId,
            question_id: questionId,
          },
        },
      });

      return quiz;
    } catch (error) {
      if (error.code === 'P2025') {
        throw new CustomError('Question not found', 404);
      }

      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get Quiz Question Bank with pagination
   * @param {number} subjectId - The subject ID
   * @param {number} page - The page number (default: 1)
   * @param {number} limit - The number of items per page (default: 10)
   * @param {string} search - Optional search term for question text
   * @param {string} questionType - Optional filter by question type
   * @returns {Promise<Object>} The paginated question bank details
   */
  static getQuizQuestionBank = async (
    quizId,
    page = 1,
    limit = 1,
    search = '',
    questionType = QUESTION_TYPES.SINGLE_CHOICE,
  ) => {
    try {
      // Validate inputs
      const currentPage = Math.max(1, parseInt(page));
      const itemsPerPage = Math.min(100, Math.max(1, parseInt(limit))); // Max 100 items per page
      const skip = (currentPage - 1) * itemsPerPage;

      // Build where condition
      const whereCondition = {
        ...(search && {
          question_text: {
            contains: search,
            mode: 'insensitive',
          },
        }),
        ...(questionType && {
          question_type: questionType,
        }),
        quizquestionmappinginfo: {
          none: {
            quiz_id: quizId, // exclude questions already linked to this quiz
          },
        },
      };

      // Execute count and data queries in parallel for better performance
      const [totalCount, questions] = await Promise.all([
        // Get total count
        prisma.quizquestionsinfo.count({
          where: whereCondition,
        }),
        // Get paginated questions
        prisma.quizquestionsinfo.findMany({
          where: whereCondition,
          select: {
            question_id: true,
            question_type: true,
            question_points: true,
            question_text: true,
            question_image_src: true,
            created_at: true,
            userrolesinfo: {
              select: {
                user_role_id: true,
                user_full_name: true,
              },
            },
            quizoptionsinfo: {
              select: {
                option_id: true,
                option_text: true,
                is_correct: true,
              },
              orderBy: {
                option_id: 'asc',
              },
            },
            // _count: {
            //   select: {
            //     quizquestionmappinginfo: true, // Count how many quizzes use this question
            //   },
            // },
          },
          skip,
          take: itemsPerPage,
          orderBy: {
            created_at: 'desc', // Most recent questions first
          },
        }),
      ]);

      // Calculate pagination metadata
      const totalPages = Math.ceil(totalCount / itemsPerPage);
      const hasNextPage = currentPage < totalPages;
      const hasPrevPage = currentPage > 1;

      // Format questions for response
      const formattedQuestions = questions.map((question) => ({
        questionId: question.question_id,
        questionType: question.question_type,
        questionPoints: question.question_points,
        questionText: question.question_text,
        questionImageSrc: question.question_image_src,
        createdAt: question.created_at,
        updatedAt: question.updated_at,
        createdBy: {
          userId: question.userrolesinfo?.user_role_id,
          userName: question.userrolesinfo?.user_full_name,
        },
        options: question.quizoptionsinfo.map((option) => ({
          optionId: option.option_id,
          optionText: option.option_text,
          isCorrect: option.is_correct,
        })),
        usageCount: question?._count?.quizquestionmappinginfo || 0, // Number of quizzes using this question
      }));

      // Return paginated response
      return {
        questions: formattedQuestions,
        pagination: {
          total: totalCount,
          page: currentPage,
          limit: itemsPerPage,
          totalPages,
          hasNext: hasNextPage,
          hasPrev: hasPrevPage,
          nextPage: hasNextPage ? currentPage + 1 : null,
          prevPage: hasPrevPage ? currentPage - 1 : null,
        },
        filters: {
          quizId,
          search: search || null,
          questionType: questionType || null,
        },
      };
    } catch (error) {
      throw new CustomError(
        error.message || 'Failed to fetch question bank',
        error.statusCode || 500,
      );
    }
  };
}
