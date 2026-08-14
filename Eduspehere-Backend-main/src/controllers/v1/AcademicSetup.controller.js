import { APIResponse } from '@/services/core/CustomResponse.js';
import { AcademicSetupService } from '@/services/v1/academicSetup.service.js';
import { SCHOOL_ACCESS_MODES } from '@/domain/tenant/schoolAccess.js';

const SYSTEM_ADMIN_ACCESS = SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL;

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class AcademicSetupController {
  static getSetup(req, res) {
    return respond(
      res,
      () => AcademicSetupService.getSetup(req.params.schoolId, req.user, SYSTEM_ADMIN_ACCESS),
      'Academic setup fetched successfully',
    );
  }

  static createAcademicYear(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createAcademicYear(
          req.params.schoolId,
          req.body.academicYear,
          req.user,
          SYSTEM_ADMIN_ACCESS,
        ),
      'Academic year created successfully',
      201,
    );
  }

  static updateAcademicYear(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.updateAcademicYear(
          req.params.schoolId,
          req.params.academicYearId,
          req.body.academicYear,
          req.user,
          SYSTEM_ADMIN_ACCESS,
        ),
      'Academic year updated successfully',
    );
  }

  static createGradeLevel(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createGradeLevel(
          req.params.schoolId,
          req.body.gradeLevel,
          req.user,
          SYSTEM_ADMIN_ACCESS,
        ),
      'Grade level created successfully',
      201,
    );
  }

  static createSection(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createSection(
          req.params.schoolId,
          req.body.section,
          req.user,
          SYSTEM_ADMIN_ACCESS,
        ),
      'Section created successfully',
      201,
    );
  }

  static createClassSection(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createClassSection(
          req.params.schoolId,
          req.body.classSection,
          req.user,
          SYSTEM_ADMIN_ACCESS,
        ),
      'Class section created successfully',
      201,
    );
  }

  static createSubject(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createSubject(
          req.params.schoolId,
          req.body.subject,
          req.user,
          SYSTEM_ADMIN_ACCESS,
        ),
      'Subject created successfully',
      201,
    );
  }

  static createClassSubject(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createClassSubject(
          req.params.schoolId,
          req.body.classSubject,
          req.user,
          SYSTEM_ADMIN_ACCESS,
        ),
      'Class subject created successfully',
      201,
    );
  }
}
