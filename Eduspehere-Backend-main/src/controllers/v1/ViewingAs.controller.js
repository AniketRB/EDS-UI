import { APIResponse } from '@/services/core/CustomResponse.js';
import { ViewingAsService } from '@/services/v1/viewingAs.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class ViewingAsController {
  static listTargets(req, res) {
    return respond(
      res,
      () => ViewingAsService.listTargets(req.query, req.user),
      'Viewing As targets fetched successfully',
    );
  }

  static start(req, res) {
    return respond(
      res,
      () => ViewingAsService.start(req.body.session, req.user),
      'Read-only Viewing As session started successfully',
      201,
    );
  }

  static end(req, res) {
    return respond(
      res,
      () => ViewingAsService.end(req.params.sessionId, req.user),
      'Viewing As session ended successfully',
    );
  }
}
