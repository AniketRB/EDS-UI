import { APIResponse } from '@/services/core/CustomResponse.js';
import { EchoService } from '@/services/v1/echo.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class EchoController {
  static listFeed(req, res) {
    return respond(
      res,
      () => EchoService.listFeed(req.query, req.user),
      'Echo feed fetched successfully',
    );
  }

  static listClassFeed(req, res) {
    return respond(
      res,
      () => EchoService.listClassFeed(req.query, req.user),
      'Class Echo feed fetched successfully',
    );
  }

  static listSchoolModeration(req, res) {
    return respond(
      res,
      () => EchoService.listSchoolModeration(req.query, req.user),
      'School Echo approval queue fetched successfully',
    );
  }

  static publishSchool(req, res) {
    return respond(
      res,
      () => EchoService.publishSchool(req.params.echoId, req.user),
      'Echo published to the school wall successfully',
    );
  }

  static listOwn(req, res) {
    return respond(
      res,
      () => EchoService.listOwn(req.query, req.user),
      'Own Echoes fetched successfully',
    );
  }

  static submit(req, res) {
    return respond(
      res,
      () => EchoService.submit(req.body.echo, req.user, req.get('Idempotency-Key')),
      'Echo submitted successfully',
      201,
    );
  }

  static listModeration(req, res) {
    return respond(
      res,
      () => EchoService.listModeration(req.query, req.user),
      'Echo moderation queue fetched successfully',
    );
  }

  static moderate(req, res) {
    return respond(
      res,
      () => EchoService.moderate(req.params.echoId, req.body.moderation, req.user),
      'Echo moderation saved successfully',
    );
  }

  static scanOverdue(req, res) {
    return respond(
      res,
      () => EchoService.scanOverdue(req.user),
      'Overdue Echo moderation scan completed successfully',
    );
  }
}
