import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const RESOURCE_CONFIG = Object.freeze({
  schools: {
    model: 'school',
    orderBy: { createdAt: 'desc' },
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  'academic-years': {
    model: 'academicYear',
    requiredCreateFields: ['schoolId', 'name', 'startsOn', 'endsOn'],
    defaultWhere: ({ schoolId }) => ({ schoolId }),
    orderBy: [{ isCurrent: 'desc' }, { startsOn: 'desc' }],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  'academic-terms': {
    model: 'academicTerm',
    requiredCreateFields: ['academicYearId', 'name', 'startsOn', 'endsOn'],
    defaultWhere: ({ academicYearId }) => ({ academicYearId }),
    orderBy: [{ sortOrder: 'asc' }, { startsOn: 'asc' }],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  'grade-levels': {
    model: 'gradeLevel',
    requiredCreateFields: ['schoolId', 'name', 'gradeNumber'],
    defaultWhere: ({ schoolId }) => ({ schoolId }),
    orderBy: [{ sortOrder: 'asc' }, { gradeNumber: 'asc' }],
    softDeleteField: 'isActive',
    immutableFields: ['id', 'schoolId', 'createdAt', 'updatedAt'],
  },
  sections: {
    model: 'section',
    requiredCreateFields: ['schoolId', 'name'],
    defaultWhere: ({ schoolId }) => ({ schoolId }),
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    softDeleteField: 'isActive',
    immutableFields: ['id', 'schoolId', 'createdAt', 'updatedAt'],
  },
  'class-sections': {
    model: 'classSection',
    requiredCreateFields: [
      'schoolId',
      'academicYearId',
      'gradeLevelId',
      'sectionId',
      'displayName',
    ],
    defaultWhere: ({ schoolId, academicYearId }) => ({ schoolId, academicYearId }),
    include: {
      academicYear: true,
      gradeLevel: true,
      section: true,
    },
    orderBy: [{ displayName: 'asc' }],
    softDeleteField: 'isActive',
    immutableFields: ['id', 'schoolId', 'createdAt', 'updatedAt'],
  },
  subjects: {
    model: 'subject',
    requiredCreateFields: ['schoolId', 'name'],
    defaultWhere: ({ schoolId }) => ({ schoolId }),
    orderBy: [{ name: 'asc' }],
    softDeleteField: 'isActive',
    immutableFields: ['id', 'schoolId', 'createdAt', 'updatedAt'],
  },
  'class-subjects': {
    model: 'classSubject',
    requiredCreateFields: ['classSectionId', 'subjectId'],
    defaultWhere: ({ classSectionId }) => ({ classSectionId }),
    include: {
      classSection: true,
      subject: true,
    },
    orderBy: [{ sortOrder: 'asc' }],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  'teacher-assignments': {
    model: 'teacherAssignment',
    requiredCreateFields: ['teacherId', 'classSectionId', 'role'],
    defaultWhere: ({ teacherId, classSectionId }) => ({ teacherId, classSectionId }),
    include: {
      teacher: { include: { user: true } },
      classSection: true,
    },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  'subject-teacher-mappings': {
    model: 'subjectTeacherMapping',
    requiredCreateFields: ['teacherId', 'classSubjectId'],
    defaultWhere: ({ teacherId, classSubjectId }) => ({ teacherId, classSubjectId }),
    include: {
      teacher: { include: { user: true } },
      classSubject: { include: { subject: true, classSection: true } },
    },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  'student-enrollments': {
    model: 'studentEnrollment',
    requiredCreateFields: ['studentId', 'academicYearId', 'classSectionId'],
    defaultWhere: ({ studentId, academicYearId, classSectionId }) => ({
      studentId,
      academicYearId,
      classSectionId,
    }),
    include: {
      student: { include: { user: true } },
      academicYear: true,
      classSection: true,
    },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  houses: {
    model: 'house',
    requiredCreateFields: ['schoolId', 'name'],
    defaultWhere: ({ schoolId }) => ({ schoolId }),
    orderBy: [{ name: 'asc' }],
    softDeleteField: 'isActive',
    immutableFields: ['id', 'schoolId', 'createdAt', 'updatedAt'],
  },
  users: {
    model: 'user',
    requiredCreateFields: ['kind', 'fullName'],
    defaultWhere: ({ schoolId, kind, status }) => ({ schoolId, kind, status }),
    include: {
      roles: { include: { role: true } },
      studentProfile: true,
      teacherProfile: true,
      adminProfile: true,
    },
    orderBy: [{ createdAt: 'desc' }],
    transformCreate: (data) => {
      const { password, ...rest } = data;
      return {
        ...rest,
        passwordHash: password ? hashPassword(password) : data.passwordHash,
      };
    },
    transformUpdate: (data) => {
      const { password, ...rest } = data;
      return {
        ...rest,
        ...(password ? { passwordHash: hashPassword(password) } : {}),
      };
    },
    redactFields: ['passwordHash'],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  'student-profiles': {
    model: 'studentProfile',
    requiredCreateFields: ['userId', 'schoolId'],
    defaultWhere: ({ schoolId }) => ({ schoolId }),
    include: { user: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'userId', 'schoolId', 'createdAt', 'updatedAt'],
  },
  'teacher-profiles': {
    model: 'teacherProfile',
    requiredCreateFields: ['userId', 'schoolId'],
    defaultWhere: ({ schoolId }) => ({ schoolId }),
    include: { user: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'userId', 'schoolId', 'createdAt', 'updatedAt'],
  },
  'admin-profiles': {
    model: 'adminProfile',
    requiredCreateFields: ['userId', 'kind'],
    defaultWhere: ({ schoolId, kind }) => ({ schoolId, kind }),
    include: { user: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'userId', 'createdAt', 'updatedAt'],
  },
  roles: {
    model: 'role',
    requiredCreateFields: ['slug', 'name'],
    defaultWhere: ({ schoolId }) => ({ schoolId }),
    include: { permissions: { include: { permission: true } } },
    orderBy: [{ name: 'asc' }],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  permissions: {
    model: 'permission',
    requiredCreateFields: ['slug', 'name', 'module'],
    defaultWhere: ({ schoolId, module }) => ({ schoolId, module }),
    orderBy: [{ module: 'asc' }, { slug: 'asc' }],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  'config-values': {
    model: 'configValue',
    requiredCreateFields: ['key', 'value'],
    defaultWhere: ({ schoolId, scope, key }) => ({ schoolId, scope, key }),
    orderBy: [{ key: 'asc' }],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  'feature-flags': {
    model: 'featureFlag',
    requiredCreateFields: ['key'],
    defaultWhere: ({ schoolId, key }) => ({ schoolId, key }),
    orderBy: [{ key: 'asc' }],
    immutableFields: ['id', 'createdAt', 'updatedAt'],
  },
  'growth-dimensions': {
    model: 'growthDimension',
    requiredCreateFields: ['code', 'name', 'defaultWeight'],
    orderBy: [{ sortOrder: 'asc' }],
    softDeleteField: 'isActive',
    immutableFields: ['id'],
  },
  'growth-states': {
    model: 'growthState',
    requiredCreateFields: ['code', 'label', 'minScore', 'maxScore'],
    orderBy: [{ sortOrder: 'asc' }],
    immutableFields: ['id'],
  },
  'growth-cycles': {
    model: 'growthCycle',
    requiredCreateFields: ['schoolId', 'academicYearId', 'cycleNumber', 'startsOn', 'endsOn'],
    defaultWhere: ({ schoolId, academicYearId, status }) => ({ schoolId, academicYearId, status }),
    include: { academicYear: true, academicTerm: true },
    orderBy: [{ startsOn: 'desc' }],
    immutableFields: ['id', 'schoolId', 'createdAt', 'updatedAt'],
  },
  'growth-score-snapshots': {
    model: 'growthScoreSnapshot',
    requiredCreateFields: ['studentId', 'cycleId', 'overallScore'],
    defaultWhere: ({ studentId, cycleId }) => ({ studentId, cycleId }),
    include: {
      student: { include: { user: true } },
      cycle: true,
      growthState: true,
      dimensions: true,
    },
    orderBy: [{ computedAt: 'desc' }],
    immutableFields: ['id', 'studentId', 'cycleId', 'computedAt'],
  },
  'dimension-scores': {
    model: 'dimensionScore',
    requiredCreateFields: ['snapshotId', 'dimensionId', 'value', 'weight'],
    defaultWhere: ({ snapshotId, dimensionId }) => ({ snapshotId, dimensionId }),
    include: { dimension: true },
    immutableFields: ['id'],
  },
  'activity-events': {
    model: 'activityEvent',
    requiredCreateFields: ['schoolId', 'studentId', 'type', 'sourceType'],
    defaultWhere: ({ schoolId, studentId, cycleId, type }) => ({
      schoolId,
      studentId,
      cycleId,
      type,
    }),
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'schoolId', 'studentId', 'createdAt'],
  },
  'observation-tags': {
    model: 'observationTag',
    requiredCreateFields: ['type', 'label', 'slug'],
    defaultWhere: ({ schoolId, type }) => ({ schoolId, type }),
    orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
    softDeleteField: 'isActive',
    immutableFields: ['id'],
  },
  observations: {
    model: 'observation',
    requiredCreateFields: ['studentId', 'teacherUserId', 'cycleId', 'type'],
    defaultWhere: ({ studentId, teacherUserId, cycleId, type }) => ({
      studentId,
      teacherUserId,
      cycleId,
      type,
    }),
    include: { student: { include: { user: true } }, teacher: true, cycle: true, tag: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'studentId', 'teacherUserId', 'cycleId', 'createdAt'],
  },
  'concern-escalations': {
    model: 'concernEscalation',
    requiredCreateFields: ['studentId', 'cycleId', 'tier'],
    defaultWhere: ({ studentId, cycleId, status }) => ({ studentId, cycleId, status }),
    include: { student: { include: { user: true } }, cycle: true },
    orderBy: [{ openedAt: 'desc' }],
    immutableFields: ['id', 'studentId', 'cycleId', 'openedAt'],
  },
  'disciplinary-incidents': {
    model: 'disciplinaryIncident',
    requiredCreateFields: ['studentId', 'adminUserId', 'cycleId', 'title'],
    defaultWhere: ({ studentId, cycleId, resolved }) => ({ studentId, cycleId, resolved }),
    include: { student: { include: { user: true } }, admin: true, cycle: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'studentId', 'adminUserId', 'cycleId', 'createdAt'],
  },
  'anomaly-flags': {
    model: 'anomalyFlag',
    requiredCreateFields: ['cycleId', 'type', 'subjectType', 'details'],
    defaultWhere: ({ cycleId, type }) => ({ cycleId, type }),
    include: { cycle: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'cycleId', 'createdAt'],
  },
  quizzes: {
    model: 'quiz',
    requiredCreateFields: [
      'schoolId',
      'classSectionId',
      'teacherUserId',
      'title',
      'deadline',
      'answerKeyUnlockAt',
    ],
    defaultWhere: ({ schoolId, classSectionId, classSubjectId, teacherUserId, status }) => ({
      schoolId,
      classSectionId,
      classSubjectId,
      teacherUserId,
      status,
    }),
    include: { classSection: true, classSubject: true, questions: { include: { options: true } } },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'schoolId', 'teacherUserId', 'createdAt', 'updatedAt'],
  },
  'quiz-questions': {
    model: 'quizQuestion',
    requiredCreateFields: ['quizId', 'text'],
    defaultWhere: ({ quizId, subjectId }) => ({ quizId, subjectId }),
    include: { options: true },
    orderBy: [{ sortOrder: 'asc' }],
    immutableFields: ['id'],
  },
  'quiz-options': {
    model: 'quizOption',
    requiredCreateFields: ['questionId', 'text'],
    defaultWhere: ({ questionId }) => ({ questionId }),
    orderBy: [{ sortOrder: 'asc' }],
    immutableFields: ['id'],
  },
  'quiz-attempts': {
    model: 'quizAttempt',
    requiredCreateFields: ['quizId', 'studentId'],
    defaultWhere: ({ quizId, studentId, status }) => ({ quizId, studentId, status }),
    include: { quiz: true, student: { include: { user: true } }, answers: true },
    orderBy: [{ startedAt: 'desc' }],
    immutableFields: ['id', 'quizId', 'studentId', 'startedAt'],
  },
  'quiz-answers': {
    model: 'quizAnswer',
    requiredCreateFields: ['attemptId', 'questionId'],
    defaultWhere: ({ attemptId, questionId }) => ({ attemptId, questionId }),
    include: { question: true, selectedOption: true },
    immutableFields: ['id'],
  },
  resources: {
    model: 'resource',
    requiredCreateFields: ['schoolId', 'teacherUserId', 'type', 'targetType', 'title'],
    defaultWhere: ({ schoolId, teacherUserId, classSectionId, classSubjectId, type }) => ({
      schoolId,
      teacherUserId,
      classSectionId,
      classSubjectId,
      type,
    }),
    include: { classSection: true, classSubject: true, audiences: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'schoolId', 'teacherUserId', 'createdAt', 'updatedAt'],
  },
  'resource-audiences': {
    model: 'resourceAudience',
    requiredCreateFields: ['resourceId'],
    defaultWhere: ({ resourceId, studentId, classSectionId }) => ({
      resourceId,
      studentId,
      classSectionId,
    }),
    immutableFields: ['id'],
  },
  'resource-acknowledgements': {
    model: 'resourceAcknowledgement',
    requiredCreateFields: ['resourceId', 'studentId'],
    defaultWhere: ({ resourceId, studentId }) => ({ resourceId, studentId }),
    include: { resource: true, student: { include: { user: true } } },
    orderBy: [{ acknowledgedAt: 'desc' }],
    immutableFields: ['id', 'resourceId', 'studentId', 'acknowledgedAt'],
  },
  'homework-submissions': {
    model: 'homeworkSubmission',
    requiredCreateFields: ['resourceId', 'studentId'],
    defaultWhere: ({ resourceId, studentId, status }) => ({ resourceId, studentId, status }),
    include: { resource: true, student: { include: { user: true } } },
    orderBy: [{ submittedAt: 'desc' }],
    immutableFields: ['id', 'resourceId', 'studentId'],
  },
  'spark-prompts': {
    model: 'sparkPrompt',
    requiredCreateFields: ['schoolId', 'promptText', 'promptDate', 'launchAt', 'deadlineAt'],
    defaultWhere: ({ schoolId, classSectionId, status }) => ({ schoolId, classSectionId, status }),
    include: { classSection: true, responses: true },
    orderBy: [{ promptDate: 'desc' }],
    immutableFields: ['id', 'schoolId', 'createdAt', 'updatedAt'],
  },
  'spark-responses': {
    model: 'sparkResponse',
    requiredCreateFields: ['promptId', 'studentId', 'responseText'],
    defaultWhere: ({ promptId, studentId, status }) => ({ promptId, studentId, status }),
    include: { prompt: true, student: { include: { user: true } } },
    orderBy: [{ submittedAt: 'desc' }],
    immutableFields: ['id', 'promptId', 'studentId', 'submittedAt'],
  },
  'spark-streaks': {
    model: 'sparkStreak',
    requiredCreateFields: ['studentId'],
    defaultWhere: ({ studentId }) => ({ studentId }),
    include: { student: { include: { user: true } } },
    immutableFields: ['id', 'studentId'],
  },
  'spark-wall-selections': {
    model: 'sparkWallSelection',
    requiredCreateFields: ['classSectionId', 'weekStart'],
    defaultWhere: ({ classSectionId }) => ({ classSectionId }),
    orderBy: [{ weekStart: 'desc' }],
    immutableFields: ['id', 'classSectionId', 'createdAt'],
  },
  echoes: {
    model: 'echo',
    requiredCreateFields: ['studentId', 'classSectionId', 'text'],
    defaultWhere: ({ studentId, classSectionId, status }) => ({
      studentId,
      classSectionId,
      status,
    }),
    include: { student: { include: { user: true } }, classSection: true, remarks: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'studentId', 'classSectionId', 'createdAt', 'updatedAt'],
  },
  'echo-remarks': {
    model: 'echoRemark',
    requiredCreateFields: ['echoId', 'teacherUserId', 'text'],
    defaultWhere: ({ echoId, teacherUserId }) => ({ echoId, teacherUserId }),
    include: { echo: true, teacher: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'echoId', 'teacherUserId', 'createdAt'],
  },
  'drop-categories': {
    model: 'dropCategory',
    requiredCreateFields: ['slug', 'label', 'routesTo'],
    defaultWhere: ({ schoolId }) => ({ schoolId }),
    orderBy: [{ label: 'asc' }],
    softDeleteField: 'isActive',
    immutableFields: ['id'],
  },
  'drop-submissions': {
    model: 'dropSubmission',
    requiredCreateFields: ['schoolId', 'categoryId', 'text'],
    defaultWhere: ({ schoolId, categoryId, status }) => ({ schoolId, categoryId, status }),
    include: { category: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'schoolId', 'categoryId', 'text', 'createdAt'],
  },
  achievements: {
    model: 'achievement',
    requiredCreateFields: ['studentId', 'title', 'category'],
    defaultWhere: ({ studentId, status }) => ({ studentId, status }),
    include: { student: { include: { user: true } }, loggedBy: true, verifiedBy: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'studentId', 'createdAt', 'updatedAt'],
  },
  badges: {
    model: 'badgeAward',
    requiredCreateFields: ['studentId', 'type', 'label'],
    defaultWhere: ({ studentId, type }) => ({ studentId, type }),
    include: { student: { include: { user: true } } },
    orderBy: [{ earnedAt: 'desc' }],
    immutableFields: ['id', 'studentId', 'earnedAt'],
  },
  'honour-board': {
    model: 'honourBoardEntry',
    requiredCreateFields: ['type'],
    defaultWhere: ({ cycleId, houseId, studentId, type }) => ({
      cycleId,
      houseId,
      studentId,
      type,
    }),
    include: { cycle: true, house: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'createdAt'],
  },
  'wall-posts': {
    model: 'wallPost',
    requiredCreateFields: ['schoolId', 'scope', 'contentType'],
    defaultWhere: ({ schoolId, classSectionId, scope, status, public: isPublic }) => ({
      schoolId,
      classSectionId,
      scope,
      status,
      public: isPublic,
    }),
    include: { classSection: true, reviews: true, reactions: true },
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    immutableFields: ['id', 'schoolId', 'createdAt', 'updatedAt'],
  },
  'wall-post-reviews': {
    model: 'wallPostReview',
    requiredCreateFields: ['postId', 'action'],
    defaultWhere: ({ postId, reviewerUserId }) => ({ postId, reviewerUserId }),
    include: { post: true },
    orderBy: [{ reviewedAt: 'desc' }],
    immutableFields: ['id', 'postId', 'reviewedAt'],
  },
  'wall-reactions': {
    model: 'wallReaction',
    requiredCreateFields: ['postId', 'kind'],
    defaultWhere: ({ postId, userId }) => ({ postId, userId }),
    immutableFields: ['id', 'postId', 'userId', 'createdAt'],
  },
  notifications: {
    model: 'notification',
    requiredCreateFields: ['schoolId', 'category', 'title', 'body'],
    defaultWhere: ({ schoolId, category }) => ({ schoolId, category }),
    include: { recipients: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'schoolId', 'createdAt'],
  },
  'notification-recipients': {
    model: 'notificationRecipient',
    requiredCreateFields: ['notificationId'],
    defaultWhere: ({ notificationId, studentId, userId }) => ({
      notificationId,
      studentId,
      userId,
    }),
    include: { notification: true, student: { include: { user: true } } },
    immutableFields: ['id', 'notificationId'],
  },
  announcements: {
    model: 'announcement',
    requiredCreateFields: ['schoolId', 'authorUserId', 'target', 'title', 'body'],
    defaultWhere: ({ schoolId, authorUserId, target, priority }) => ({
      schoolId,
      authorUserId,
      target,
      priority,
    }),
    include: { classTargets: true },
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'schoolId', 'authorUserId', 'createdAt', 'updatedAt'],
  },
  'planner-events': {
    model: 'plannerEvent',
    requiredCreateFields: ['schoolId', 'teacherUserId', 'eventType', 'title', 'startsAt'],
    defaultWhere: ({ schoolId, teacherUserId, classSectionId, eventType }) => ({
      schoolId,
      teacherUserId,
      classSectionId,
      eventType,
    }),
    include: { classSection: true },
    orderBy: [{ startsAt: 'asc' }],
    immutableFields: ['id', 'schoolId', 'teacherUserId', 'createdAt', 'updatedAt'],
  },
  'work-updates': {
    model: 'workUpdate',
    requiredCreateFields: ['teacherUserId', 'text'],
    defaultWhere: ({ teacherUserId, sharedWithAdmin }) => ({ teacherUserId, sharedWithAdmin }),
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'teacherUserId', 'createdAt'],
  },
  'performance-snapshots': {
    model: 'performanceSnapshot',
    requiredCreateFields: ['teacherId', 'periodStart', 'periodEnd'],
    defaultWhere: ({ teacherId }) => ({ teacherId }),
    include: { teacher: { include: { user: true } } },
    orderBy: [{ periodStart: 'desc' }],
    immutableFields: ['id', 'teacherId', 'computedAt'],
  },
  'audit-logs': {
    model: 'auditLog',
    requiredCreateFields: ['action', 'entityType'],
    defaultWhere: ({ schoolId, actorUserId, entityType }) => ({
      schoolId,
      actorUserId,
      entityType,
    }),
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: [
      'id',
      'schoolId',
      'actorUserId',
      'action',
      'entityType',
      'entityId',
      'createdAt',
    ],
  },
  'viewing-as-sessions': {
    model: 'viewingAsSession',
    requiredCreateFields: ['schoolId', 'adminUserId', 'impersonatedUserId'],
    defaultWhere: ({ schoolId, adminUserId, impersonatedUserId }) => ({
      schoolId,
      adminUserId,
      impersonatedUserId,
    }),
    include: { admin: true, impersonatedUser: true },
    orderBy: [{ startedAt: 'desc' }],
    immutableFields: ['id', 'schoolId', 'adminUserId', 'impersonatedUserId', 'startedAt'],
  },
  'workflow-events': {
    model: 'workflowEvent',
    requiredCreateFields: ['schoolId', 'workflowKey', 'instanceId', 'eventType'],
    defaultWhere: ({ schoolId, workflowKey, instanceId }) => ({
      schoolId,
      workflowKey,
      instanceId,
    }),
    orderBy: [{ createdAt: 'desc' }],
    immutableFields: ['id', 'schoolId', 'workflowKey', 'instanceId', 'eventType', 'createdAt'],
  },
});

const getConfig = (resource) => {
  const config = RESOURCE_CONFIG[resource];
  if (!config) {
    throw new CustomError(`Unsupported master-data resource: ${resource}`, 404);
  }
  return config;
};

const compact = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));

const pickQuery = (query) =>
  compact({
    schoolId: query.schoolId,
    academicYearId: query.academicYearId,
    academicTermId: query.academicTermId,
    classSectionId: query.classSectionId,
    classSubjectId: query.classSubjectId,
    subjectId: query.subjectId,
    teacherId: query.teacherId,
    teacherUserId: query.teacherUserId,
    studentId: query.studentId,
    userId: query.userId,
    actorUserId: query.actorUserId,
    adminUserId: query.adminUserId,
    impersonatedUserId: query.impersonatedUserId,
    authorUserId: query.authorUserId,
    reviewerUserId: query.reviewerUserId,
    permissionId: query.permissionId,
    roleId: query.roleId,
    quizId: query.quizId,
    questionId: query.questionId,
    attemptId: query.attemptId,
    resourceId: query.resourceId,
    promptId: query.promptId,
    echoId: query.echoId,
    postId: query.postId,
    notificationId: query.notificationId,
    categoryId: query.categoryId,
    cycleId: query.cycleId,
    snapshotId: query.snapshotId,
    dimensionId: query.dimensionId,
    houseId: query.houseId,
    workflowKey: query.workflowKey,
    instanceId: query.instanceId,
    kind: query.kind,
    status: query.status,
    type: query.type,
    scope: query.scope,
    target: query.target,
    priority: query.priority,
    eventType: query.eventType,
    key: query.key,
    module: query.module,
    entityType: query.entityType,
    resolved: query.resolved === undefined ? undefined : query.resolved === 'true',
    public: query.public === undefined ? undefined : query.public === 'true',
    sharedWithAdmin:
      query.sharedWithAdmin === undefined ? undefined : query.sharedWithAdmin === 'true',
    isActive: query.isActive === undefined ? undefined : query.isActive === 'true',
  });

const sanitizeData = (data = {}, immutableFields = []) => {
  const sanitized = { ...data };
  for (const field of immutableFields) delete sanitized[field];
  return sanitized;
};

const assertRequired = (data, fields = []) => {
  const missing = fields.filter((field) => data[field] === undefined || data[field] === null);
  if (missing.length) {
    throw new CustomError(`Missing required field(s): ${missing.join(', ')}`, 400);
  }
};

const redactRecord = (record, fields = []) => {
  if (!record || !fields.length) return record;
  if (Array.isArray(record)) return record.map((item) => redactRecord(item, fields));
  const redacted = { ...record };
  for (const field of fields) delete redacted[field];
  return redacted;
};

export class MasterDataService {
  static listResources() {
    return Object.keys(RESOURCE_CONFIG);
  }

  static async list(resource, query) {
    const config = getConfig(resource);
    const filters = pickQuery(query);
    const where = config.defaultWhere ? config.defaultWhere(filters) : filters;

    return prisma[config.model]
      .findMany({
        where: compact(where),
        include: config.include,
        orderBy: config.orderBy,
      })
      .then((records) => redactRecord(records, config.redactFields));
  }

  static async get(resource, id) {
    const config = getConfig(resource);
    const record = await prisma[config.model].findUnique({
      where: { id },
      include: config.include,
    });

    if (!record) throw new CustomError(`${resource} record not found`, 404);
    return redactRecord(record, config.redactFields);
  }

  static async create(resource, data) {
    const config = getConfig(resource);
    assertRequired(data, config.requiredCreateFields);
    const createData = config.transformCreate ? config.transformCreate(data) : data;

    return prisma[config.model]
      .create({
        data: createData,
        include: config.include,
      })
      .then((record) => redactRecord(record, config.redactFields));
  }

  static async update(resource, id, data) {
    const config = getConfig(resource);
    await this.get(resource, id);
    const updateData = config.transformUpdate ? config.transformUpdate(data) : data;

    return prisma[config.model]
      .update({
        where: { id },
        data: sanitizeData(updateData, config.immutableFields),
        include: config.include,
      })
      .then((record) => redactRecord(record, config.redactFields));
  }

  static async remove(resource, id) {
    const config = getConfig(resource);
    await this.get(resource, id);

    if (config.softDeleteField) {
      return prisma[config.model]
        .update({
          where: { id },
          data: { [config.softDeleteField]: false },
          include: config.include,
        })
        .then((record) => redactRecord(record, config.redactFields));
    }

    return prisma[config.model]
      .delete({
        where: { id },
        include: config.include,
      })
      .then((record) => redactRecord(record, config.redactFields));
  }

  static async assignRoleToUser(userId, roleId) {
    return prisma.userRole.create({
      data: { userId, roleId },
      include: { user: true, role: true },
    });
  }

  static async removeRoleFromUser(userId, roleId) {
    const assignment = await prisma.userRole.findFirst({
      where: {
        userId,
        roleId,
        startsAt: { lte: new Date() },
        OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
      },
      orderBy: { startsAt: 'desc' },
    });
    if (!assignment) throw new CustomError('Active role assignment not found', 404);
    return prisma.userRole.update({
      where: { id: assignment.id },
      data: { endsAt: new Date() },
    });
  }

  static async assignPermissionToRole(roleId, permissionId) {
    return prisma.rolePermission.create({
      data: { roleId, permissionId },
      include: { role: true, permission: true },
    });
  }

  static async removePermissionFromRole(roleId, permissionId) {
    return prisma.rolePermission.delete({
      where: {
        roleId_permissionId: { roleId, permissionId },
      },
    });
  }

  static async upsertUserPermissionOverride(userId, permissionId, allowed, reason) {
    return prisma.userPermissionOverride.upsert({
      where: {
        userId_permissionId: { userId, permissionId },
      },
      create: { userId, permissionId, allowed, reason },
      update: { allowed, reason },
      include: { user: true, permission: true },
    });
  }

  static async removeUserPermissionOverride(userId, permissionId) {
    return prisma.userPermissionOverride.delete({
      where: {
        userId_permissionId: { userId, permissionId },
      },
    });
  }
}
