import { Router } from 'express';
import { FeaturesController } from '@/controllers/v1/Features.controller.js';

const router = Router();

router.post('/observations', FeaturesController.logObservation);
router.post('/quizzes/:quizId/attempts', FeaturesController.submitQuizAttempt);
router.put('/growth-snapshots', FeaturesController.upsertGrowthSnapshot);
router.post('/resources/:resourceId/acknowledge', FeaturesController.acknowledgeResource);
router.post('/resources/:resourceId/submissions', FeaturesController.submitHomework);
router.post('/spark-prompts/:promptId/responses', FeaturesController.submitSparkResponse);
router.patch('/echoes/:echoId/moderate', FeaturesController.moderateEcho);
router.post('/drop-submissions', FeaturesController.submitDrop);
router.patch('/drop-submissions/:id/status', FeaturesController.updateDropStatus);
router.patch('/achievements/:id/verify', FeaturesController.verifyAchievement);
router.post('/wall-posts/:postId/reactions', FeaturesController.reactToWallPost);
router.post('/wall-posts/:postId/reviews', FeaturesController.reviewWallPost);
router.patch('/announcements/:announcementId/publish', FeaturesController.publishAnnouncement);
router.patch('/notification-recipients/:recipientId', FeaturesController.markNotificationRecipient);

export default router;
