import { APIResponse } from '@/services/core/CustomResponse.js';
import { ResponseFeedbackService } from '@/services/v1/responseFeedback.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    return APIResponse.success(res, await operation(), message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class ResponseFeedbackController {
  static getOwn(req, res) {
    return respond(
      res,
      () => ResponseFeedbackService.getOwn(req.query, req.user),
      'Own response feedback fetched successfully',
    );
  }

  static save(req, res) {
    return respond(
      res,
      () => ResponseFeedbackService.save(req.body.feedback, req.user),
      'Response feedback saved successfully',
    );
  }

  static analytics(req, res) {
    return respond(
      res,
      () => ResponseFeedbackService.analytics(req.query, req.user),
      'Response feedback analytics fetched successfully',
    );
  }
}
