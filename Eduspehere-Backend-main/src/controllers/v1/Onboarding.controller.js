import { SCHOOL_ACCESS_MODES } from '@/domain/tenant/schoolAccess.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { AuditService } from '@/services/v1/audit.service.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';

const SYSTEM_ADMIN_ACCESS = SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL;

export class OnboardingController {
  static async listSchoolTenants(req, res) {
    try {
      const data = await OnboardingService.listSchoolTenants(req.query, req.user);
      return APIResponse.success(res, data, 'School tenants fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async createSchoolTenant(req, res) {
    try {
      const data = await OnboardingService.createSchoolTenant(req.body, {
        actor: req.user,
        idempotencyKey: req.get('Idempotency-Key'),
      });
      return APIResponse.success(res, data, 'School tenant created successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async getSchoolTenant(req, res) {
    try {
      const data = await OnboardingService.getSchoolTenant(req.params.schoolId, req.user);
      return APIResponse.success(res, data, 'School tenant fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async updateSchoolProfile(req, res) {
    try {
      const data = await OnboardingService.updateSchoolProfile(
        req.params.schoolId,
        req.body.school,
        req.user,
        SYSTEM_ADMIN_ACCESS,
      );
      return APIResponse.success(res, data, 'School profile updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async updateSchoolStatus(req, res) {
    try {
      const data = await OnboardingService.updateSchoolStatus(
        req.params.schoolId,
        req.body.status,
        req.user,
      );
      return APIResponse.success(res, data, 'School status updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async listSchoolUsers(req, res) {
    try {
      const data = await OnboardingService.listSchoolUsers(
        req.params.schoolId,
        req.query,
        req.user,
      );
      return APIResponse.success(res, data, 'School users fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async inviteSchoolUser(req, res) {
    try {
      const data = await OnboardingService.inviteSchoolUser(req.params.schoolId, req.body, {
        actor: req.user,
        idempotencyKey: req.get('Idempotency-Key'),
        credentialDelivery: req.app.locals.schoolUserCredentialDelivery,
      });
      return APIResponse.success(res, data, 'School user invited successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async listSchoolAudit(req, res) {
    try {
      const data = await AuditService.listSchoolAudit({
        schoolId: req.params.schoolId,
        actor: req.user,
        accessMode: SYSTEM_ADMIN_ACCESS,
        query: req.query,
      });
      return APIResponse.success(res, data, 'School audit activity fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
