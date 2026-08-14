import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { StudentProfileService } from '@/services/v1/students/StudentProfile.service.js';
import { CACHE_KEYS, EMAIL_TYPES, USER_TYPES } from '@/utils/constants/app.constant.js';
import { emailJob } from '@/queues/jobs/queue.job.js';

export class UserStudentController {
  // Get All Students
  static async getAllStudents(req, res) {
    try {
      // Parse and validate query params
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));
      const isActive = req.query.isActive !== 'false';
      const isAlumni = req.query.isAlumni === 'true';
      const search = (req.query.search || '').trim();
      const sortBy = req.query.sortBy || 'student_id';
      const order = req.query.order === 'desc' ? 'desc' : 'asc';
      const semesterId = req.query.semesterId ? parseInt(req.query.semesterId) : undefined;
      const yearRange = req.query.yearRange ? parseInt(req.query.yearRange) : undefined;

      // Get user's assigned course/branch
      const {
        courseId: assignedCourseId,
        branchId: assignedBranchId,
        isFirstYearFaculty,
        userTypeId,
      } = req.user;
      const isSuperAdmin = userTypeId === 1;

      const isFirstYearFacultyFlag = isSuperAdmin
        ? false // bypass for super admins
        : typeof isFirstYearFaculty === 'string'
          ? isFirstYearFaculty === 'true'
          : Boolean(isFirstYearFaculty);

      // Determine actual courseId and branchId to use
      // If assigned value is 0, user can access all and filter by query param
      // Otherwise, use the assigned value
      const courseId =
        assignedCourseId === 0
          ? req.query.courseId
            ? parseInt(req.query.courseId)
            : 0
          : assignedCourseId;

      const branchId =
        assignedBranchId === 0
          ? req.query.branchId
            ? parseInt(req.query.branchId)
            : 0
          : assignedBranchId;

      // Create simplified cache key - exclude pagination and search for better cache hit rate
      const cacheKey = CACHE_KEYS.STUDENT.ALL_STUDENTS(
        courseId,
        branchId,
        semesterId,
        yearRange,
        isFirstYearFacultyFlag,
        isActive,
        isAlumni,
        sortBy,
        order,
        page,
        limit,
      );

      if (!search) {
        const cachedData = await RedisService.get(cacheKey);
        if (cachedData) {
          return APIResponse.success(res, cachedData, 'Students fetched successfully (cache)');
        }
      }

      const data = await StudentProfileService.getAllStudents({
        page,
        limit,
        courseId,
        branchId,
        isFirstYearFaculty: isFirstYearFacultyFlag,
        isActive,
        isAlumni,
        sortBy,
        order,
        search,
        semesterId,
        yearRange,
      });

      // Only cache non-search results
      if (!search) {
        await RedisService.set(cacheKey, data); // Uses default TTL
      }

      return APIResponse.success(res, data, 'Students fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Get All Unverified Students
  static async getUnverifiedStudents(req, res) {
    try {
      // Get user's assigned course/branch
      const {
        courseId: assignedCourseId,
        branchId: assignedBranchId,
        isFirstYearFaculty,
      } = req.user;

      // Determine actual courseId and branchId to use
      const courseId =
        assignedCourseId === 0
          ? req.query.courseId
            ? parseInt(req.query.courseId)
            : 0
          : assignedCourseId;

      const branchId =
        assignedBranchId === 0
          ? req.query.branchId
            ? parseInt(req.query.branchId)
            : 0
          : assignedBranchId;

      const cacheKey = CACHE_KEYS.STUDENT.UNVERIFIED_STUDENTS(
        courseId,
        branchId,
        isFirstYearFaculty,
      );
      const cachedData = await RedisService.get(cacheKey);

      if (cachedData) {
        return APIResponse.success(res, cachedData, 'Unverified students fetched successfully');
      }

      const data = await StudentProfileService.getAllStudents({
        courseId,
        branchId,
        isFirstYearFaculty: isFirstYearFaculty === 'true',
        isActive: false,
        isAlumni: false,
      });

      await RedisService.set(cacheKey, data);

      return APIResponse.success(res, data, 'Unverified students fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Verify Student
  static async verifyStudent(req, res, next) {
    try {
      const { studentIds, details } = req.body;

      const {
        courseId: assignedCourseId,
        branchId: assignedBranchId,
        isFirstYearFaculty,
      } = req.user;

      // Determine actual courseId and branchId to use
      const courseId =
        assignedCourseId === 0
          ? req.query.courseId
            ? parseInt(req.query.courseId)
            : 0
          : assignedCourseId;

      const branchId =
        assignedBranchId === 0
          ? req.query.branchId
            ? parseInt(req.query.branchId)
            : 0
          : assignedBranchId;

      const cacheKey = CACHE_KEYS.STUDENT.UNVERIFIED_STUDENTS(
        courseId,
        branchId,
        isFirstYearFaculty,
      );

      await StudentProfileService.verifyStudent(studentIds);
      await RedisService.del(cacheKey);
      await RedisService.del(CACHE_KEYS.STUDENT.ALL_STUDENTS_PATTERN);

      details?.forEach(async (detail) => {
        const payload = {
          fullName: detail.student_full_name,
          email: detail.student_email,
          id: detail.student_id,
        };
        await emailJob({
          type: EMAIL_TYPES.PROFILE_VERIFICATION,
          payload,
          userType: USER_TYPES.STUDENT,
        });
      });

      return APIResponse.success(res, null, 'Student verified successfully');
    } catch (error) {
      next(error);
    }
  }

  // Get Student Profile
  static async getStudentProfile(req, res) {
    try {
      const { studentId } = req.params;

      const semesterId = req.query.semesterId ? Number(req.query.semesterId) : undefined;
      const yearRange = req.query.yearRange ? Number(req.query.yearRange) : undefined;
      const search = (req.query.search || '').trim();
      const order = req.query.order === 'desc' ? 'desc' : 'asc';
      const isActive = req.query.isActive !== 'false';
      const isAlumni = req.query.isAlumni === 'true';

      const {
        courseId: assignedCourseId,
        branchId: assignedBranchId,
        isFirstYearFaculty,
        userTypeId,
      } = req.user;
      const isSuperAdmin = userTypeId === 1;

      const isFirstYearFacultyFlag = isSuperAdmin
        ? false // bypass for super admins
        : typeof isFirstYearFaculty === 'string'
          ? isFirstYearFaculty === 'true'
          : Boolean(isFirstYearFaculty);

      const courseId =
        assignedCourseId === 0
          ? req.query.courseId
            ? Number(req.query.courseId)
            : 0
          : assignedCourseId;
      const branchId =
        assignedBranchId === 0
          ? req.query.branchId
            ? Number(req.query.branchId)
            : 0
          : assignedBranchId;

      const filters = {
        courseId,
        branchId,
        isFirstYearFaculty: isFirstYearFacultyFlag,
        semesterId,
        yearRange,
        search,
        order,
        isActive,
        isAlumni,
      };

      const { student, navigation } = await StudentProfileService.getStudentProfileWithNeighbors(
        Number(studentId),
        filters,
      );

      return APIResponse.success(
        res,
        { student, navigation },
        'Student profile fetched successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Get Students List (Minimal)
  static async getStudentsList(req, res) {
    try {
      const { page = 1, limit = 20, semesterId, search = '', yearRange } = req.query;

      const { courseId: assignedCourseId, branchId: assignedBranchId } = req.user;

      // Consistent logic with getAllStudents
      const courseId =
        assignedCourseId === 0
          ? req.query.courseId
            ? parseInt(req.query.courseId)
            : undefined
          : assignedCourseId;

      const branchId =
        assignedBranchId === 0
          ? req.query.branchId
            ? parseInt(req.query.branchId)
            : undefined
          : assignedBranchId;

      const data = await StudentProfileService.getStudentsList({
        page: parseInt(page),
        limit: parseInt(limit),
        courseId,
        branchId,
        semesterId: semesterId ? parseInt(semesterId) : undefined,
        search,
        yearRange,
      });

      return APIResponse.success(res, data, 'Students list fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Mark Students as Alumni
  static async markAlumni(req, res) {
    try {
      const { studentIds } = req.body;

      await StudentProfileService.markAlumni(studentIds);
      await RedisService.deletePattern(CACHE_KEYS.STUDENT.ALL_STUDENTS_PATTERN);
      return APIResponse.success(res, null, 'Students marked as alumni successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Update Students Profile
  static async updateProfile(req, res) {
    try {
      const { studentIds, courseId, branchId, semesterId } = req.body;

      await StudentProfileService.updateProfile(studentIds, courseId, branchId, semesterId);
      await RedisService.deletePattern(CACHE_KEYS.STUDENT.ALL_STUDENTS_PATTERN);
      return APIResponse.success(res, null, 'Students profile updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Update Student Contact Information
  static async updateStudentContactInfo(req, res) {
    try {
      const { studentId } = req.params;
      const { email, phone } = req.body;

      await StudentProfileService.updateStudentPrimaryContactInfo({
        studentId,
        email,
        phoneNumber: phone,
      });
      await RedisService.deletePattern(CACHE_KEYS.STUDENT.ALL_STUDENTS_PATTERN);
      return APIResponse.success(res, null, 'Student contact information updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Update Admission Year
  static async updateAdmissionYear(req, res) {
    try {
      const { studentIds, admissionYear } = req.body;

      await StudentProfileService.updateAdmissionYear(studentIds, admissionYear);
      await RedisService.deletePattern(CACHE_KEYS.STUDENT.ALL_STUDENTS_PATTERN);
      return APIResponse.success(res, null, 'Admission year updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Delete Students
  static async deleteStudents(req, res) {
    try {
      const { studentIds } = req.body;
      await StudentProfileService.deleteStudents(studentIds);
      await RedisService.deletePattern(CACHE_KEYS.STUDENT.ALL_STUDENTS_PATTERN);
      await RedisService.deletePattern(CACHE_KEYS.STUDENT.UNVERIFIED_STUDENTS_PATTERN);
      return APIResponse.success(res, null, 'Students deleted successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  }

  // Get Duplicate Students
  static async getDuplicateStudents(req, res, next) {
    try {
      const data = await StudentProfileService.getDuplicateStudents();
      return APIResponse.success(res, data, 'Duplicate students fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
