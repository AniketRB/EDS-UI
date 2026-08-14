import { SubjectsService } from '@/services/common/Subjects.service.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class UserSubjectsController {
  static async getAllSubjects(req, res) {
    try {
      const subjects = await SubjectsService.getAllSubjects();

      return APIResponse.success(res, subjects, 'Subjects fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get all mapped subjects
   */
  static async getAllMappedSubjects(req, res) {
    try {
      const subjects = await SubjectsService.getAllMappedSubjects();

      return APIResponse.success(res, subjects, 'Subjects fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async getAllSubjectsByFilters(req, res) {
    try {
      const { courseId, branchId, semesterId } = req.query;

      const cacheKey = CACHE_KEYS.SUBJECTS.SUBJECTS_BY_COURSE_ID_AND_BRANCH_ID_AND_SEMESTER_ID(
        courseId,
        branchId,
        semesterId,
      );

      const cachedSubjects = await RedisService.get(cacheKey);

      if (cachedSubjects) {
        return APIResponse.success(res, cachedSubjects, 'Subjects fetched successfully');
      }

      const subjects = await SubjectsService.getAllSubjects(false, courseId, branchId, semesterId);

      await RedisService.set(cacheKey, subjects);

      return APIResponse.success(res, subjects, 'Subjects fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  // Get all subjects with pagination and search
  static async getAllSubjectsWithPagination(req, res) {
    try {
      const { courseId, branchId, semesterId, page = 1, limit = 10, search = '' } = req.query;
      const userRole = req.user;

      // Check if user has bypass permissions (admin/superadmin)
      const isBypassAllowed = userRole.user_type_id === 1 || userRole.user_type_id === 2;

      // Clear cache for search queries
      if (search) {
        const cacheKey = CACHE_KEYS.SUBJECTS.SUBJECTS_BY_COURSE_ID_AND_BRANCH_ID_AND_SEMESTER_ID(
          courseId,
          branchId,
          semesterId,
        );
        await RedisService.del(cacheKey);
      }

      const result = await SubjectsService.getAllSubjects(
        isBypassAllowed,
        courseId,
        branchId,
        semesterId,
        parseInt(page),
        parseInt(limit),
        search,
      );

      return APIResponse.success(res, result, 'Subjects retrieved successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Get subject by ID
  static async getSubjectById(req, res) {
    try {
      const { subjectId } = req.params;
      const subject = await SubjectsService.getSubjectById(subjectId);

      return APIResponse.success(res, subject, 'Subject retrieved successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Create new subject
  static async createSubject(req, res) {
    try {
      // Additional validation for min/max marks
      if (req.body.subject_min_marks >= req.body.subject_max_marks) {
        return APIResponse.error(res, 'Minimum marks should be less than maximum marks', 400);
      }

      if (req.body.subject_min_marks < 0 || req.body.subject_max_marks < 0) {
        return APIResponse.error(res, 'Marks cannot be negative', 400);
      }

      const subject = await SubjectsService.createSubject(req.body);

      return APIResponse.success(res, subject, 'Subject created successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Update subject
  static async updateSubject(req, res) {
    try {
      // Additional validation for min/max marks if provided
      if (req.body.subject_min_marks !== undefined && req.body.subject_max_marks !== undefined) {
        if (req.body.subject_min_marks >= req.body.subject_max_marks) {
          return APIResponse.error(res, 'Minimum marks should be less than maximum marks', 400);
        }
      }

      if (req.body.subject_min_marks !== undefined && req.body.subject_min_marks < 0) {
        return APIResponse.error(res, 'Minimum marks cannot be negative', 400);
      }

      if (req.body.subject_max_marks !== undefined && req.body.subject_max_marks < 0) {
        return APIResponse.error(res, 'Maximum marks cannot be negative', 400);
      }

      const { subjectId } = req.params;

      const subject = await SubjectsService.updateSubject(subjectId, req.body);

      return APIResponse.success(res, subject, 'Subject updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Delete subject
  static async deleteSubject(req, res) {
    try {
      const { subjectId } = req.params;

      // Get the subject to clear relevant caches
      const subject = await SubjectsService.getSubjectById(subjectId);

      const result = await SubjectsService.deleteSubject(subjectId);

      // Clear relevant caches
      const cacheKeys = [
        CACHE_KEYS.SUBJECTS.SUBJECTS_BY_COURSE_ID_AND_BRANCH_ID(
          subject.course_id,
          subject.branch_id,
        ),
        CACHE_KEYS.SUBJECTS.SUBJECTS_BY_COURSE_ID_AND_BRANCH_ID_AND_SEMESTER_ID(
          subject.course_id,
          subject.branch_id,
          subject.semester_id,
        ),
      ];

      for (const key of cacheKeys) {
        await RedisService.del(key);
      }

      return APIResponse.success(res, result, 'Subject deleted successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Get subjects by course/branch/semester
  static async getSubjectsByCourse(req, res) {
    try {
      const { courseId, branchId, semesterId } = req.query;
      const subjects = await SubjectsService.getSubjectsByCourse(courseId, branchId, semesterId);

      return APIResponse.success(res, subjects, 'Subjects retrieved successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Get subject statistics
  static async getSubjectStatistics(req, res) {
    try {
      const { subjectId } = req.params;
      const subject = await SubjectsService.getSubjectById(subjectId);

      const statistics = {
        subject_info: {
          subject_id: subject.subject_id,
          subject_name: subject.subject_name,
          subject_code: subject.subject_code,
          course: subject.courseinfo.course_name,
          branch: subject.branchinfo.branch_name,
          semester: subject.semesterinfo.semester_name,
        },
        counts: {
          total_quizzes: subject._count.quizroominfo,
          total_exam_results: subject._count.examresultsinfo,
          total_student_submissions: subject._count.studentsubmittedquestionsinfo,
          assigned_faculty: subject.facultysubjectmappinginfo.length,
        },
        assigned_faculty: subject.facultysubjectmappinginfo.map((faculty) => ({
          faculty_id: faculty.userrolesinfo.user_role_id,
          faculty_name: faculty.userrolesinfo.user_full_name,
        })),
      };

      return APIResponse.success(res, statistics, 'Subject statistics retrieved successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Assign subject to course
  static async assignSubjectToCourse(req, res, next) {
    try {
      const { subjectId, courseId, branchId, semesterId } = req.body;
      const result = await SubjectsService.assignSubjectToCourse(
        subjectId,
        courseId,
        branchId,
        semesterId,
      );

      return APIResponse.success(res, result, 'Subject assigned to course successfully');
    } catch (error) {
      next(error);
    }
  }

  // Edit subject mapping
  static async editSubjectMapping(req, res, next) {
    try {
      const { mappingId, courseId, branchId, semesterId } = req.body;
      const result = await SubjectsService.editSubjectMapping(
        mappingId,
        courseId,
        branchId,
        semesterId,
      );

      return APIResponse.success(res, result, 'Subject mapping edited successfully');
    } catch (error) {
      next(error);
    }
  }
}
