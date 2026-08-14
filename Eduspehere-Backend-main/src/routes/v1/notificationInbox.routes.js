import { Router } from 'express';
import { NotificationInboxController } from '@/controllers/v1/NotificationInbox.controller.js';
import { TeacherNoticeController } from '@/controllers/v1/TeacherNotice.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import {
  createTeacherNoticeSchema,
  listNotificationsQuerySchema,
  listSentTeacherNoticesQuerySchema,
  notificationRecipientParamsSchema,
} from '@/schema/edusphere/notification.schema.js';

const router = Router();

router.use(validateToken, requirePasswordChanged, requireTenantContext);
router.post(
  '/notices',
  checkPermissions('notifications:compose'),
  validateSchema({ body: createTeacherNoticeSchema }),
  TeacherNoticeController.create,
);
router.get(
  '/notices/sent',
  checkPermissions(['notifications:sent:read-own', 'notifications:sent:read-school']),
  validateSchema({ query: listSentTeacherNoticesQuerySchema }),
  TeacherNoticeController.listSent,
);
router.get(
  '/',
  checkPermissions('notifications:read'),
  validateSchema({ query: listNotificationsQuerySchema }),
  NotificationInboxController.list,
);
router.patch(
  '/read-all',
  checkPermissions('notifications:read'),
  NotificationInboxController.markAllRead,
);
router.patch(
  '/:recipientId/read',
  checkPermissions('notifications:read'),
  validateSchema({ params: notificationRecipientParamsSchema }),
  NotificationInboxController.markRead,
);
router.patch(
  '/:recipientId/acknowledge',
  checkPermissions('notifications:read'),
  validateSchema({ params: notificationRecipientParamsSchema }),
  NotificationInboxController.acknowledge,
);

export default router;
