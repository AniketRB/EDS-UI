import { APIResponse } from '@/services/core/CustomResponse.js';
import { AnomalyGovernanceService } from '@/services/v1/anomalyGovernance.service.js';
import { StaffDashboardService } from '@/services/v1/staffDashboard.service.js';

const handle = (operation, message) => async (req, res) => {
  try {
    return APIResponse.success(res, await operation(req), message);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class StaffDashboardController {
  static teacherDashboard = handle(
    (req) => StaffDashboardService.teacherDashboard(req.user),
    'Teacher dashboard fetched successfully',
  );

  static teacherGrowthClasses = handle(
    (req) => StaffDashboardService.teacherGrowthClasses(req.user),
    'Teacher Growth classes fetched successfully',
  );

  static teacherGrowthStudents = handle(
    (req) =>
      StaffDashboardService.teacherGrowthStudents(req.params.classSectionId, req.query, req.user),
    'Teacher Growth students fetched successfully',
  );

  static teacherGrowthStudentDetail = handle(
    (req) =>
      StaffDashboardService.teacherGrowthStudentDetail(req.params.studentId, req.query, req.user),
    'Teacher Growth student detail fetched successfully',
  );

  static adminDashboard = handle(
    (req) => StaffDashboardService.adminDashboard(req.user),
    'School dashboard fetched successfully',
  );

  static adminGrowth = handle(
    (req) => StaffDashboardService.adminGrowth(req.user),
    'School Growth analytics fetched successfully',
  );

  static staffActivity = handle(
    (req) => StaffDashboardService.staffActivity(req.query, req.user),
    'Staff activity overview fetched successfully',
  );

  static alertClassTeacher = handle(
    (req) =>
      StaffDashboardService.alertClassTeacher(req.params.studentId, req.body.reason, req.user),
    'Class Teacher alerted successfully',
  );

  static listAnomalies = handle(
    (req) => AnomalyGovernanceService.list(req.query, req.user),
    'Growth anomalies fetched successfully',
  );

  static getAnomaly = handle(
    (req) => AnomalyGovernanceService.get(req.params.anomalyId, req.user),
    'Growth anomaly fetched successfully',
  );

  static resolveAnomaly = handle(
    (req) => AnomalyGovernanceService.resolve(req.params.anomalyId, req.body.reason, req.user),
    'Growth anomaly resolved successfully',
  );
}
