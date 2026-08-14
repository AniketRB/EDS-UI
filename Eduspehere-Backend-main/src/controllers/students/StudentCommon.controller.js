import { APIResponse } from '@/services/core/CustomResponse.js';
import { StudentCommonService } from '@/services/v1/students/StudentCommon.service.js';

export class StudentCommonController {
  /**
   * Update growth meter
   * Route: /api/v1/student/common/update-growth-meter
   * Method: POST
   */
  static async updateGrowthMeter(req, res) {
    try {
      const { growthMeter, remark, studentId } = req.body;

      const result = await StudentCommonService.updateGrowthMeter(growthMeter, remark, studentId);
      return APIResponse.success(res, result, 'Growth meter updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
