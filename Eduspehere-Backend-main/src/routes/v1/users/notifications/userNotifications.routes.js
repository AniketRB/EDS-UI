import { Router } from 'express';
import { UserNotificationController } from '@/controllers/users/UserNotification.controller.js';
import { validateToken, checkPermissions } from '@/middlewares/auth.middleware.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import { UserSchema } from '@/schema/user.schema.js';
import { PERMISSIONS } from '@/utils/constants/db.constant.js';

const router = Router();

// ── Send notifications ────────────────────────────────────────────────────────

router.get(
  '/dashboard',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.SEND),
  UserNotificationController.getDashboard,
);

router.get(
  '/student-specific-notifications',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.SEND),
  UserNotificationController.getAllStudentSpecificNotificationPostedByUser,
);

router.post(
  '/student-specific-notifications',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.SEND),
  higherOrderUserDataValidation(UserSchema.createStudentSpecificNotificationSchema),
  UserNotificationController.createStudentSpecificNotification,
);

router.get(
  '/broadcast-notifications',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.SEND),
  UserNotificationController.getAllBroadcastNotifications,
);

router.post(
  '/broadcast-notifications',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.SEND),
  higherOrderUserDataValidation(UserSchema.createBroadcastNotificationSchema),
  UserNotificationController.createBroadcastNotification,
);

router.post(
  '/:id/remind',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.SEND),
  validateRequestParams(ValidationSchema.idSchema),
  UserNotificationController.remindNotification,
);

// ── Acknowledgements ──────────────────────────────────────────────────────────

router.get(
  '/acknowledgement-notifications',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.MANAGE_ACKNOWLEDGEMENTS),
  UserNotificationController.getAcknowledgementNotifications,
);

router.post(
  '/acknowledgement-notifications/direct',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.MANAGE_ACKNOWLEDGEMENTS),
  higherOrderUserDataValidation(UserSchema.createDirectAcknowledgementNotificationSchema),
  UserNotificationController.createDirectAcknowledgementNotification,
);

router.post(
  '/acknowledgement-notifications/broadcast',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.MANAGE_ACKNOWLEDGEMENTS),
  higherOrderUserDataValidation(UserSchema.createBroadcastAcknowledgementNotificationSchema),
  UserNotificationController.createBroadcastAcknowledgementNotification,
);

router.get(
  '/acknowledgement-notifications/:id/responses',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.MANAGE_ACKNOWLEDGEMENTS),
  validateRequestParams(ValidationSchema.idSchema),
  UserNotificationController.getAcknowledgementNotificationsResponses,
);

router.post(
  '/acknowledgement-notifications/:id/remind',
  validateToken,
  checkPermissions(PERMISSIONS.NOTIFICATIONS.MANAGE_ACKNOWLEDGEMENTS),
  validateRequestParams(ValidationSchema.idSchema),
  UserNotificationController.remindAcknowledgementNotification,
);

export default router;
