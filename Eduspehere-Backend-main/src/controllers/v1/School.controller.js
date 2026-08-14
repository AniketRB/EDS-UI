import { SCHOOL_ACCESS_MODES } from '@/domain/tenant/schoolAccess.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { AcademicSetupService } from '@/services/v1/academicSetup.service.js';
import { AchievementService } from '@/services/v1/achievement.service.js';
import { AuditService } from '@/services/v1/audit.service.js';
import { ConfigurationService } from '@/services/v1/configuration.service.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';
import { GrowthService } from '@/services/v1/growth.service.js';
import { SchoolService } from '@/services/v1/school.service.js';

const TENANT_ACCESS = SCHOOL_ACCESS_MODES.TENANT_OWN_SCHOOL;

const respond = async (res, operation, message, statusCode = 200, internalErrorMessage) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(
      res,
      error.statusCode ? error.message : (internalErrorMessage ?? error.message),
      error.statusCode ?? 500,
    );
  }
};

export class SchoolController {
  static async getContext(req, res) {
    try {
      const data = await SchoolService.getContext(req.user);
      return APIResponse.success(res, data, 'School context fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async listUsers(req, res) {
    try {
      const data = await SchoolService.listUsers(req.query, req.user);
      return APIResponse.success(res, data, 'School users fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async inviteUser(req, res) {
    try {
      const data = await SchoolService.inviteUser(req.body, {
        actor: req.user,
        idempotencyKey: req.get('Idempotency-Key'),
        credentialDelivery: req.app.locals.schoolUserCredentialDelivery,
      });
      return APIResponse.success(res, data, 'School user invited successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async bulkInviteUsers(req, res) {
    try {
      const data = await SchoolService.bulkInviteUsers(req.body, {
        actor: req.user,
        idempotencyKey: req.get('Idempotency-Key'),
        credentialDelivery: req.app.locals.schoolUserCredentialDelivery,
      });
      return APIResponse.success(res, data, 'School users imported successfully', 201);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async importStudents(req, res) {
    return respond(
      res,
      () => SchoolService.importStudents(req.body, req.user),
      'Students imported successfully',
      201,
    );
  }

  static async issueStudentCredentials(req, res) {
    res.set('Cache-Control', 'no-store');
    return respond(
      res,
      () => SchoolService.issueStudentCredentials(req.body, req.user),
      'Student credentials generated successfully',
      201,
    );
  }

  static async rotateStudentCredential(req, res) {
    res.set('Cache-Control', 'no-store');
    return respond(
      res,
      () => SchoolService.rotateStudentCredential(req.params.studentUserId, req.body, req.user),
      'Student credentials rotated successfully',
    );
  }

  static updateProfile(req, res) {
    return respond(
      res,
      () =>
        OnboardingService.updateSchoolProfile(undefined, req.body.school, req.user, TENANT_ACCESS),
      'School profile updated successfully',
    );
  }

  static getAcademicSetup(req, res) {
    return respond(
      res,
      () => AcademicSetupService.getSetup(undefined, req.user, TENANT_ACCESS),
      'Academic setup fetched successfully',
    );
  }

  static createAcademicYear(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createAcademicYear(
          undefined,
          req.body.academicYear,
          req.user,
          TENANT_ACCESS,
        ),
      'Academic year created successfully',
      201,
    );
  }

  static updateAcademicYear(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.updateAcademicYear(
          undefined,
          req.params.academicYearId,
          req.body.academicYear,
          req.user,
          TENANT_ACCESS,
        ),
      'Academic year updated successfully',
    );
  }

  static createGradeLevel(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createGradeLevel(
          undefined,
          req.body.gradeLevel,
          req.user,
          TENANT_ACCESS,
        ),
      'Grade level created successfully',
      201,
    );
  }

  static createSection(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createSection(undefined, req.body.section, req.user, TENANT_ACCESS),
      'Section created successfully',
      201,
    );
  }

  static createSubject(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createSubject(undefined, req.body.subject, req.user, TENANT_ACCESS),
      'Subject created successfully',
      201,
    );
  }

  static createClassSection(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createClassSection(
          undefined,
          req.body.classSection,
          req.user,
          TENANT_ACCESS,
        ),
      'Class section created successfully',
      201,
    );
  }

  static createClassSubject(req, res) {
    return respond(
      res,
      () =>
        AcademicSetupService.createClassSubject(
          undefined,
          req.body.classSubject,
          req.user,
          TENANT_ACCESS,
        ),
      'Class subject created successfully',
      201,
    );
  }

  static getConfiguration(req, res) {
    return respond(
      res,
      () => ConfigurationService.getSchoolConfiguration(undefined, req.user, TENANT_ACCESS),
      'School configuration fetched successfully',
      200,
      'School configuration could not be loaded. Please try again.',
    );
  }

  static updateConfiguration(req, res) {
    return respond(
      res,
      () =>
        ConfigurationService.updateSchoolConfiguration(
          undefined,
          req.body,
          req.user,
          TENANT_ACCESS,
        ),
      'School configuration updated successfully',
      200,
      'School configuration could not be saved. Please try again.',
    );
  }

  static listAchievementCategories(req, res) {
    return respond(
      res,
      () => AchievementService.listCategories({ includeInactive: true }, req.user),
      'Achievement categories fetched successfully',
    );
  }

  static createAchievementCategory(req, res) {
    return respond(
      res,
      () => AchievementService.createCategory(req.body.category, req.user),
      'Achievement category created successfully',
      201,
    );
  }

  static updateAchievementCategory(req, res) {
    return respond(
      res,
      () => AchievementService.updateCategory(req.params.categoryId, req.body.category, req.user),
      'Achievement category updated successfully',
    );
  }

  static getAudit(req, res) {
    return respond(
      res,
      () =>
        AuditService.listSchoolAudit({
          actor: req.user,
          accessMode: TENANT_ACCESS,
          query: req.query,
        }),
      'School audit activity fetched successfully',
    );
  }

  static getAuditDetail(req, res) {
    return respond(
      res,
      () =>
        AuditService.getSchoolAudit({
          actor: req.user,
          accessMode: TENANT_ACCESS,
          auditId: req.params.auditId,
        }),
      'School audit detail fetched successfully',
    );
  }
}
