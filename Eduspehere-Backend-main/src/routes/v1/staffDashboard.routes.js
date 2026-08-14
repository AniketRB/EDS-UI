import { Router } from 'express';
import { StaffDashboardController } from '@/controllers/v1/StaffDashboard.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import { requireSchoolFeature } from '@/middlewares/feature.middleware.js';
import {
  anomalyParamsSchema,
  listAnomaliesQuerySchema,
  resolveAnomalySchema,
  staffActivityQuerySchema,
  alertClassTeacherSchema,
  staffDashboardClassParamsSchema,
  staffDashboardStudentParamsSchema,
  teacherGrowthStudentDetailQuerySchema,
  teacherGrowthStudentsQuerySchema,
} from '@/schema/edusphere/staffDashboard.schema.js';

const router = Router();

router.use(validateToken, requirePasswordChanged, requireTenantContext);

router.get(
  '/teacher',
  checkUserType('TEACHER'),
  checkPermissions('growth:view-assigned'),
  StaffDashboardController.teacherDashboard,
);
router.get(
  '/teacher/growth/classes',
  requireSchoolFeature('growth.enabled', 'Growth'),
  checkUserType('TEACHER'),
  checkPermissions('growth:view-assigned'),
  StaffDashboardController.teacherGrowthClasses,
);
router.get(
  '/teacher/growth/classes/:classSectionId/students',
  requireSchoolFeature('growth.enabled', 'Growth'),
  checkUserType('TEACHER'),
  checkPermissions('growth:view-assigned'),
  validateSchema({
    params: staffDashboardClassParamsSchema,
    query: teacherGrowthStudentsQuerySchema,
  }),
  StaffDashboardController.teacherGrowthStudents,
);
router.get(
  '/teacher/growth/students/:studentId',
  requireSchoolFeature('growth.enabled', 'Growth'),
  checkUserType('TEACHER'),
  checkPermissions('growth:view-assigned'),
  validateSchema({
    params: staffDashboardStudentParamsSchema,
    query: teacherGrowthStudentDetailQuerySchema,
  }),
  StaffDashboardController.teacherGrowthStudentDetail,
);

router.get(
  '/admin',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('academics:read'),
  StaffDashboardController.adminDashboard,
);
router.get(
  '/admin/growth',
  requireSchoolFeature('growth.enabled', 'Growth'),
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('academics:read'),
  StaffDashboardController.adminGrowth,
);
router.get(
  '/admin/staff-activity',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('academics:read'),
  validateSchema({ query: staffActivityQuerySchema }),
  StaffDashboardController.staffActivity,
);
router.post(
  '/admin/growth/students/:studentId/alert-class-teacher',
  requireSchoolFeature('growth.enabled', 'Growth'),
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('growth:manage'),
  validateSchema({
    params: staffDashboardStudentParamsSchema,
    body: alertClassTeacherSchema,
  }),
  StaffDashboardController.alertClassTeacher,
);

router.get(
  '/admin/anomalies',
  requireSchoolFeature('growth.enabled', 'Growth'),
  checkUserType('PRINCIPAL'),
  checkPermissions('growth:manage'),
  validateSchema({ query: listAnomaliesQuerySchema }),
  StaffDashboardController.listAnomalies,
);
router.get(
  '/admin/anomalies/:anomalyId',
  requireSchoolFeature('growth.enabled', 'Growth'),
  checkUserType('PRINCIPAL'),
  checkPermissions('growth:manage'),
  validateSchema({ params: anomalyParamsSchema }),
  StaffDashboardController.getAnomaly,
);
router.patch(
  '/admin/anomalies/:anomalyId/resolve',
  requireSchoolFeature('growth.enabled', 'Growth'),
  checkUserType('PRINCIPAL'),
  checkPermissions('growth:manage'),
  validateSchema({ params: anomalyParamsSchema, body: resolveAnomalySchema }),
  StaffDashboardController.resolveAnomaly,
);

export default router;
