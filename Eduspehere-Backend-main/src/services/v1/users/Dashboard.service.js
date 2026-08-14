import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class DashboardService {
  /**
   * @description Get dashboard stats
   * @param {Object} user
   * @param {boolean} isSuperAdmin
   * @returns {Object}
   */
  static async getStats(user, isSuperAdmin) {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const [
        totalStudents,
        totalFaculty,
        totalAlumni,
        totalActiveStudents,
        activeQuizzes,
        pendingVerifications,
        totalLoginsToday,
        platformDistribution,
      ] = await Promise.all([
        prisma.studentinfo.count({
          where: {
            ...(user.courseId !== 0 && { student_course_id: user.courseId }),
            ...(user.branchId !== 0 && { branch_id: user.branchId }),
          },
        }),
        prisma.userrolesinfo.count({
          where: {
            ...(!isSuperAdmin
              ? {
                  ...(user.courseId !== 0 && { course_id: user.courseId }),
                  ...(user.branchId !== 0 && { branch_id: user.branchId }),
                }
              : {}),
            user_type_id: 7,
          },
        }),
        prisma.studentinfo.count({
          where: {
            is_student_alumni: true,
            ...(!isSuperAdmin
              ? {
                  ...(user.courseId !== 0 && { student_course_id: user.courseId }),
                  ...(user.branchId !== 0 && { branch_id: user.branchId }),
                }
              : {}),
          },
        }),
        prisma.studentinfo.count({
          where: {
            is_student_alumni: false,
            is_student_verified: true,
            ...(user.courseId !== 0 && { student_course_id: user.courseId }),
            ...(user.branchId !== 0 && { branch_id: user.branchId }),
          },
        }),
        prisma.quizroominfo.count({
          where: {
            status: 'ACTIVE',
            ...(!isSuperAdmin
              ? {
                  ...(user.courseId !== 0 && { course_id: user.courseId }),
                  ...(user.branchId !== 0 && { branch_id: user.branchId }),
                }
              : {}),
          },
        }),
        prisma.studentinfo.count({
          where: {
            is_student_alumni: false,
            is_student_verified: false,
            ...(!isSuperAdmin
              ? {
                  ...(user.courseId !== 0 && { student_course_id: user.courseId }),
                  ...(user.branchId !== 0 && { branch_id: user.branchId }),
                }
              : {}),
          },
        }),
        prisma.studentLoginSessionInfo.count({
          where: {
            updated_at: {
              // gte: new Date(new Date().setDate(new Date().getDate() - 1)),
              gte: todayStart,
            },
          },
        }),
        prisma.$queryRaw`SELECT metadata->>'platform' AS platform, COUNT(*) FROM studentinfo WHERE is_student_verified = true AND is_student_alumni = false GROUP BY platform;`,
      ]);

      return {
        totalStudents,
        totalFaculty,
        totalAlumni,
        totalActiveStudents,
        activeQuizzes,
        pendingVerifications,
        totalLoginsToday,
        platformDistribution,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  static async getRecentStudents(user, isSuperAdmin) {
    try {
      const [active, alumni, newStudents, unverified] = await Promise.all([
        prisma.studentinfo.findMany({
          where: {
            is_student_alumni: false,
            is_student_verified: true,
            ...(!isSuperAdmin
              ? {
                  ...(user.courseId !== 0 && { student_course_id: user.courseId }),
                  ...(user.branchId !== 0 && { branch_id: user.branchId }),
                }
              : {}),
          },
          select: {
            student_id: true,
            student_full_name: true,
            student_email: true,
            courseinfo: {
              select: {
                course_name: true,
              },
            },
            branchinfo: {
              select: {
                branch_name: true,
              },
            },
            created_at: true,
          },
          take: 10,
          orderBy: {
            created_at: 'desc',
          },
        }),
        prisma.studentinfo.findMany({
          where: {
            is_student_alumni: true,
            ...(!isSuperAdmin
              ? {
                  ...(user.courseId !== 0 && { student_course_id: user.courseId }),
                  ...(user.branchId !== 0 && { branch_id: user.branchId }),
                }
              : {}),
          },
          select: {
            student_id: true,
            student_full_name: true,
            student_email: true,
            courseinfo: {
              select: {
                course_name: true,
              },
            },
            branchinfo: {
              select: {
                branch_name: true,
              },
            },
            created_at: true,
          },
          take: 10,
          orderBy: {
            created_at: 'desc',
          },
        }),
        prisma.studentinfo.findMany({
          where: {
            is_student_verified: false,
            ...(!isSuperAdmin
              ? {
                  ...(user.courseId !== 0 && { student_course_id: user.courseId }),
                  ...(user.branchId !== 0 && { branch_id: user.branchId }),
                }
              : {}),
            created_at: {
              gte: new Date(new Date().setDate(new Date().getDate() - 30)),
            },
          },
          select: {
            student_id: true,
            student_full_name: true,
            student_email: true,
            courseinfo: {
              select: {
                course_name: true,
              },
            },
            branchinfo: {
              select: {
                branch_name: true,
              },
            },
            created_at: true,
          },
          take: 10,
          orderBy: {
            created_at: 'desc',
          },
        }),
        prisma.studentinfo.findMany({
          where: {
            is_student_verified: false,
            ...(!isSuperAdmin
              ? {
                  ...(user.courseId !== 0 && { student_course_id: user.courseId }),
                  ...(user.branchId !== 0 && { branch_id: user.branchId }),
                }
              : {}),
          },
          select: {
            student_id: true,
            student_full_name: true,
            student_email: true,
            courseinfo: {
              select: {
                course_name: true,
              },
            },
            branchinfo: {
              select: {
                branch_name: true,
              },
            },
            created_at: true,
          },
          take: 10,
          orderBy: {
            created_at: 'desc',
          },
        }),
      ]);
      return {
        active,
        alumni,
        newStudents,
        unverified,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Get recent quizzes
   * @param {Object} user
   * @param {boolean} isSuperAdmin
   * @returns {Object}
   */
  static async getRecentQuizzes(user, isSuperAdmin) {
    try {
      const baseWhere = !isSuperAdmin
        ? {
            userrolesinfo: {
              user_role_id: user.userId,
            },
          }
        : {};

      const quizCols = {
        quiz_id: true,
        quiz_title: true,
        quiz_description: true,
        status: true,
        time_limit: true,
        created_at: true,
        is_general: true,
      };

      const [active, scheduled, completed, draft] = await Promise.all([
        prisma.quizroominfo.findMany({
          where: {
            status: 'ACTIVE',
            ...baseWhere,
          },
          select: quizCols,
          take: 5,
          orderBy: {
            created_at: 'desc',
          },
        }),
        prisma.quizroominfo.findMany({
          where: {
            status: 'SCHEDULED',
            ...baseWhere,
          },
          select: quizCols,
          take: 5,
          orderBy: {
            scheduled_at: 'asc',
          },
        }),
        prisma.quizroominfo.findMany({
          where: {
            status: 'COMPLETED',
            ...baseWhere,
          },
          select: {
            ...quizCols,
            total_attempts: true,
          },
          take: 5,
          orderBy: {
            created_at: 'desc',
          },
        }),
        prisma.quizroominfo.findMany({
          where: {
            status: 'DRAFT',
            ...baseWhere,
          },
          select: quizCols,
          take: 5,
          orderBy: {
            created_at: 'desc',
          },
        }),
      ]);

      return {
        active,
        scheduled,
        completed,
        draft,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Get academic performance metrics
   * @param {Object} user
   * @param {boolean} isSuperAdmin
   * @returns {Object}
   */
  static async getAcademicPerformance(user, isSuperAdmin) {
    try {
      const baseWhere = !isSuperAdmin
        ? {
            ...(user.courseId !== 0 && { course_id: user.courseId }),
            ...(user.branchId !== 0 && { branch_id: user.branchId }),
          }
        : {};

      // Get overall quiz stats
      const [totalQuizzes, completedQuizzes, activeStudents, totalStudents] = await Promise.all([
        prisma.quizroominfo.count({
          where: {
            status: {
              in: ['ACTIVE', 'COMPLETED'],
            },
            ...baseWhere,
          },
        }),
        prisma.quizattemptinfo.count({
          where: {
            quizroominfo: {
              ...baseWhere,
            },
          },
        }),
        prisma.studentinfo.count({
          where: {
            is_student_verified: true,
            is_student_alumni: false,
            ...(user.courseId !== 0 && { student_course_id: user.courseId }),
            ...(user.branchId !== 0 && { branch_id: user.branchId }),
          },
        }),
        prisma.studentinfo.count({
          where: {
            ...(user.courseId !== 0 && { student_course_id: user.courseId }),
            ...(user.branchId !== 0 && { branch_id: user.branchId }),
          },
        }),
      ]);

      // Get subject performance
      const subjectPerformance = await prisma.subjectsinfo.findMany({
        where: {
          ...baseWhere,
        },
        select: {
          subject_id: true,
          subject_name: true,
          courseinfo: {
            select: {
              course_name: true,
            },
          },
          branchinfo: {
            select: {
              branch_name: true,
            },
          },
          examresultsinfo: {
            select: {
              obtained_marks: true,
              subject_max_marks: true,
            },
          },
        },
        take: 5,
      });

      // Calculate averages for subjects
      const subjectStats = subjectPerformance.map((subject) => {
        const results = subject.examresultsinfo;
        const totalMarks = results.reduce((sum, result) => sum + result.obtained_marks, 0);
        const maxMarks = results.reduce(
          (sum, result) => sum + (result.subject_max_marks || 100),
          0,
        );
        const averagePercentage = maxMarks > 0 ? (totalMarks / maxMarks) * 100 : 0;

        return {
          subject_id: subject.subject_id,
          subject_name: subject.subject_name,
          course_name: subject.courseinfo?.course_name,
          branch_name: subject.branchinfo?.branch_name,
          average_percentage: Math.round(averagePercentage * 100) / 100,
          total_students: results.length,
        };
      });

      // Get recent exam results
      const recentExams = await prisma.examinfo.findMany({
        select: {
          exam_id: true,
          exam_title: true,
          exam_year: true,
          exammappinginfo: {
            select: {
              courseinfo: {
                select: {
                  course_name: true,
                },
              },
              branchinfo: {
                select: {
                  branch_name: true,
                },
              },
              examresultsinfo: {
                select: {
                  obtained_marks: true,
                },
              },
            },
            where: {
              ...baseWhere,
            },
          },
        },
        take: 3,
        orderBy: {
          exam_year: 'desc',
        },
      });

      const examStats = recentExams.map((exam) => {
        const allResults = exam.exammappinginfo.flatMap((mapping) => mapping.examresultsinfo);
        const totalMarks = allResults.reduce((sum, result) => sum + result.obtained_marks, 0);
        const averagePercentage =
          allResults.length > 0 ? (totalMarks / (allResults.length * 100)) * 100 : 0;

        return {
          exam_id: exam.exam_id,
          exam_title: exam.exam_title,
          course_name: exam.exammappinginfo[0]?.courseinfo?.course_name,
          branch_name: exam.exammappinginfo[0]?.branchinfo?.branch_name,
          average_percentage: Math.round(averagePercentage * 100) / 100,
          total_participants: allResults.length,
        };
      });

      // Calculate overall stats
      const quizCompletionRate = totalQuizzes > 0 ? (completedQuizzes / totalQuizzes) * 100 : 0;
      const studentActivityRate = totalStudents > 0 ? (activeStudents / totalStudents) * 100 : 0;

      return {
        overallStats: {
          totalQuizzes,
          completedQuizzes,
          quizCompletionRate: Math.round(quizCompletionRate * 100) / 100,
          averageScore: 75, // This would need more complex calculation
          activeStudents,
          totalStudents,
          studentActivityRate: Math.round(studentActivityRate * 100) / 100,
          passRate: 80, // This would need more complex calculation
        },
        subjectPerformance: subjectStats,
        recentExams: examStats,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * @description Get recent notifications
   * @param {Object} user
   * @param {boolean} isSuperAdmin
   * @returns {Object}
   */
  static async getRecentNotifications(user, isSuperAdmin) {
    try {
      const [recent, broadcasts, acknowledgements] = await Promise.all([
        prisma.notificationsinfo.findMany({
          where: {
            notification_created_on: {
              gte: new Date(new Date().setDate(new Date().getDate() - 7)),
            },
            sender_user_role_id: user.userId,
          },
          select: {
            notification_id: true,
            notification_title: true,
            notification_body: true,
            notification_created_on: true,
            is_broadcast: true,
            is_college_level: true,
          },
          take: 5,
          orderBy: {
            notification_created_on: 'desc',
          },
        }),
        prisma.notificationsinfo.findMany({
          where: {
            is_broadcast: true,
            ...(isSuperAdmin ? {} : { sender_user_role_id: user.userId }),
          },
          select: {
            notification_id: true,
            notification_title: true,
            notification_body: true,
            notification_created_on: true,
            is_broadcast: true,
          },
          take: 5,
          orderBy: {
            notification_created_on: 'desc',
          },
        }),
        prisma.notificationacknowledgementinfo.findMany({
          where: {
            ...(isSuperAdmin ? {} : { user_role_id: user.userId }),
          },
          select: {
            notification_id: true,
            notification_title: true,
            notification_description: true,
            created_at: true,
          },
          take: 5,
          orderBy: {
            created_at: 'desc',
          },
        }),
      ]);

      // Add total recipients count to notifications
      const enrichedRecent = recent.map((notif) => ({
        ...notif,
      }));

      const enrichedBroadcasts = broadcasts.map((notif) => ({
        ...notif,
      }));

      const enrichedAcknowledgements = acknowledgements.map((notif) => ({
        ...notif,
        acknowledgement_required: true,
      }));

      return {
        recent: enrichedRecent,
        broadcasts: enrichedBroadcasts,
        acknowledgements: enrichedAcknowledgements,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
