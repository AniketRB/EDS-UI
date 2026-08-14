import { Router } from 'express';
import { StudentNotificationController } from '@/controllers/v1/students/StudentNotification.controller.js';
import { higherOrderUserDataValidation } from '@/middlewares/validation.middleware.js';
import { StudentSchema } from '@/schema/student.schema.js';

const router = Router();

/**
 * Get unified notification summary (inbox + actions) for dashboard
 * Route: GET /api/v1/student/notifications/summary
 */
// router.get('/summary', StudentNotificationController.getNotificationSummary);

/**
 * Get all notifications (inbox + acknowledgements) in a single request
 * Route: GET /api/v1/student/notifications/all
 */
router.get('/all', StudentNotificationController.getAllNotifications);

/**
 * Get direct notifications for student
 * Route: GET /api/v1/student/notifications/direct
 */
router.get('/direct', StudentNotificationController.getDirectNotifications);

/**
 * Get broadcast notifications for student
 * Route: GET /api/v1/student/notifications/broadcast
 */
router.get('/broadcast', StudentNotificationController.getBroadcastNotifications);

/**
 * Get college level notifications for student
 * Route: GET /api/v1/student/notifications/broadcast-college-level
 */
router.get('/broadcast/college-level', StudentNotificationController.getCollegeLevelNotifications);

/**
 * Get direct acknowledgement notifications for student
 * Route: GET /api/v1/student/notifications/acknowledgements/direct
 */
router.get(
  '/acknowledgements/direct',
  StudentNotificationController.getDirectAcknowledgementNotifications,
);

/**
 * Get broadcast acknowledgement notifications for student
 * Route: GET /api/v1/student/notifications/acknowledgements/broadcast
 */
router.get(
  '/acknowledgements/broadcast',
  StudentNotificationController.getBroadcastAcknowledgementNotifications,
);

/**
 * Get college level acknowledgement notifications for student
 * Route: GET /api/v1/student/notifications/acknowledgements/college-level
 */
router.get(
  '/acknowledgements/college-level',
  StudentNotificationController.getCollegeLevelAcknowledgementNotifications,
);

/**
 * Create acknowledgement response for student
 * Route: POST /api/v1/student/notifications/acknowledgements/response
 */
router.post(
  '/acknowledgements/response',
  higherOrderUserDataValidation(StudentSchema.createAcknowledgementResponseSchema),
  StudentNotificationController.createAcknowledgementResponse,
);

export default router;
