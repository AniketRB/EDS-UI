import { Router } from 'express';
import { SchoolController } from '@/controllers/v1/School.controller.js';
import { tenantAcademicRelationshipsHandlers } from '@/controllers/v1/AcademicRelationships.controller.js';
import { AnnouncementController } from '@/controllers/v1/Announcement.controller.js';
import { WorkUpdateController } from '@/controllers/v1/WorkUpdate.controller.js';
import { TeacherTimetableController } from '@/controllers/v1/TeacherTimetable.controller.js';
import { StaffStudentProfileController } from '@/controllers/v1/StaffStudentProfile.controller.js';
import {
  checkPermissions,
  checkUserType,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import { auditParamsSchema, listAuditQuerySchema } from '@/schema/edusphere/audit.schema.js';
import {
  academicYearParamsSchema,
  createAcademicYearSchema,
  createClassSectionSchema,
  createClassSubjectSchema,
  createGradeLevelSchema,
  createSectionSchema,
  createSubjectSchema,
  updateAcademicYearSchema,
} from '@/schema/edusphere/academicSetup.schema.js';
import {
  classRelationshipParamsSchema,
  createStudentEnrollmentSchema,
  createSubjectTeacherMappingSchema,
  createTeacherAssignmentSchema,
  moveStudentEnrollmentSchema,
} from '@/schema/edusphere/academicRelationships.schema.js';
import {
  createAnnouncementSchema,
  listAnnouncementsQuerySchema,
} from '@/schema/edusphere/announcement.schema.js';
import { updateSchoolConfigurationSchema } from '@/schema/edusphere/configuration.schema.js';
import {
  achievementCategoryParamsSchema,
  createAchievementCategorySchema,
  updateAchievementCategorySchema,
} from '@/schema/edusphere/achievement.schema.js';
import { updateSchoolProfileSchema } from '@/schema/edusphere/onboarding.schema.js';
import {
  bulkInviteTenantUsersSchema,
  importStudentsSchema,
  inviteTenantUserSchema,
  issueStudentCredentialsSchema,
  listTenantUsersQuerySchema,
  rotateStudentCredentialSchema,
  studentUserParamsSchema,
  updateStaffStudentProfileSchema,
} from '@/schema/edusphere/school.schema.js';
import {
  createWorkUpdateSchema,
  listWorkUpdatesQuerySchema,
  updateWorkUpdateSchema,
  workUpdateParamsSchema,
} from '@/schema/edusphere/workUpdate.schema.js';
import {
  createTeacherTimetablePeriodSchema,
  listTeacherTimetablePeriodsQuerySchema,
  teacherTimetablePeriodParamsSchema,
} from '@/schema/edusphere/teacherTimetable.schema.js';

const router = Router();

router.use(validateToken, requirePasswordChanged, requireTenantContext);

router.get('/context', SchoolController.getContext);

router
  .route('/announcements')
  .get(
    checkPermissions('announcements:manage'),
    validateSchema({ query: listAnnouncementsQuerySchema }),
    AnnouncementController.list,
  )
  .post(
    checkPermissions('announcements:manage'),
    validateSchema({ body: createAnnouncementSchema }),
    AnnouncementController.create,
  );

router
  .route('/work-updates')
  .get(
    checkPermissions(['work-updates:manage-own', 'work-updates:read-shared']),
    validateSchema({ query: listWorkUpdatesQuerySchema }),
    WorkUpdateController.list,
  )
  .post(
    checkPermissions('work-updates:manage-own'),
    validateSchema({ body: createWorkUpdateSchema }),
    WorkUpdateController.create,
  );
router.patch(
  '/work-updates/:workUpdateId',
  checkPermissions('work-updates:manage-own'),
  validateSchema({ params: workUpdateParamsSchema, body: updateWorkUpdateSchema }),
  WorkUpdateController.update,
);

router.get(
  '/audit',
  checkPermissions(['audit:view-school', 'audit:view-own']),
  validateSchema({ query: listAuditQuerySchema }),
  SchoolController.getAudit,
);
router.get(
  '/audit/:auditId',
  checkPermissions(['audit:view-school', 'audit:view-own']),
  validateSchema({ params: auditParamsSchema }),
  SchoolController.getAuditDetail,
);

router.patch(
  '/students/:studentUserId/profile',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN']),
  checkPermissions('school:users:manage'),
  validateSchema({ params: studentUserParamsSchema, body: updateStaffStudentProfileSchema }),
  StaffStudentProfileController.update,
);

router.patch(
  '/profile',
  checkPermissions('school:profile:manage'),
  validateSchema({ body: updateSchoolProfileSchema }),
  SchoolController.updateProfile,
);

router.get(
  '/academic-setup',
  checkPermissions('academics:read'),
  SchoolController.getAcademicSetup,
);
router
  .route('/academic-setup/timetable-periods')
  .get(
    checkPermissions('academics:manage'),
    validateSchema({ query: listTeacherTimetablePeriodsQuerySchema }),
    TeacherTimetableController.listAdministration,
  )
  .post(
    checkPermissions('academics:manage'),
    validateSchema({ body: createTeacherTimetablePeriodSchema }),
    TeacherTimetableController.create,
  );
router.patch(
  '/academic-setup/timetable-periods/:periodId/archive',
  checkPermissions('academics:manage'),
  validateSchema({ params: teacherTimetablePeriodParamsSchema }),
  TeacherTimetableController.archive,
);
router.post(
  '/academic-setup/academic-years',
  checkPermissions('academics:manage'),
  validateSchema({ body: createAcademicYearSchema }),
  SchoolController.createAcademicYear,
);
router.patch(
  '/academic-setup/academic-years/:academicYearId',
  checkPermissions('academics:manage'),
  validateSchema({ params: academicYearParamsSchema, body: updateAcademicYearSchema }),
  SchoolController.updateAcademicYear,
);
router.post(
  '/academic-setup/grade-levels',
  checkPermissions('academics:manage'),
  validateSchema({ body: createGradeLevelSchema }),
  SchoolController.createGradeLevel,
);
router.post(
  '/academic-setup/sections',
  checkPermissions('academics:manage'),
  validateSchema({ body: createSectionSchema }),
  SchoolController.createSection,
);
router.post(
  '/academic-setup/subjects',
  checkPermissions('academics:manage'),
  validateSchema({ body: createSubjectSchema }),
  SchoolController.createSubject,
);
router.post(
  '/academic-setup/class-sections',
  checkPermissions('academics:manage'),
  validateSchema({ body: createClassSectionSchema }),
  SchoolController.createClassSection,
);
router.post(
  '/academic-setup/class-subjects',
  checkPermissions('academics:manage'),
  validateSchema({ body: createClassSubjectSchema }),
  SchoolController.createClassSubject,
);
router.get(
  '/academic-setup/class-sections/:classSectionId/relationships',
  checkPermissions('academics:manage'),
  validateSchema({ params: classRelationshipParamsSchema }),
  tenantAcademicRelationshipsHandlers.getClassRelationships,
);
router.post(
  '/academic-setup/teacher-assignments',
  checkPermissions('academics:manage'),
  validateSchema({ body: createTeacherAssignmentSchema }),
  tenantAcademicRelationshipsHandlers.createTeacherAssignment,
);
router.post(
  '/academic-setup/subject-teacher-mappings',
  checkPermissions('academics:manage'),
  validateSchema({ body: createSubjectTeacherMappingSchema }),
  tenantAcademicRelationshipsHandlers.createSubjectTeacherMapping,
);
router.post(
  '/academic-setup/enrollments',
  checkPermissions('academics:manage'),
  validateSchema({ body: createStudentEnrollmentSchema }),
  tenantAcademicRelationshipsHandlers.enrollStudent,
);
router.post(
  '/academic-setup/enrollment-movements',
  checkPermissions('academics:manage'),
  validateSchema({ body: moveStudentEnrollmentSchema }),
  tenantAcademicRelationshipsHandlers.moveStudent,
);

router
  .route('/configuration')
  .get(checkPermissions('config:read'), SchoolController.getConfiguration)
  .patch(
    checkPermissions('config:manage'),
    validateSchema({ body: updateSchoolConfigurationSchema }),
    SchoolController.updateConfiguration,
  );

router
  .route('/configuration/achievement-categories')
  .get(
    checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']),
    checkPermissions('config:read'),
    SchoolController.listAchievementCategories,
  )
  .post(
    checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']),
    checkPermissions('config:manage'),
    validateSchema({ body: createAchievementCategorySchema }),
    SchoolController.createAchievementCategory,
  );

router.patch(
  '/configuration/achievement-categories/:categoryId',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']),
  checkPermissions('config:manage'),
  validateSchema({
    params: achievementCategoryParamsSchema,
    body: updateAchievementCategorySchema,
  }),
  SchoolController.updateAchievementCategory,
);

router
  .route('/users')
  .get(
    checkPermissions('school:users:manage'),
    validateSchema({ query: listTenantUsersQuerySchema }),
    SchoolController.listUsers,
  )
  .post(
    checkPermissions('school:users:manage'),
    validateSchema({ body: inviteTenantUserSchema }),
    SchoolController.inviteUser,
  );

router.post(
  '/users/bulk',
  checkPermissions('school:users:manage'),
  validateSchema({ body: bulkInviteTenantUsersSchema }),
  SchoolController.bulkInviteUsers,
);

router.post(
  '/students/import',
  checkPermissions('school:users:manage'),
  validateSchema({ body: importStudentsSchema }),
  SchoolController.importStudents,
);

router.post(
  '/students/credentials/issue',
  checkPermissions('school:users:manage'),
  validateSchema({ body: issueStudentCredentialsSchema }),
  SchoolController.issueStudentCredentials,
);

router.get(
  '/students/:studentUserId/profile',
  checkUserType(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER']),
  checkPermissions(['academics:read', 'growth:view-assigned']),
  validateSchema({ params: studentUserParamsSchema }),
  StaffStudentProfileController.get,
);

router.post(
  '/students/:studentUserId/credentials/rotate',
  checkPermissions('school:users:manage'),
  validateSchema({ params: studentUserParamsSchema, body: rotateStudentCredentialSchema }),
  SchoolController.rotateStudentCredential,
);

export default router;
