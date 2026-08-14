import { APIResponse } from '@/services/core/CustomResponse.js';
import { WallService } from '@/services/v1/wall.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class WallController {
  static createPost(req, res) {
    return respond(
      res,
      () => WallService.createPost(req.body.post, req.user, req.get('Idempotency-Key')),
      'School Wall post submitted successfully',
      201,
    );
  }

  static listPosts(req, res) {
    return respond(
      res,
      () => WallService.listPosts(req.query, req.user),
      'School Wall posts fetched successfully',
    );
  }

  static listClassFeed(req, res) {
    return respond(
      res,
      () => WallService.listClassFeed(req.query, req.user),
      'Class Wall feed fetched successfully',
    );
  }

  static updateRequestedPost(req, res) {
    return respond(
      res,
      () => WallService.updateRequestedPost(req.params.postId, req.body.post, req.user),
      'School Wall post resubmitted successfully',
    );
  }

  static reviewPost(req, res) {
    return respond(
      res,
      () => WallService.reviewPost(req.params.postId, req.body.review, req.user),
      'School Wall review saved successfully',
    );
  }

  static promoteClassPost(req, res) {
    return respond(
      res,
      () => WallService.promoteClassPost(req.params.postId, req.user),
      'Class Wall post promoted to the School Wall successfully',
    );
  }

  static createConsent(req, res) {
    return respond(
      res,
      () => WallService.createConsent(req.body.consent, req.user),
      'Publication consent recorded successfully',
      201,
    );
  }

  static listConsents(req, res) {
    return respond(
      res,
      () => WallService.listConsents(req.query, req.user),
      'Publication consents fetched successfully',
    );
  }

  static revokeConsent(req, res) {
    return respond(
      res,
      () => WallService.revokeConsent(req.params.consentId, req.user),
      'Publication consent revoked successfully',
    );
  }

  static scanOverdue(req, res) {
    return respond(
      res,
      () => WallService.processOverdue({ schoolId: req.user.schoolId }),
      'School Wall expiry scan completed successfully',
    );
  }

  static readPublic(req, res) {
    res.set('Cache-Control', 'no-store');
    return respond(
      res,
      () => WallService.readPublic(req.params.schoolSlug, req.query),
      'Public School Wall fetched successfully',
    );
  }
}
