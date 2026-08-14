import { APIResponse } from '@/services/core/CustomResponse.js';
import { TeacherTimetableService } from '@/services/v1/teacherTimetable.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    return APIResponse.success(res, await operation(), message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class TeacherTimetableController {
  static listAdministration(req, res) {
    return respond(
      res,
      () => TeacherTimetableService.listAdministration(req.query, req.user),
      'Timetable periods fetched successfully',
    );
  }

  static create(req, res) {
    return respond(
      res,
      () => TeacherTimetableService.create(req.body.period, req.user),
      'Timetable period created successfully',
      201,
    );
  }

  static archive(req, res) {
    return respond(
      res,
      () => TeacherTimetableService.archive(req.params.periodId, req.user),
      'Timetable period archived successfully',
    );
  }

  static listOwn(req, res) {
    return respond(
      res,
      () => TeacherTimetableService.listOwn(req.user),
      'Teacher timetable fetched successfully',
    );
  }
}
