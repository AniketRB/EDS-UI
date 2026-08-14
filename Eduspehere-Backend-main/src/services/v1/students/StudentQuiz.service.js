import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { QUIZ_STATUS } from '@/utils/constants/app.constant.js';

export class StudentQuizService {
  static formatQuizRoomResponse = (quizRoom) => {
    const response = {
      quizId: quizRoom.quiz_id,
      quizTitle: quizRoom.quiz_title,
      quizDescription: quizRoom.quiz_description,
      timeLimit: quizRoom.time_limit,
      passingScore: quizRoom.passing_score,
      accessCode: quizRoom.access_code,
      isGeneral: quizRoom.is_general,
      audiences: quizRoom.audiences,
      subject: {
        subjectId: quizRoom?.subjectsmappinginfo?.subject_id,
        subjectCode: quizRoom?.subjectsmappinginfo?.subjectinfo?.subject_code,
        subjectName: quizRoom?.subjectsmappinginfo?.subjectinfo?.subject_name,
      },
      scheduledAt: quizRoom.scheduled_at,
      status: quizRoom.status,
      user: {
        fullName: quizRoom.userrolesinfo.user_full_name,
        imageSrc: quizRoom.userrolesinfo.user_image_src,
      },
      createdAt: quizRoom.created_at,
      isAttempted: quizRoom.quizattemptinfo?.[0] ? true : false,
    };
    delete response.subjectsmappinginfo;
    return response;
  };

  /**
   * Get all quizzes for a course
   * @param {number} courseId
   * @param {number} branchId
   * @param {number} semesterId
   * @returns {Promise<Array>}
   */
  static getAllQuizzes = async (courseId, branchId, semesterId, studentId) => {
    console.log(courseId, branchId, semesterId, studentId);
    try {
      const quizzes = await prisma.quizroominfo.findMany({
        where: {
          OR: [
            // 1️⃣ Subject-specific quizzes
            {
              is_general: false,
              subjectsmappinginfo: {
                course_id: courseId,
                branch_id: {
                  in: [0, branchId],
                },
                semester_id: semesterId,
              },
            },
            // 2️⃣ General quizzes (audience-based)
            {
              is_general: true,
              audiences: {
                some: {
                  course_id: courseId,
                  branch_id: {
                    in: [0, branchId],
                  },
                  semester_id: semesterId,
                },
              },
            },
          ],
          status: {
            in: [QUIZ_STATUS.SCHEDULED, QUIZ_STATUS.ACTIVE, QUIZ_STATUS.COMPLETED],
          },
        },
        select: {
          quiz_id: true,
          quiz_title: true,
          quiz_description: true,
          time_limit: true,
          passing_score: true,
          access_code: true,
          is_general: true,
          audiences: true,
          subjectsmappinginfo: {
            select: {
              subject_id: true,
              subjectinfo: {
                select: {
                  subject_code: true,
                  subject_name: true,
                },
              },
            },
          },
          scheduled_at: true,
          status: true,
          userrolesinfo: {
            select: {
              user_full_name: true,
              user_image_src: true,
            },
          },
          quizattemptinfo: {
            where: {
              student_id: studentId,
            },
            select: {
              attempt_id: true,
            },
          },
          created_at: true,
        },
      });
      const formattedQuizzes = quizzes.map((quiz) => this.formatQuizRoomResponse(quiz));

      // Group by status
      const groupedQuizzes = formattedQuizzes.reduce((acc, quiz) => {
        if (!acc[quiz.status]) {
          acc[quiz.status] = [];
        }
        acc[quiz.status].push(quiz);
        return acc;
      }, {});

      return groupedQuizzes;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get upcoming quizzes for a course
   * @param {number} courseId
   * @param {number} branchId
   * @param {number} semesterId
   * @returns {Promise<Array>}
   */
  static getUpcomingQuizzes = async (courseId, branchId, semesterId) => {
    try {
      const quizzes = await prisma.quizroominfo.findMany({
        where: {
          subjectsmappinginfo: {
            course_id: courseId,
            ...(semesterId == 1 || semesterId == 2 ? { branch_id: 0 } : { branch_id: branchId }),
            semester_id: semesterId,
          },
          status: {
            in: [QUIZ_STATUS.SCHEDULED, QUIZ_STATUS.ACTIVE],
          },
          scheduled_at: {
            gte: new Date(),
          },
        },
        select: {
          quiz_id: true,
          quiz_title: true,
          quiz_description: true,
          time_limit: true,
          scheduled_at: true,
          status: true,
          userrolesinfo: {
            select: {
              user_full_name: true,
            },
          },
          created_at: true,
        },
      });
      return quizzes;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get completed quizzes for a course
   * @param {number} courseId
   * @param {number} branchId
   * @param {number} semesterId
   * @returns {Promise<Array>}
   */
  static getCompletedQuizzes = async (courseId, branchId, semesterId) => {
    try {
      const quizzes = await prisma.quizroominfo.findMany({
        where: {
          subjectsmappinginfo: {
            course_id: courseId,
            ...(semesterId == 1 || semesterId == 2 ? { branch_id: 0 } : { branch_id: branchId }),
            semester_id: semesterId,
          },
          status: {
            in: [QUIZ_STATUS.COMPLETED],
          },
        },
        select: {
          quiz_id: true,
          quiz_title: true,
          quiz_description: true,
          time_limit: true,
          scheduled_at: true,
          status: true,
          userrolesinfo: {
            select: {
              user_full_name: true,
            },
          },
          quizattemptinfo: {
            select: {
              student_id: true,
            },
          },
          created_at: true,
        },
      });
      return quizzes;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get a specific quiz room by ID
   * @param {number} quizId
   * @returns {Promise<Object>}
   */
  static getQuizRoom = async (quizId) => {
    try {
      const quizRoom = await prisma.quizroominfo.findUnique({
        where: { quiz_id: quizId },
        select: {
          quiz_id: true,
          quiz_title: true,
          quiz_description: true,
          time_limit: true,
          passing_score: true,
          scheduled_at: true,
          status: true,
          instructions: true,
          is_general: true,
          audiences: true,
          subjectsmappinginfo: {
            select: {
              subject_id: true,
              course_id: true,
              branch_id: true,
              semester_id: true,
              subjectinfo: {
                select: {
                  subject_code: true,
                  subject_name: true,
                },
              },
            },
          },
          userrolesinfo: {
            select: {
              user_image_src: true,
              user_full_name: true,
            },
          },
          _count: {
            select: {
              quizquestionmappinginfo: true,
            },
          },
          created_at: true,
        },
      });

      if (!quizRoom) {
        throw new CustomError('Quiz room not found', 404);
      }

      if ([QUIZ_STATUS.ARCHIVED, QUIZ_STATUS.DRAFT].includes(quizRoom.status)) {
        throw new CustomError('Quiz room is not available.', 400);
      }

      const formattedQuizRoom = this.formatQuizRoomResponse(quizRoom);
      // Question count
      formattedQuizRoom.questionCount = quizRoom._count.quizquestionmappinginfo;
      formattedQuizRoom.instructions = quizRoom.instructions;
      formattedQuizRoom.courseId = quizRoom.is_general
        ? quizRoom.audiences[0].course_id
        : quizRoom?.subjectsmappinginfo?.course_id;
      formattedQuizRoom.branchId = quizRoom.is_general
        ? quizRoom.audiences[0].branch_id
        : quizRoom?.subjectsmappinginfo?.branch_id;
      formattedQuizRoom.semesterId = quizRoom.is_general
        ? quizRoom.audiences[0].semester_id
        : quizRoom?.subjectsmappinginfo?.semester_id;

      return formattedQuizRoom;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Get all questions for a specific quiz
   * @param {number} quizId
   * @param {boolean} live - If false, means questions are not required for an active quiz
   * @returns {Promise<Array>}
   */
  static getQuizQuestions = async (quizId, live) => {
    try {
      const quizQuestions = await prisma.quizquestionmappinginfo.findMany({
        where: {
          quiz_id: quizId,
          quizroominfo: { status: live ? QUIZ_STATUS.ACTIVE : QUIZ_STATUS.COMPLETED },
        },
        select: {
          quizroominfo: {
            select: {
              shuffle_questions: true,
            },
          },
          quizquestionsinfo: {
            select: {
              question_id: true,
              question_text: true,
              question_image_src: true,
              question_type: true,
              quizoptionsinfo: {
                select: {
                  option_id: true,
                  option_text: true,
                },
              },
              question_points: true,
            },
          },
        },
      });

      if (quizQuestions.length === 0) {
        throw new CustomError('Quiz questions not found or quiz is not active.', 404);
      }

      return {
        questions: quizQuestions.map((question) => question.quizquestionsinfo),
        shuffleQuestions: quizQuestions?.quizroominfo?.shuffle_questions || true,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  static getQuizSubmissionStatus = async (quizId, studentId) => {
    try {
      // 1. Verify quiz exists and is active
      const quiz = await prisma.quizroominfo.findUnique({
        where: {
          quiz_id: quizId,
          status: QUIZ_STATUS.ACTIVE,
        },
        select: {
          quiz_id: true,
          quiz_title: true,
          time_limit: true,
          scheduled_at: true,
        },
      });

      if (!quiz) {
        throw new CustomError('Quiz not found or not active', 404);
      }

      // Check if quiz time has expired (with 1 minute grace period)
      if (quiz.scheduled_at && quiz.time_limit) {
        const endTime = new Date(quiz.scheduled_at.getTime() + quiz.time_limit * 60000 + 60000);
        if (new Date() > endTime) {
          throw new CustomError('Quiz time has expired. Submissions are no longer accepted.', 400);
        }
      }

      // 2. Check if student has already attempted this quiz
      const existingAttempt = await prisma.quizattemptinfo.findUnique({
        where: {
          student_id_quiz_id: {
            student_id: studentId,
            quiz_id: quizId,
          },
        },
      });

      if (existingAttempt) {
        throw new CustomError('You have already attempted this quiz', 400);
      }

      return {
        quizId: quizId,
        quizTitle: quiz.quiz_title,
        timeLimit: quiz.time_limit,
        scheduledAt: quiz.scheduled_at,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Submit a quiz attempt (original logic - now called by worker)
   * @param {number} quizId
   * @param {Array} answers
   * @param {number} studentId
   * @returns {Promise<Object>}
   */
  static submitQuiz = async (quizId, answers, studentId) => {
    try {
      return await prisma.$transaction(async (tx) => {
        // 2. Check if student has already attempted this quiz
        const existingAttempt = await tx.quizattemptinfo.findUnique({
          where: {
            student_id_quiz_id: {
              student_id: studentId,
              quiz_id: quizId,
            },
          },
        });

        if (existingAttempt) {
          throw new CustomError('You have already attempted this quiz', 400);
        }

        // 3. Create a new attempt
        const attempt = await tx.quizattemptinfo.create({
          data: {
            quiz_id: quizId,
            student_id: studentId,
            submitted_at: new Date(),
            score: 0, // Initial score, will be updated by grading
            max_score: 0, // Will be set during grading
            passed: false, // Will be determined during grading
            is_graded: false,
          },
          select: {
            attempt_id: true,
            submitted_at: true,
            quiz_id: true,
            quizroominfo: {
              select: {
                quiz_title: true,
              },
            },
          },
        });

        // 4. Store student answers without calculating correctness
        await tx.studentAnswer.createMany({
          data: answers.map((answer) => ({
            attemptId: attempt.attempt_id,
            questionId: answer.questionId,
            selectedOptionId: answer.optionId || null,
            textAnswer: answer.textAnswer || null,
            isCorrect: null,
            score: null,
            manuallyGraded: false,
          })),
        });

        return {
          attemptId: attempt.attempt_id,
          submittedAt: attempt.submitted_at,
          quizId: quizId,
          quizTitle: attempt.quizroominfo.quiz_title,
        };
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Get all quiz attempts for a student
   * @param {number} studentId
   * @returns {Promise<Array>}
   */
  static getAllQuizAttempts = async (studentId) => {
    try {
      const quizAttempts = await prisma.quizattemptinfo.findMany({
        where: { student_id: studentId, quizroominfo: { status: QUIZ_STATUS.COMPLETED } },
        select: {
          attempt_id: true,
          quiz_id: true,
          score: true,
          max_score: true,
          passed: true,
          is_graded: true,
          submitted_at: true,
          quizroominfo: {
            select: {
              quiz_title: true,
              scheduled_at: true,
              time_limit: true,
              passing_score: true,
              _count: {
                select: {
                  quizquestionmappinginfo: true,
                },
              },
            },
          },
        },
      });

      // ✅ Format the response
      return quizAttempts.map((attempt) => {
        return {
          attemptId: attempt.attempt_id,
          quizId: attempt.quiz_id,
          score: attempt.score,
          maxScore: attempt.max_score,
          passingScore: attempt.quizroominfo.passing_score,
          passed: attempt.passed,
          isGraded: attempt.is_graded,
          submittedAt: attempt.submitted_at,

          quiz: {
            title: attempt.quizroominfo.quiz_title,
            scheduledAt: attempt.quizroominfo.scheduled_at,
            timeLimit: attempt.quizroominfo.time_limit,
            totalQuestions: attempt.quizroominfo._count.quizquestionmappinginfo,
          },
        };
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };

  /**
   * Format quiz attempt response for client side
   * @param {Object} quizAttempt - Raw quiz attempt data from database
   * @returns {Object} Formatted quiz attempt data
   */
  static formatQuizAttemptResponse = (quizAttempt) => {
    if (!quizAttempt) {
      throw new CustomError('Quiz attempt not found', 404);
    }

    // Format quiz metadata
    const quizMetadata = {
      attemptId: quizAttempt?.attempt_id,
      quizId: quizAttempt?.quiz_id,
      title: quizAttempt?.quizroominfo?.quiz_title,
      isGeneral: quizAttempt?.quizroominfo?.is_general,
      passingScore: quizAttempt?.quizroominfo?.passing_score,
      audiences: quizAttempt?.quizroominfo?.audiences,
      subject: {
        name: quizAttempt?.quizroominfo?.subjectsmappinginfo?.subjectinfo?.subject_name,
        code: quizAttempt?.quizroominfo?.subjectsmappinginfo?.subjectinfo?.subject_code,
      },
      scheduledAt: quizAttempt?.quizroominfo?.scheduled_at,
      timeLimit: quizAttempt?.quizroominfo?.time_limit,
      totalQuestions: quizAttempt?.quizroominfo?._count?.quizquestionmappinginfo,
    };

    // Format attempt details
    const attemptDetails = {
      submittedAt: quizAttempt?.submitted_at,
      score: quizAttempt?.score,
      maxScore: quizAttempt?.max_score,
      passingScore: quizAttempt?.quizroominfo?.passing_score,
      passed: quizAttempt?.passed,
      isGraded: quizAttempt?.StudentAnswer.every(
        (answer) => answer.isCorrect !== null || answer.manuallyGraded,
      ),
    };

    /// Get all quiz questions
    const allQuestions = quizAttempt?.quizroominfo?.quizquestionmappinginfo?.map(
      (q) => q.quizquestionsinfo,
    );

    // Map answers by questionId for quick lookup
    const answersMap = new Map(quizAttempt?.StudentAnswer?.map((a) => [a.questionId, a]));

    // Build unified answers array
    const answers = allQuestions?.map((question) => {
      const studentAnswer = answersMap.get(question?.question_id);

      return {
        questionId: question?.question_id,
        questionText: question?.question_text,
        questionType: question?.question_type,
        points: question?.question_points,
        studentResponse: studentAnswer
          ? question?.question_type === 'SHORT_ANSWER'
            ? studentAnswer?.textAnswer
            : question?.quizoptionsinfo.find(
                (opt) => opt.option_id === studentAnswer?.selectedOptionId,
              )?.option_text
          : null,
        isCorrect: studentAnswer ? studentAnswer?.isCorrect : null,
        score: studentAnswer ? studentAnswer?.score : 0,
        manuallyGraded: studentAnswer ? studentAnswer?.manuallyGraded : false,
        options: question?.quizoptionsinfo?.map((opt) => ({
          id: opt?.option_id,
          text: opt?.option_text,
          isSelected: studentAnswer ? opt?.option_id === studentAnswer?.selectedOptionId : false,
          isCorrect: opt?.is_correct,
        })),
      };
    });

    return {
      metadata: quizMetadata,
      attempt: attemptDetails,
      answers,
    };
  };

  /**
   * Get a specific quiz attempt by ID
   * @param {number} attemptId
   * @param {number} studentId
   * @returns {Promise<Object>}
   */
  static getQuizAttempt = async (attemptId, studentId) => {
    try {
      const quizAttempt = await prisma.quizattemptinfo.findUnique({
        where: { attempt_id: attemptId, student_id: studentId },
        select: {
          attempt_id: true,
          quiz_id: true,
          score: true,
          max_score: true,
          passed: true,
          is_graded: true,
          submitted_at: true,
          quizroominfo: {
            select: {
              quiz_title: true,
              scheduled_at: true,
              time_limit: true,
              is_general: true,
              audiences: true,
              passing_score: true,
              subjectsmappinginfo: {
                select: {
                  subjectinfo: {
                    select: {
                      subject_id: true,
                      subject_name: true,
                      subject_code: true,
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
                          option_id: true,
                          option_text: true,
                          is_correct: true,
                        },
                      },
                    },
                  },
                },
              },
              _count: {
                select: {
                  quizquestionmappinginfo: true,
                },
              },
            },
          },
          StudentAnswer: {
            select: {
              questionId: true,
              selectedOptionId: true,
              textAnswer: true,
              isCorrect: true,
              score: true,
              manuallyGraded: true,
            },
          },
        },
      });

      return this.formatQuizAttemptResponse(quizAttempt);
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  };
}
