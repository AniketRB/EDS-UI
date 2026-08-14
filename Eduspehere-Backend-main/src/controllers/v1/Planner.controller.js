import { APIResponse } from '@/services/core/CustomResponse.js';
import { PlannerService } from '@/services/v1/planner.service.js';

export class PlannerController {
  static async list(req, res) {
    try {
      const data = await PlannerService.list(req.query, req.user);
      return APIResponse.success(res, data, 'Planner events fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async create(req, res) {
    try {
      const data = await PlannerService.create(
        req.body.event,
        req.user,
        req.get('Idempotency-Key'),
      );
      return APIResponse.success(res, data, 'Planner event scheduled successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
