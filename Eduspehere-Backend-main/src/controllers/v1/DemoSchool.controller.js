import { APIResponse } from '@/services/core/CustomResponse.js';
import { DemoSchoolService } from '@/services/v1/demoSchool.service.js';

const noStore = (res) => res.set('Cache-Control', 'no-store');

export class DemoSchoolController {
  static async create(req, res) {
    try {
      const data = await DemoSchoolService.create(
        req.user,
        req.get('Idempotency-Key'),
        req.app.locals.schoolUserCredentialDelivery,
      );
      return APIResponse.success(
        noStore(res),
        data,
        'Managed demo school created successfully',
        201,
      );
    } catch (error) {
      return APIResponse.error(noStore(res), error.message, error.statusCode);
    }
  }

  static async reset(req, res) {
    try {
      const data = await DemoSchoolService.reset(
        req.params.schoolId,
        req.body,
        req.user,
        req.get('Idempotency-Key'),
        req.app.locals.schoolUserCredentialDelivery,
      );
      return APIResponse.success(noStore(res), data, 'Managed demo school reset successfully');
    } catch (error) {
      return APIResponse.error(noStore(res), error.message, error.statusCode);
    }
  }
}
