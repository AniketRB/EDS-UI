import { SCHOOL_ACCESS_MODES } from '@/domain/tenant/schoolAccess.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { AcademicRelationshipsService } from '@/services/v1/academicRelationships.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

const schoolIdFor = (request, accessMode) =>
  accessMode === SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL
    ? request.params.schoolId
    : undefined;

const handlers = (accessMode) => ({
  getClassRelationships(req, res) {
    return respond(
      res,
      () =>
        AcademicRelationshipsService.getClassRelationships(
          schoolIdFor(req, accessMode),
          req.params.classSectionId,
          req.user,
          accessMode,
        ),
      'Academic relationships fetched successfully',
    );
  },

  createTeacherAssignment(req, res) {
    return respond(
      res,
      () =>
        AcademicRelationshipsService.createTeacherAssignment(
          schoolIdFor(req, accessMode),
          req.body.assignment,
          req.user,
          accessMode,
        ),
      'Teacher assignment created successfully',
      201,
    );
  },

  createSubjectTeacherMapping(req, res) {
    return respond(
      res,
      () =>
        AcademicRelationshipsService.createSubjectTeacherMapping(
          schoolIdFor(req, accessMode),
          req.body.mapping,
          req.user,
          accessMode,
        ),
      'Subject teacher mapping created successfully',
      201,
    );
  },

  enrollStudent(req, res) {
    return respond(
      res,
      () =>
        AcademicRelationshipsService.enrollStudent(
          schoolIdFor(req, accessMode),
          req.body.enrollment,
          req.user,
          accessMode,
        ),
      'Student enrolled successfully',
      201,
    );
  },

  moveStudent(req, res) {
    return respond(
      res,
      () =>
        AcademicRelationshipsService.moveStudent(
          schoolIdFor(req, accessMode),
          req.body.movement,
          req.user,
          accessMode,
        ),
      'Student moved successfully',
      201,
    );
  },
});

export const systemAdminAcademicRelationshipsHandlers = handlers(
  SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL,
);

export const tenantAcademicRelationshipsHandlers = handlers(SCHOOL_ACCESS_MODES.TENANT_OWN_SCHOOL);
