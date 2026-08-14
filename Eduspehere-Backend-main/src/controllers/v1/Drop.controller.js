import { APIResponse } from '@/services/core/CustomResponse.js';
import { DropService } from '@/services/v1/drop.service.js';

export class DropController {
  static async listCategories(req, res) {
    try {
      const data = await DropService.listCategories(req.params.schoolSlug);
      return APIResponse.success(res, data, 'Drop categories fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async submit(req, res) {
    try {
      const data = await DropService.submit(
        req.params.schoolSlug,
        req.body,
        req.get('X-Drop-Device-Token'),
        req.app.locals.dropRateLimit,
      );
      return APIResponse.success(res, data, 'Drop submitted anonymously', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async submitForStudent(req, res) {
    try {
      const data = await DropService.submitForStudent(
        req.body,
        req.user,
        req.app.locals.dropRateLimit,
      );
      return APIResponse.success(res, data, 'Drop submitted anonymously', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async getReceipt(req, res) {
    try {
      const data = await DropService.getReceipt(req.params.schoolSlug, req.params.submissionId);
      return APIResponse.success(res, data, 'Drop receipt fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async listAddressedReceipts(req, res) {
    try {
      const data = await DropService.listAddressedReceipts(req.params.schoolSlug, req.query);
      return APIResponse.success(res, data, 'Addressed Drop receipts fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async listForSchool(req, res) {
    try {
      const data = await DropService.listForSchool(req.query, req.user);
      return APIResponse.success(res, data, 'School Drop submissions fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async getForSchool(req, res) {
    try {
      const data = await DropService.getForSchool(req.params.submissionId, req.user);
      return APIResponse.success(res, data, 'School Drop submission fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async updateForSchool(req, res) {
    try {
      const data = await DropService.updateForSchool(req.params.submissionId, req.body, req.user);
      return APIResponse.success(res, data, 'Drop submission updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
