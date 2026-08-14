import { APIResponse } from '@/services/core/CustomResponse.js';
import { WorkUpdateService } from '@/services/v1/workUpdate.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class WorkUpdateController {
  static list(req, res) {
    return respond(
      res,
      () => WorkUpdateService.list(req.query, req.user),
      'Work updates fetched successfully',
    );
  }

  static create(req, res) {
    return respond(
      res,
      () => WorkUpdateService.create(req.body.workUpdate, req.user),
      'Work update created successfully',
      201,
    );
  }

  static update(req, res) {
    return respond(
      res,
      () => WorkUpdateService.update(req.params.workUpdateId, req.body.workUpdate, req.user),
      'Work update updated successfully',
    );
  }
}
