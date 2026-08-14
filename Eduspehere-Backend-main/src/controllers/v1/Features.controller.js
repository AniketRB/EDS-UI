import { APIResponse } from '@/services/core/CustomResponse.js';
import { FeaturesService } from '@/services/v1/features.service.js';

export class FeaturesController {
  static async logObservation(req, res) {
    try {
      const data = await FeaturesService.logObservation(req.body);
      return APIResponse.success(res, data, 'Observation logged successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async submitQuizAttempt(req, res) {
    try {
      const data = await FeaturesService.submitQuizAttempt(req.params.quizId, req.body);
      return APIResponse.success(res, data, 'Quiz attempt submitted successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async upsertGrowthSnapshot(req, res) {
    try {
      const data = await FeaturesService.upsertGrowthSnapshot(req.body);
      return APIResponse.success(res, data, 'Growth snapshot saved successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async acknowledgeResource(req, res) {
    try {
      const data = await FeaturesService.acknowledgeResource(req.params.resourceId, req.body);
      return APIResponse.success(res, data, 'Resource acknowledged successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async submitHomework(req, res) {
    try {
      const data = await FeaturesService.submitHomework(req.params.resourceId, req.body);
      return APIResponse.success(res, data, 'Homework submitted successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async submitSparkResponse(req, res) {
    try {
      const data = await FeaturesService.submitSparkResponse(req.params.promptId, req.body);
      return APIResponse.success(res, data, 'Spark response submitted successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async moderateEcho(req, res) {
    try {
      const data = await FeaturesService.moderateEcho(req.params.echoId, req.body);
      return APIResponse.success(res, data, 'Echo moderated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async submitDrop(req, res) {
    try {
      const data = await FeaturesService.submitDrop(req.body);
      return APIResponse.success(res, data, 'Drop submitted successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async updateDropStatus(req, res) {
    try {
      const data = await FeaturesService.updateDropStatus(req.params.id, req.body);
      return APIResponse.success(res, data, 'Drop status updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async verifyAchievement(req, res) {
    try {
      const data = await FeaturesService.verifyAchievement(req.params.id, req.body);
      return APIResponse.success(res, data, 'Achievement reviewed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async reactToWallPost(req, res) {
    try {
      const data = await FeaturesService.reactToWallPost(req.params.postId, req.body);
      return APIResponse.success(res, data, 'Wall reaction saved successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async reviewWallPost(req, res) {
    try {
      const data = await FeaturesService.reviewWallPost(req.params.postId, req.body);
      return APIResponse.success(res, data, 'Wall post reviewed successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async publishAnnouncement(req, res) {
    try {
      const data = await FeaturesService.publishAnnouncement(req.params.announcementId, req.body);
      return APIResponse.success(res, data, 'Announcement published successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async markNotificationRecipient(req, res) {
    try {
      const data = await FeaturesService.markNotificationRecipient(
        req.params.recipientId,
        req.body,
      );
      return APIResponse.success(res, data, 'Notification recipient updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
