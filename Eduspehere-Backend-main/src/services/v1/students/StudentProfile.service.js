import { prisma } from '@/config/app.config.js';
import { AwsS3Service } from '@/services/core/AwsS3.service.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { PRISMA_ERROR_CODES } from '@/utils/constants/app.constant.js';
import { DataConstant } from '@/utils/constants/data.constant.js';
export class StudentProfileService {
  /**
   * Get Student Profile
   * @param {number} studentId
   * @returns {Promise<Object>}
   */
  static async getStudentProfile(studentId, filters) {
    try {
      const student = await prisma.studentinfo.findUnique({
        where: { student_id: studentId },
        select: {
          ...DataConstant.FULL_STUDENT_PROFILE_SELECT,
          student_course_id: true,
          student_university_id: true,
          is_student_verified: true,
          is_student_alumni: true,
          branch_id: true,
          semester_id: true,
          subscription_token: true,
          growthmetertimeline: {
            select: {
              value: true,
              remarks: true,
              created_at: true,
            },
            take: 1,
            orderBy: {
              created_at: 'desc',
            },
          },
        },
      });

      student.growthData = {
        value: student.growthmetertimeline?.[0]?.value || 0,
        remarks: student.growthmetertimeline?.[0]?.remarks || '',
        createdAt: student.growthmetertimeline?.[0]?.created_at || '',
      };

      delete student.growthmetertimeline;

      return student;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  static async getStudentProfileWithNeighbors(studentId, filters) {
    try {
      const {
        courseId,
        branchId,
        isFirstYearFaculty,
        semesterId,
        yearRange,
        search,
        order = 'desc',
        isActive,
        isAlumni,
      } = filters;

      // Build raw clauses for each column
      const rawClauses = [];
      if (courseId && courseId !== 0) rawClauses.push(`student_course_id = ${courseId}`);
      if (branchId && branchId !== 0) rawClauses.push(`branch_id = ${branchId}`);
      if (isFirstYearFaculty && !semesterId) rawClauses.push(`semester_id IN (1, 2)`);
      if (semesterId) rawClauses.push(`semester_id = ${semesterId}`);
      if (typeof isActive === 'boolean') rawClauses.push(`is_student_verified = ${isActive}`);
      if (typeof isAlumni === 'boolean') rawClauses.push(`is_student_alumni = ${isAlumni}`);
      if (yearRange) rawClauses.push(`course_admission_year = '${yearRange}'`);

      if (search) {
        const searchNumber = parseInt(search);
        const searchConditions = [
          `LOWER(student_full_name) LIKE LOWER('%${search}%')`,
          `LOWER(student_email) LIKE LOWER('%${search}%')`,
          `contact_primary_number LIKE '%${search}%'`,
        ];
        if (!isNaN(searchNumber)) searchConditions.push(`student_id = ${searchNumber}`);
        rawClauses.push(`(${searchConditions.join(' OR ')})`);
      }

      // Build WHERE clause with alias
      const buildWhereSQL = (alias) =>
        rawClauses.length
          ? 'WHERE ' +
            rawClauses
              .map((c) => {
                // Prepend alias to column names only
                return c.replace(
                  /\b(student_course_id|branch_id|semester_id|is_student_verified|is_student_alumni|course_admission_year|student_full_name|student_email|contact_primary_number|student_id)\b/g,
                  `${alias}.$1`,
                );
              })
              .join(' AND ')
          : '';

      const whereSQL_s2 = buildWhereSQL('s2');
      const whereSQL_s3 = buildWhereSQL('s3');

      let prevQuery, nextQuery;

      if (order === 'asc') {
        prevQuery = `
    SELECT MAX(s2.student_id) AS prev_student_id
    FROM studentinfo s2
    ${whereSQL_s2}
    AND s2.student_id < ${studentId}
  `;
        nextQuery = `
    SELECT MIN(s3.student_id) AS next_student_id
    FROM studentinfo s3
    ${whereSQL_s3}
    AND s3.student_id > ${studentId}
  `;
      } else {
        // descending order
        prevQuery = `
    SELECT MIN(s2.student_id) AS prev_student_id
    FROM studentinfo s2
    ${whereSQL_s2}
    AND s2.student_id > ${studentId}
  `;
        nextQuery = `
    SELECT MAX(s3.student_id) AS next_student_id
    FROM studentinfo s3
    ${whereSQL_s3}
    AND s3.student_id < ${studentId}
  `;
      }

      // Fetch student and neighbors
      const [student, prevStudent, nextStudent] = await Promise.all([
        prisma.studentinfo.findUnique({
          where: { student_id: studentId },
          select: {
            ...DataConstant.FULL_STUDENT_PROFILE_SELECT,
            student_course_id: true,
            student_university_id: true,
            is_student_verified: true,
            is_student_alumni: true,
            branch_id: true,
            semester_id: true,
            subscription_token: true,
            growthmetertimeline: {
              select: { value: true, remarks: true, created_at: true },
              take: 1,
              orderBy: { created_at: 'desc' },
            },
            studentskillsinfo: {
              select: {
                student_skill_id: true,
                skill_acquired_date: true,
                student_skill_level: true,
                skillsinfo: {
                  select: {
                    skill_id: true,
                    skill_name: true,
                    skillcategoryinfo: {
                      select: {
                        skill_category_name: true,
                      },
                    },
                  },
                },
              },
            },
            studentachievementinfo: {
              select: {
                student_achievement_title: true,
                student_achievement_issuing_organization: true,
                achievementcategoryinfo: {
                  select: {
                    achievement_category_name: true,
                  },
                },
                student_achievement_description: true,
                student_achievement_start_date: true,
                student_achievement_end_date: true,
                student_achievement_certificate_image_src: true,
              },
            },
          },
        }),
        prisma.$queryRawUnsafe(prevQuery),
        prisma.$queryRawUnsafe(nextQuery),
      ]);

      const navigation = {
        prevStudentId: prevStudent?.[0]?.prev_student_id || null,
        nextStudentId: nextStudent?.[0]?.next_student_id || null,
      };

      return {
        student,
        navigation,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get student quiz statistics
   * @private
   * @param {number} studentId
   * @returns {Promise<Object>}
   */
  static async getStudentQuizStats(studentId) {
    try {
      const [totalAttempts, passedQuizzes] = await Promise.all([
        prisma.quizattemptinfo.count({
          where: { student_id: studentId },
        }),
        prisma.quizattemptinfo.count({
          where: {
            student_id: studentId,
            passed: true,
          },
        }),
      ]);

      const passRate = totalAttempts > 0 ? (passedQuizzes / totalAttempts) * 100 : 0;

      return {
        totalAttempts,
        passedQuizzes,
        failedQuizzes: totalAttempts - passedQuizzes,
        passRate: Math.round(passRate * 100) / 100,
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Calculate progress metrics for dashboard
   * @private
   * @param {Object} profile
   * @param {Object} quizStats
   * @returns {Object}
   */
  static calculateProgressMetrics(profile, quizStats) {
    const metrics = {
      profileCompletion: 0,
      skillDevelopment: 0,
      overallProgress: 0,
    };

    // Calculate profile completion
    const profileFields = [
      profile?.student_full_name,
      profile?.student_email,
      profile?.contact_primary_number,
      profile?.student_career_type,
      profile?.student_career_aspiration,
      profile?.profile_picture,
      // atleast 3 skills
      profile?.studentskillsinfo.length >= 3,
      // atleast 2 achievements
      profile?.studentachievementinfo.length >= 2,
    ];
    const completedFields = profileFields.filter((field) => field).length;
    metrics.profileCompletion = Math.round((completedFields / profileFields.length) * 100);

    // Skill development (simplified - can be enhanced)
    metrics.skillDevelopment = Math.min(100, quizStats.totalAttempts * 10);

    // Overall progress
    metrics.overallProgress = Math.round(
      (metrics.profileCompletion + metrics.skillDevelopment) / 2,
    );

    return metrics;
  }

  /**
   * Get All Students
   * @param {Object} options - Pagination options
   * @param {number} options.page - Page number
   * @param {number} options.limit - Limit of students per page
   * @param {number} options.courseId - Course ID
   * @param {number} options.branchId - Branch ID
   * @param {boolean} options.isFirstYearFaculty - Is first year faculty
   * @param {boolean} options.isActive - Is active
   * @param {boolean} options.isAlumni - Is alumni
   * @param {string} options.order - Order of students
   * @param {string} options.search - Search query
   * @param {number} options.semesterId - Specific semester ID
   * @param {number} options.yearRange - Year range filter
   * @returns {Promise<Object>}
   */
  static async getAllStudents({
    page = 1,
    limit = 25,
    courseId = 0,
    branchId = 0,
    isFirstYearFaculty = false,
    isActive = true,
    isAlumni = false,
    sortBy = 'student_id',
    order = 'desc',
    search = '',
    semesterId,
    yearRange,
  }) {
    try {
      const skip = (page - 1) * limit;
      const take = limit;

      // Build where clause with improved filters
      const where = {
        ...(courseId !== 0 && { student_course_id: courseId }),
        ...(branchId !== 0 && { branch_id: branchId }),
        ...(isFirstYearFaculty && !semesterId && { semester_id: { in: [1, 2] } }),
        ...(semesterId && { semester_id: semesterId }),
        is_student_verified: isActive,
        is_student_alumni: isAlumni,
      };

      // Add year range filter if provided
      if (yearRange) {
        where.course_admission_year = yearRange.toString();
      }

      // Add search conditions
      if (search) {
        const searchNumber = parseInt(search);

        where.OR = [
          { student_full_name: { contains: search, mode: 'insensitive' } },
          { student_email: { contains: search, mode: 'insensitive' } },
          { contact_primary_number: { contains: search } },
        ];

        // Add student ID search if search is numeric
        if (!isNaN(searchNumber)) {
          where.OR.push({ student_id: searchNumber });
        }
      }

      // Parallel execution for better performance
      const [students, totalCount] = await Promise.all([
        prisma.studentinfo.findMany({
          where,
          select: {
            ...DataConstant.STUDENT_COMMONLY_USED_DATA_SELECT,
            course_admission_year: true,
            is_student_verified: true,
            profile_picture: true,
            subscription_token: true,
            metadata: true,
            growthmetertimeline: {
              select: {
                value: true,
                remarks: true,
              },
              take: 1,
              orderBy: {
                created_at: 'desc',
              },
            },
          },
          skip,
          take,
          orderBy: [{ [sortBy]: order }],
        }),
        prisma.studentinfo.count({ where }),
      ]);

      // Calculate pagination metadata
      const totalPages = Math.ceil(totalCount / limit);
      let formattedStudents = students.map((student) => {
        let growthData = {
          value: student.growthmetertimeline?.[0]?.value || 0,
          remarks: student.growthmetertimeline?.[0]?.remarks || '',
        };
        // let isSubscribed = !!student.subscription_token;
        let isSubscribed = !!student.metadata;
        let platform = student.metadata?.platform || null;
        delete student.growthmetertimeline;
        delete student.subscription_token;
        delete student.metadata;
        return {
          ...student,
          growthData,
          isSubscribed,
          platform,
        };
      });

      return {
        students: formattedStudents,
        pagination: {
          total: totalCount,
          page,
          limit,
          totalPages,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
          startIndex: skip + 1,
          endIndex: Math.min(skip + limit, totalCount),
        },
      };
    } catch (error) {
      console.error('Error in getAllStudents:', error);
      throw new CustomError(error.message || 'Error fetching students', error.statusCode || 500);
    }
  }

  /**
   * Update Student Personal Info
   * @param {Object} options - Update options
   * @param {number} options.studentId - Student ID
   * @param {string} options.fullName - Full name
   * @param {string} options.fatherName - Father name
   * @param {string} options.motherName - Mother name
   * @param {string} options.dateOfBirth - Date of birth
   * @param {string} options.gender - Gender
   * @returns {Promise<Object>}
   */
  static async updateStudentPersonalInfo(options) {
    try {
      const { studentId, fullName, fatherName, motherName, dateOfBirth, gender, universityId } =
        options;

      const student = await prisma.studentinfo.update({
        where: { student_id: studentId },
        data: {
          student_full_name: fullName,
          student_father_name: fatherName,
          student_mother_name: motherName,
          student_date_of_birth: dateOfBirth,
          student_gender: gender,
          student_university_id: universityId,
        },
        select: {
          student_full_name: true,
          student_father_name: true,
          student_mother_name: true,
          student_date_of_birth: true,
          student_gender: true,
          student_university_id: true,
        },
      });

      return student;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Update Student Contact Info
   * @param {Object} options - Update options
   * @param {number} options.studentId - Student ID
   * @param {string} options.email - Email
   * @param {string} options.phoneNumber - Phone number
   * @param {string} options.alternatePhoneNumber - Alternate phone number
   * @param {string} options.address - Address
   * @param {number} options.cityId - City ID
   * @returns {Promise<Object>}
   */
  static async updateStudentContactInfo(options) {
    try {
      const { studentId, email, phoneNumber, alternatePhoneNumber, address, cityId } = options;

      const student = await prisma.studentinfo.update({
        where: { student_id: studentId },
        data: {
          student_email: email,
          contact_primary_number: phoneNumber,
          contact_secondary_number: alternatePhoneNumber,
          contact_address: address,
          city_id: cityId,
        },
        select: {
          ...DataConstant.STUDENT_CONTACT_PROFILE_SELECT,
        },
      });

      return student;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Update Student Primary Contact Info
   * @param {Object} options - Update options
   * @param {number} options.studentId - Student ID
   * @param {string} options.email - Email
   * @param {string} options.phoneNumber - Phone number
   * @returns {Promise<Object>}
   */
  static async updateStudentPrimaryContactInfo(options) {
    try {
      const { studentId, email, phoneNumber } = options;

      const student = await prisma.studentinfo.update({
        where: { student_id: studentId },
        data: {
          student_email: email,
          contact_primary_number: phoneNumber,
        },
        select: {
          ...DataConstant.STUDENT_CONTACT_PROFILE_SELECT,
        },
      });

      return student;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Update Student Academic Info
   * @param {Object} options - Update options
   * @param {number} options.studentId - Student ID
   * @param {number} options.programId - Program ID
   * @param {number} options.branchId - Branch ID
   * @param {number} options.semesterId - Semester ID
   * @param {number} options.admissionYear - Admission year
   * @returns {Promise<Object>}
   */
  static async updateStudentAcademicInfo(options) {
    try {
      const { studentId, semesterId, admissionYear } = options;

      const student = await prisma.studentinfo.update({
        where: { student_id: studentId },
        data: {
          semester_id: semesterId,
          course_admission_year: admissionYear?.toString(),
        },
        select: {
          ...DataConstant.STUDENT_ACADEMIC_PROFILE_SELECT,
        },
      });

      return student;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2003.code) {
        if (error.meta.field_name.includes('branch_id')) {
          throw new CustomError('Branch not found', 400);
        }
        if (error.meta.field_name.includes('semester_id')) {
          throw new CustomError('Semester not found', 400);
        }
        if (error.meta.field_name.includes('course_id')) {
          throw new CustomError('Course not found', 400);
        }
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Update Admission Year
   * @param {Array<number>} studentIds - Array of student IDs
   * @param {number} admissionYear - Admission year
   * @returns {Promise<void>}
   */
  static async updateAdmissionYear(studentIds, admissionYear) {
    try {
      await prisma.studentinfo.updateMany({
        where: { student_id: { in: studentIds } },
        data: { course_admission_year: admissionYear.toString() },
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Update Student Career Info
   * @param {Object} options - Update options
   * @param {number} options.studentId - Student ID
   * @param {string} options.careerType - Career type
   * @param {string} options.careerGoal - Career goal
   * @param {string} options.studentAbout - Student about
   * @returns {Promise<Object>}
   */
  static async updateStudentCareerInfo(options) {
    try {
      const { studentId, careerType, careerGoal, studentAbout } = options;

      const student = await prisma.studentinfo.update({
        where: { student_id: studentId },
        data: {
          student_career_type: careerType,
          student_career_aspiration: careerGoal,
          student_about: studentAbout,
        },
        select: {
          ...DataConstant.STUDENT_CAREER_PROFILE_SELECT,
        },
      });

      return student;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Update Student Profile Image
   * @param {Object} options - Update options
   * @param {number} options.studentId - Student ID
   * @param {string} options.url - URL
   * @returns {Promise<Object>}
   */
  static async updateStudentProfileImage(options) {
    try {
      const { studentId, url } = options;

      // Delete old profile image
      const oldProfileImage = await prisma.studentinfo.findUnique({
        where: { student_id: studentId },
        select: {
          profile_picture: true,
        },
      });

      if (oldProfileImage.profile_picture) {
        await AwsS3Service.deleteFileFromS3(oldProfileImage.profile_picture);
      }

      const student = await prisma.studentinfo.update({
        where: { student_id: studentId },
        data: { profile_picture: url },
        select: {
          student_id: true,
          profile_picture: true,
        },
      });

      if (!student) {
        throw new CustomError('Student not found', 404);
      }

      return student;
    } catch (error) {
      if (error.code === PRISMA_ERROR_CODES.P2003.code) {
        throw new CustomError('Student not found', 404);
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  // ============================================
  // Optimized Dashboard API Methods (New)
  // ============================================

  /**
   * API 1: Get Student Dashboard Overview (Profile + Basic Stats)
   * @param {number} studentId
   * @returns {Promise<Object>}
   */
  static async getStudentDashboardOverview(studentId) {
    try {
      const [studentProfile, quizStats, growthData] = await Promise.all([
        // Basic student profile
        prisma.studentinfo.findUnique({
          where: { student_id: studentId },
          select: {
            student_id: true,
            student_full_name: true,
            student_email: true,
            profile_picture: true,
            student_career_type: true,
            student_career_aspiration: true,
            is_student_verified: true,
            student_course_id: true,
            branch_id: true,
            semester_id: true,
            updated_at: true,
            _count: {
              select: {
                pastqualificationinfo: true,
              },
            },
          },
        }),

        // Basic quiz statistics
        this.getStudentQuizStats(studentId),

        // Latest growth meter value
        prisma.growthmetertimeline.findFirst({
          where: { student_id: studentId },
          select: {
            value: true,
            remarks: true,
            created_at: true,
          },
          orderBy: { created_at: 'desc' },
        }),
      ]);

      if (!studentProfile) {
        throw new CustomError('Student not found', 404);
      }

      // Count totals for quick stats
      const [totalAchievements, totalSkills] = await Promise.all([
        prisma.studentachievementinfo.count({
          where: { student_id: studentId },
        }),
        prisma.studentskillsinfo.count({
          where: { student_id: studentId },
        }),
      ]);

      return {
        profile: {
          ...studentProfile,
          growthMeter: growthData?.value || 0,
          growthMeterRemarks: growthData?.remarks || null,
          lastUpdated: studentProfile?.updated_at || null,
          totalQualifications: studentProfile?._count?.pastqualificationinfo || 0,
        },
        stats: {
          quiz: quizStats,
          achievements: totalAchievements,
          skills: totalSkills,
        },
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * API 2: Get Student Recent Activities
   * @param {number} studentId
   * @param {Object} options
   * @returns {Promise<Object>}
   */
  static async getStudentRecentActivities(studentId, options = {}) {
    try {
      const { limit = 10, offset = 0 } = options;

      const [recentQuizzes, recentNotifications] = await Promise.all([
        // Recent quiz attempts
        prisma.quizattemptinfo.findMany({
          where: { student_id: studentId },
          select: {
            attempt_id: true,
            score: true,
            max_score: true,
            passed: true,
            submitted_at: true,
            quizroominfo: {
              select: {
                quiz_id: true,
                quiz_title: true,
                scheduled_at: true,
                subjectsmappinginfo: {
                  select: {
                    subjectinfo: {
                      select: {
                        subject_name: true,
                        subject_code: true,
                      },
                    },
                  },
                },
              },
            },
          },
          take: limit,
          skip: offset,
          orderBy: { submitted_at: 'desc' },
        }),

        // Recent notifications
        prisma.studentnotificationmappinginfo.findMany({
          where: {
            student_id: studentId,
            is_deleted: false,
          },
          select: {
            notificationsinfo: {
              select: {
                notification_id: true,
                notification_title: true,
                notification_body: true,
                notification_created_on: true,
                sender: {
                  select: {
                    user_full_name: true,
                    user_image_src: true,
                  },
                },
              },
            },
          },
          take: limit,
          skip: offset,
          orderBy: {
            notificationsinfo: {
              notification_created_on: 'desc',
            },
          },
        }),
      ]);

      return {
        quizzes: recentQuizzes,
        notifications: recentNotifications.map((n) => ({
          ...n,
        })),
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get Students List with minimal info
   * @param {Object} params
   * @param {number} params.page
   * @param {number} params.limit
   * @param {number} params.courseId
   * @param {number} params.branchId
   * @param {number} params.semesterId
   * @param {string} params.search
   * @returns {Promise<Object>}
   */
  static async getStudentsList(params) {
    try {
      const { page, limit, courseId, branchId, semesterId, search, yearRange } = params;
      const skip = (page - 1) * limit;

      const where = {
        is_student_verified: true,
        is_student_alumni: false,
      };

      if (courseId) {
        where.student_course_id = courseId;
      }

      if (branchId) {
        where.branch_id = branchId;
      }

      if (semesterId) {
        where.semester_id = semesterId;
      }

      if (search) {
        where.OR = [
          { student_full_name: { contains: search, mode: 'insensitive' } },
          { student_id: { equals: isNaN(parseInt(search)) ? undefined : parseInt(search) } },
        ];
      }

      if (yearRange) {
        where.course_admission_year = yearRange;
      }

      const [students, total] = await Promise.all([
        prisma.studentinfo.findMany({
          where,
          select: {
            student_id: true,
            student_full_name: true,
            student_course_id: true,
            branch_id: true,
            semester_id: true,
          },
          skip,
          take: limit,
          orderBy: {
            student_full_name: 'asc',
          },
        }),
        prisma.studentinfo.count({ where }),
      ]);

      return {
        students,
        pagination: {
          total,
          page,
          limit,
          hasNext: page < Math.ceil(total / limit),
          hasPrevious: page > 1,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Verify Student
   * @param {Array} studentIds - Student IDs
   * @returns {Promise<Object>}
   */
  static async verifyStudent(studentIds) {
    try {
      const data = await prisma.studentinfo.updateMany({
        where: {
          student_id: {
            in: studentIds,
          },
        },
        data: {
          is_student_verified: true,
        },
      });

      return data;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get Student Portfolio Overview (Simplified)
   * @param {number} studentId
   * @returns {Promise<Object>}
   */
  static async getStudentPortfolioOverview(studentId) {
    try {
      // Fetch basic stats and skills
      const [skills, proficiency, achievements, totalSkills, totalAchievements] = await Promise.all(
        [
          prisma.studentskillsinfo.findMany({
            where: { student_id: studentId },
            select: {
              student_skill_id: true,
              student_skill_level: true,
              created_at: true,
              skillsinfo: {
                select: {
                  skill_name: true,
                  skillcategoryinfo: {
                    select: {
                      skill_category_name: true,
                    },
                  },
                },
              },
            },
            orderBy: { created_at: 'desc' },
            take: 5,
          }),

          prisma.studentskillsinfo.findMany({
            where: { student_id: studentId },
            select: {
              student_skill_id: true,
              student_skill_level: true,
              created_at: true,
              skillsinfo: {
                select: {
                  skill_name: true,
                  skillcategoryinfo: {
                    select: {
                      skill_category_name: true,
                    },
                  },
                },
              },
            },
            orderBy: { student_skill_level: 'desc' },
            take: 5,
          }),

          prisma.studentachievementinfo.findMany({
            where: { student_id: studentId },
            select: {
              student_achievement_id: true,
              student_achievement_title: true,
              student_achievement_description: true,
              student_achievement_start_date: true,
            },
            orderBy: { created_at: 'desc' },
            take: 5,
          }),
          prisma.studentskillsinfo.count({
            where: { student_id: studentId },
          }),
          prisma.studentachievementinfo.count({
            where: { student_id: studentId },
          }),
        ],
      );

      // Count unique skill categories
      const uniqueCategories = new Set(
        skills.map((s) => s.skillsinfo?.skillcategoryinfo?.skill_category_name).filter(Boolean),
      );

      return {
        stats: {
          totalSkills: totalSkills,
          skillCategories: uniqueCategories.size,
          totalAchievements: totalAchievements,
        },
        recentSkills: skills.map((s) => ({
          id: s.student_skill_id,
          name: s.skillsinfo?.skill_name,
          level: s.student_skill_level,
          category: s.skillsinfo?.skillcategoryinfo?.skill_category_name,
          addedAt: s.created_at,
        })),
        skillProficiency: proficiency.map((s) => ({
          id: s.student_skill_id,
          name: s.skillsinfo?.skill_name,
          level: s.student_skill_level,
          category: s.skillsinfo?.skillcategoryinfo?.skill_category_name,
          addedAt: s.created_at,
        })),

        recentAchievements: achievements.map((a) => ({
          id: a.student_achievement_id,
          title: a.student_achievement_title,
          description: a.student_achievement_description,
          date: a.student_achievement_start_date,
        })),
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Mark Students as Alumni
   * @param {Array} studentIds - Student IDs
   * @returns {Promise<Object>}
   */
  static async markAlumni(studentIds) {
    try {
      const data = await prisma.studentinfo.updateMany({
        where: {
          student_id: {
            in: studentIds,
          },
        },
        data: {
          is_student_alumni: true,
        },
      });

      return data;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Update Students Profile
   * @param {Array} studentIds - Student IDs
   * @param {number} courseId - Course ID
   * @param {number} branchId - Branch ID
   * @param {number} semesterId - Semester ID
   * @returns {Promise<Object>}
   */
  static async updateProfile(studentIds, courseId, branchId, semesterId) {
    try {
      const data = await prisma.studentinfo.updateMany({
        where: {
          student_id: {
            in: studentIds,
          },
        },
        data: {
          student_course_id: courseId,
          branch_id: branchId,
          semester_id: semesterId,
        },
      });

      return data;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Delete Students
   * @param {Array} studentIds - Student IDs
   * @returns {Promise<Object>}
   */
  static async deleteStudents(studentIds) {
    try {
      const data = await prisma.studentinfo.deleteMany({
        where: {
          student_id: {
            in: studentIds,
          },
        },
      });

      if (data.count === 0) {
        throw new CustomError('No students found', 404);
      }

      return data;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get Duplicate Students
   * @returns {Promise<Object>}
   */
  static async getDuplicateStudents() {
    try {
      const data = await prisma.$queryRaw`
      WITH possible_duplicates AS (
            SELECT
                s1.student_id AS student1_id,
                s1.student_full_name AS student1_name,
                s1.student_father_name AS student1_father,
                s1.student_mother_name AS student1_mother,
                s1.student_date_of_birth AS dob,
            s1.student_email as email1,
                s2.student_id AS student2_id,
                s2.student_full_name AS student2_name,
                s2.student_father_name AS student2_father,
                s2.student_mother_name AS student2_mother,
            s2.student_email as email2,
                similarity(s1.student_full_name, s2.student_full_name) AS name_similarity
            FROM studentinfo s1
            JOIN studentinfo s2
                ON s1.student_id < s2.student_id
              AND s1.student_date_of_birth = s2.student_date_of_birth
            WHERE
                -- exact duplicate (same full name, father & mother)
                (s1.student_full_name = s2.student_full_name
                AND s1.student_father_name = s2.student_father_name
                AND s1.student_mother_name = s2.student_mother_name)
                OR
                -- fuzzy duplicate (name similar enough)
                similarity(s1.student_full_name, s2.student_full_name) > 0.4
        ),
        grouped AS (
            SELECT
                dob,
                array_agg(DISTINCT student1_id) || array_agg(DISTINCT student2_id) AS student_ids,
                array_agg(DISTINCT student1_name) || array_agg(DISTINCT student2_name) AS student_names,
                array_agg(DISTINCT student1_father) || array_agg(DISTINCT student2_father) AS father_names,
                array_agg(DISTINCT student1_mother) || array_agg(DISTINCT student2_mother) AS mother_names,
            array_agg(DISTINCT email1) || array_agg(DISTINCT email2) as student_emails
            FROM possible_duplicates
            GROUP BY dob
        )
        SELECT
            student_ids,
            student_names,
          student_emails,
            father_names,
            mother_names
        FROM grouped
        ORDER BY dob;
      `;

      return data;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }
}
