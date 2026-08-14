import { APIResponse } from '@/services/core/CustomResponse.js';
import { ResourceService } from '@/services/v1/resource.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class ResourceController {
  static list(req, res) {
    return respond(
      res,
      () => ResourceService.list(req.query, req.user),
      'Learning activities fetched successfully',
    );
  }

  static create(req, res) {
    return respond(
      res,
      () => ResourceService.create(req.body.resource, req.user),
      'Learning activity created successfully',
      201,
    );
  }

  static archive(req, res) {
    return respond(
      res,
      () => ResourceService.archive(req.params.resourceId, req.user),
      'Learning activity archived successfully',
    );
  }

  static acknowledge(req, res) {
    return respond(
      res,
      () => ResourceService.acknowledge(req.params.resourceId, req.user),
      'Learning activity acknowledged successfully',
    );
  }

  static submitHomework(req, res) {
    return respond(
      res,
      () => ResourceService.submitHomework(req.params.resourceId, req.body.submission, req.user),
      'Learning activity response submitted successfully',
      201,
    );
  }

  static listHomeworkSubmissions(req, res) {
    return respond(
      res,
      () => ResourceService.listHomeworkSubmissions(req.params.resourceId, req.query, req.user),
      'Learning activity responses fetched successfully',
    );
  }

  static reviewHomework(req, res) {
    return respond(
      res,
      () =>
        ResourceService.reviewHomework(
          req.params.resourceId,
          req.params.submissionId,
          req.body.review,
          req.user,
        ),
      'Learning activity response reviewed successfully',
    );
  }

  static sendReminder(req, res) {
    return respond(
      res,
      () => ResourceService.sendReminder(req.params.resourceId, req.user),
      'Learning activity reminder processed successfully',
    );
  }
}
