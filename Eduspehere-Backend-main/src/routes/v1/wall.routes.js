import { Router } from 'express';
import { WallController } from '@/controllers/v1/Wall.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  consentParamsSchema,
  createPublicationConsentSchema,
  createWallPostSchema,
  listClassWallFeedQuerySchema,
  listPublicationConsentsQuerySchema,
  listWallPostsQuerySchema,
  publicWallParamsSchema,
  publicWallQuerySchema,
  reviewWallPostSchema,
  updateWallPostSchema,
  wallPostParamsSchema,
} from '@/schema/edusphere/wall.schema.js';

export const publicWallRouter = Router();
export const schoolWallRouter = Router();

publicWallRouter.get(
  '/:schoolSlug',
  validateSchema({ params: publicWallParamsSchema, query: publicWallQuerySchema }),
  WallController.readPublic,
);

schoolWallRouter.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
);

schoolWallRouter.get(
  '/class-feed',
  checkPermissions(['wall:read', 'wall:submit', 'wall:manage']),
  validateSchema({ query: listClassWallFeedQuerySchema }),
  WallController.listClassFeed,
);

schoolWallRouter
  .route('/')
  .get(
    checkPermissions(['wall:submit', 'wall:manage']),
    validateSchema({ query: listWallPostsQuerySchema }),
    WallController.listPosts,
  )
  .post(
    checkPermissions(['wall:submit', 'wall:manage']),
    validateSchema({ body: createWallPostSchema }),
    WallController.createPost,
  );

schoolWallRouter
  .route('/consents')
  .get(
    checkPermissions('wall:manage'),
    validateSchema({ query: listPublicationConsentsQuerySchema }),
    WallController.listConsents,
  )
  .post(
    checkPermissions('wall:manage'),
    validateSchema({ body: createPublicationConsentSchema }),
    WallController.createConsent,
  );

schoolWallRouter.post('/overdue-scan', checkPermissions('wall:manage'), WallController.scanOverdue);

schoolWallRouter.patch(
  '/consents/:consentId/revoke',
  checkPermissions('wall:manage'),
  validateSchema({ params: consentParamsSchema }),
  WallController.revokeConsent,
);

schoolWallRouter.patch(
  '/:postId/review',
  checkPermissions('wall:manage'),
  validateSchema({ params: wallPostParamsSchema, body: reviewWallPostSchema }),
  WallController.reviewPost,
);

schoolWallRouter.post(
  '/:postId/promote-school',
  checkPermissions('wall:manage'),
  validateSchema({ params: wallPostParamsSchema }),
  WallController.promoteClassPost,
);

schoolWallRouter.patch(
  '/:postId',
  checkPermissions(['wall:submit', 'wall:manage']),
  validateSchema({ params: wallPostParamsSchema, body: updateWallPostSchema }),
  WallController.updateRequestedPost,
);
