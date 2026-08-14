// Application Environment Types
export const APPLICATION_ENV_TYPES = Object.freeze({
  DEV: 'development',
  TEST: 'testing',
  PROD: 'production',
});

// Telegram Bot URL
export const TELEGRAM_MESSAGE_URL = (botToken) =>
  `https://api.telegram.org/bot${botToken}/sendMessage`;

// User Types
export const USER_TYPES = Object.freeze({
  SUPER_ADMIN: 'SuperAdmin',
  ADMIN: 'Admin',
  FACULTY: 'Faculty',
  USER: 'User',
  STUDENT: 'Student',
  DEPARTMENT: 'Department',
  SYSTEM_ADMIN: 'SystemAdmin',
});

// Token Types
export const TOKEN_TYPES = {
  ACCESS: 'accessToken',
  REFRESH: 'refreshToken',
};

// Server Responses
export const serverResponses = Object.freeze({
  INTERNAL_SERVER_ERROR: {
    message: 'Internal server Error',
    status: 500,
  },
  BAD_REQUEST: {
    message: 'Bad Request',
    status: 400,
  },
  NOT_FOUND: {
    message: 'Not Found',
    status: 404,
  },
  FORBIDDEN: {
    message: 'Forbidden',
    status: 403,
  },
  UNAUTHORIZED: {
    message: 'Unauthorized',
    status: 401,
  },
  SUCCESS: {
    message: 'Success',
    status: 200,
  },
  CREATED: {
    message: 'Created',
    status: 201,
  },
  ACCEPTED: {
    message: 'Accepted',
    status: 202,
  },
  NO_CONTENT: {
    message: 'No Content',
    status: 204,
  },
  BAD_GATEWAY: {
    message: 'Bad Gateway',
    status: 502,
  },
  SERVICE_UNAVAILABLE: {
    message: 'Service Unavailable',
    status: 503,
  },
  GATEWAY_TIMEOUT: {
    message: 'Gateway Timeout',
    status: 504,
  },
});

// Validation Types
export const VALIDATION_TYPES = Object.freeze({
  EMAIL: 'email',
  PASSWORD: 'passsword',
  PURE_NAME: 'pure_name',
  ALPHA_NAME: 'alpha_name',
  PHONE: 'phone',
  JSON: 'json',
  INTEGER: 'integer',
  NUMBER: 'number',
  STRING: 'string',
  ARRAY: 'array',
  DATETIME: 'datetime',
  CUSTOM: 'custom',
  OBJECT: 'object',
  BOOLEAN: 'boolean',
});

// Notification Channels
export const NOTIFICATION_CHANNEL = Object.freeze({
  EMAIL: 'email',
  SMS: 'sms',
  PUSH: 'push',
  WHATSAPP: 'whatsapp',
});

// Multer Config Types
export const MULTER_CONFIG_TYPES = {
  MEMORY: 'memory',
  DISK: 'disk',
};

export const PRISMA_ERROR_CODES = {
  P2002: {
    code: 'P2002',
    message: 'Unique constraint failed on the fields',
    status: 400,
  },
  P2025: {
    code: 'P2025',
    message: 'Record not found',
    status: 404,
  },
  P2003: {
    code: 'P2003',
    message: 'Foreign key constraint failed on the field',
    status: 400,
  },
  P2007: {
    code: 'P2007',
    message: 'Invalid input value',
    status: 400,
  },
};

const NODE_ENV = process.env.NODE_ENV || 'production';

export const CACHE_KEYS = Object.freeze({
  STATIC_DATA: {
    COURSES: `${NODE_ENV}:all_programs`,
    BRANCHES: `${NODE_ENV}:all_branches`,
    SEMESTERS: `${NODE_ENV}:all_semesters`,
    PERMISSIONS: `${NODE_ENV}:all_permissions`,
    USER_TYPES: `${NODE_ENV}:all_user_types`,
  },
  SKILLS: {
    ALL: `${NODE_ENV}:all_skills`,
    CATEGORY: `${NODE_ENV}:skill_category`,
  },
  GENERAL: {
    ALL_PROGRAMS: `${NODE_ENV}:all_programs`,
    ALL_BRANCHES: `${NODE_ENV}:all_branches`,
    ALL_CITIES: `${NODE_ENV}:all_cities`,
    ALL_SESSIONS: `${NODE_ENV}:all_sessions`,
    ALL_YEARS: `${NODE_ENV}:all_years`,
    ALL_QUALIFICATION_TYPES: `${NODE_ENV}:all_qualification_types`,
    ALL_ACHIEVEMENT_CATEGORIES: `${NODE_ENV}:all_achievement_categories`,
    ALL_USER_TYPES: `${NODE_ENV}:all_user_types`,
    REGISTRATION_CODE: `${NODE_ENV}:registration_code`,
  },
  USER_NOTIFICATION: {
    ACKNOWLEDGEMENT_NOTIFICATIONS_RESPONSES: (id, page, limit) =>
      `${NODE_ENV}:acknowledgement_notifications_responses_${id}_${page}_${limit}`,
  },
  STUDENT_NOTIFICATION: {
    DASHBOARD: (studentId) => `${NODE_ENV}:student_notification_dashboard_${studentId}`,
    ALL_NOTIFICATIONS: (studentId, page, limit, type, status) =>
      `${NODE_ENV}:student_notifications_${studentId}_${page}_${limit}_${type}_${status}`,
    NOTIFICATION_STATS: (studentId) => `${NODE_ENV}:student_notification_stats_${studentId}`,
    RECENT_NOTIFICATIONS: (studentId, limit) =>
      `${NODE_ENV}:student_recent_notifications_${studentId}_${limit}`,
    PENDING_ACKNOWLEDGMENTS: (studentId, limit) =>
      `${NODE_ENV}:student_pending_acknowledgments_${studentId}_${limit}`,
    ACKNOWLEDGMENT_NOTIFICATIONS: (studentId, page, limit, status) =>
      `${NODE_ENV}:student_acknowledgment_notifications_${studentId}_${page}_${limit}_${status}`,
    ANNOUNCEMENTS: (studentId, page, limit, category) =>
      `${NODE_ENV}:student_announcements_${studentId}_${page}_${limit}_${category}`,
    PREFERENCES: (studentId) => `${NODE_ENV}:student_notification_preferences_${studentId}`,
  },
  QUIZ: {
    QUIZ_ROOMS: `${NODE_ENV}:quiz_rooms`,
    QUIZ_HOME_DASHBOARD: (userId) => `${NODE_ENV}:quiz_home_dashboard_${userId}`,
    QUIZ_ROOMS_BY_COURSE_ID: (courseId, branchId, semesterId, studentId) =>
      `${NODE_ENV}:quiz_rooms_by_course_${courseId}_${branchId}_${semesterId}_${studentId}`,
    QUIZ_ROOMS_BY_COURSE_ID_PATTERN: `${NODE_ENV}:quiz_rooms_by_course*`,
    QUIZ_ROOM_BY_ID: (id) => `${NODE_ENV}:quiz_room_${id}`,
    QUIZ_ROOM_BY_ID_FOR_STUDENT: (id) => `${NODE_ENV}:quiz_room_${id}_for_student`,
    QUIZ_LIST_BY_USER_ID: (userId) => `${NODE_ENV}:quiz_list_by_user_${userId}`,
    QUIZ_LIST_BY_USER_PATTERN: `${NODE_ENV}:quiz_list_by_user*`,
    QUIZ_ROOM_ATTEMPTS: `${NODE_ENV}:quiz_room_attempts`,
    QUIZ_ROOM_ATTEMPT_BY_QUIZ_ID: (quizId) => `${NODE_ENV}:quiz_room_attempt_by_quiz_${quizId}`,
    QUIZ_ROOM_ATTEMPT_BY_ID: (id) => `${NODE_ENV}:quiz_room_attempt_${id}`,
    QUIZ_ROOM_ATTEMPTS_BY_STUDENT_ID: (studentId) =>
      `${NODE_ENV}:quiz_room_attempts_by_student_${studentId}`,
    QUIZ_ROOM_ATTEMPTS_BY_STUDENT_PATTERN: `${NODE_ENV}:quiz_room_attempts_by_student*`,
    QUIZ_ROOM_ATTEMPT_BY_ID_FOR_STUDENT: (id, studentId) =>
      `${NODE_ENV}:quiz_room_attempt_${id}_for_student_${studentId}`,
    QUIZ_QUESTION_BY_QUIZ_ID: (quizId) => `${NODE_ENV}:quiz_question_by_quiz_${quizId}`,
    QUIZ_QUESTION_BY_QUIZ_ID_FOR_STUDENT: (quizId, live) =>
      `${NODE_ENV}:quiz_question_by_quiz_${quizId}_for_student_${live}`,

    ANALYTICS: {
      TOP_PERFORMER_BY_QUIZ: (quizId) => `${NODE_ENV}:quiz_top_performer_${quizId}`,
      GROUPED_BY_SCORE_BY_QUIZ: (quizId) => `${NODE_ENV}:quiz_grouped_by_score_${quizId}`,
      PASS_FAIL_BY_QUIZ: (quizId) => `${NODE_ENV}:quiz_pass_fail_${quizId}`,
      QUESTIONS_DIFFICULTY_BY_QUIZ: (quizId) => `${NODE_ENV}:quiz_questions_difficulty_${quizId}`,
    },
    QUESTIONS_BANK: {
      STATS: (userId) => `${NODE_ENV}:questions_bank_stats_${userId}`,
      ALL_QUESTIONS: (userId) => `${NODE_ENV}:questions_bank_${userId}`,
    },
  },
  PROFILE: {
    STUDENT_PROFILE: `${NODE_ENV}:student_profile`,
    STUDENT_PROFILE_BY_ID: (id) => `${NODE_ENV}:student_profile_${id}`,
    STUDENT_DASHBOARD_BY_ID: (id) => `${NODE_ENV}:student_dashboard_${id}`,
    // New optimized dashboard cache keys
    STUDENT_DASHBOARD_OVERVIEW: (id) => `${NODE_ENV}:student_dashboard_overview_${id}`,
    STUDENT_RECENT_ACTIVITIES: (id) => `${NODE_ENV}:student_recent_activities_${id}`,
    STUDENT_UPCOMING_EVENTS: (id) => `${NODE_ENV}:student_upcoming_events_${id}`,
    STUDENT_PERFORMANCE_ANALYTICS: (id) => `${NODE_ENV}:student_performance_analytics_${id}`,
    STUDENT_PORTFOLIO_OVERVIEW: (id) => `${NODE_ENV}:student_portfolio_overview_${id}`,
    USER_PROFILE: `${NODE_ENV}:user_profile`,
    USER_PROFILE_BY_ID: (id) => `${NODE_ENV}:user_profile_${id}`,
  },
  STUDENT: {
    ALL_STUDENTS_PATTERN: `${NODE_ENV}:students-*`,
    ALL_STUDENTS: (
      courseId,
      branchId,
      semesterId,
      yearRange,
      isFirstYearFaculty,
      isActive,
      isAlumni,
      sortBy,
      order,
      page,
      limit,
    ) =>
      `${NODE_ENV}:students-${courseId}-${branchId}-${semesterId}-${yearRange}-${isFirstYearFaculty}-${isActive}-${isAlumni}-${sortBy}-${order}-${page}-${limit}`,
    PAST_QUALIFICATIONS_BY_STUDENT_ID: (id) => `${NODE_ENV}:past_qualifications_by_student_${id}`,
    ACHIEVEMENTS_BY_STUDENT_ID: (id) => `${NODE_ENV}:achievements_by_student_${id}`,
    UNVERIFIED_STUDENTS: (courseId, branchId, isFirstYearFaculty) =>
      `${NODE_ENV}:unverified_students-${courseId}-${branchId}-${isFirstYearFaculty}`,
    UNVERIFIED_STUDENTS_PATTERN: `${NODE_ENV}:unverified_students-*`,
    PUBLIC_PORTFOLIO_BY_SLUG: (slug) => `${NODE_ENV}:public_portfolio_${slug}`,
  },
  SUBJECTS: {
    SUBJECTS_BY_COURSE_ID_AND_BRANCH_ID: (courseId, branchId) =>
      `${NODE_ENV}:subjects_by_course_${courseId}_and_branch_${branchId}`,
    SUBJECTS_BY_COURSE_ID_AND_BRANCH_ID_AND_SEMESTER_ID: (courseId, branchId, semesterId) =>
      `${NODE_ENV}:subjects_by_course_${courseId}_and_branch_${branchId}_and_semester_${semesterId}`,
  },
  THOUGHTS: {
    MY_THOUGHTS: (studentId) => `${NODE_ENV}:my_thoughts_${studentId}`,
    STUDENT_THOUGHTS_BY_STUDENT_ID: (studentId) => `${NODE_ENV}:student_thoughts_${studentId}`,
  },
  CAMPUS_WALL: {
    THOUGHTS: `${NODE_ENV}:campus_wall_thoughts`,
    PORTFOLIOS: `${NODE_ENV}:campus_wall_portfolios`,
    LEADERBOARD: `${NODE_ENV}:campus_wall_leaderboard`,
    LEADERBOARD_BY_CLASS: (courseId, branchId, semesterId) =>
      `${NODE_ENV}:campus_wall_leaderboard_class_${courseId}_${branchId}_${semesterId}`,
  },
  SURVEY: {
    FORMS_BY_USER: (userId) => `${NODE_ENV}:survey_forms_user_${userId}`,
    FORM_BY_ID: (formId) => `${NODE_ENV}:survey_form_${formId}`,
    ANALYTICS_BY_FORM: (formId) => `${NODE_ENV}:survey_analytics_${formId}`,
    RESPONSES_BY_FORM: (formId, page, limit) =>
      `${NODE_ENV}:survey_responses_${formId}_${page}_${limit}`,
    STUDENT_AVAILABLE_FORMS: (studentId) => `${NODE_ENV}:survey_student_forms_${studentId}`,
  },
  METADATA: {
    ALL: `${NODE_ENV}:metadata_all`,
    WITH_KEY: (key) => `${NODE_ENV}:metadata_${key}`,
  },
  RBAC: {
    ROLE_PERMISSIONS: (userTypeId) => `${NODE_ENV}:rbac_role_perms_${userTypeId}`,
    ROLE_PERMISSIONS_ALL_USER_TYPES: `${NODE_ENV}:rbac_role_perms_all_user_types`,
    USER_OVERRIDES: (userRoleId) => `${NODE_ENV}:rbac_user_overrides_${userRoleId}`,
    EFFECTIVE_PERMISSIONS: (userRoleId) => `${NODE_ENV}:rbac_effective_perms_${userRoleId}`,
  },
});

export const QUESTION_TYPES = Object.freeze({
  MULTIPLE_CHOICE: 'MULTIPLE_CHOICE',
  SINGLE_CHOICE: 'SINGLE_CHOICE',
  TRUE_FALSE: 'TRUE_FALSE',
  SHORT_ANSWER: 'SHORT_ANSWER',
});

export const QUIZ_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  SCHEDULED: 'SCHEDULED',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  ARCHIVED: 'ARCHIVED',
  DELETED: 'DELETED',
});

export const FILE_SIZE_LIMITS = Object.freeze({
  IMAGE: 0.25, // 250 KB
  VIDEO: 10, // 10 MB
  AUDIO: 1, // 1 MB
});

export const FILE_KEYS = Object.freeze({
  PROFILE_IMAGE: 'profileImage',
  ACHIEVEMENT_IMAGE: 'achievementImage',
  PROJECT_THUMBNAIL: 'projectThumbnail',
  DOCUMENT: 'document',
});

export const SUPPORTED_FILE_TYPES = Object.freeze({
  IMAGE: {
    types: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
    message: 'Please upload a valid image file (png, jpeg, jpg, webp)',
  },
  VIDEO: {
    types: ['video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/flv', 'video/mpeg'],
    message: 'Please upload a valid video file (mp4, avi, mov, wmv, flv, mpeg)',
  },
  AUDIO: {
    types: ['audio/mp3', 'audio/wav', 'audio/ogg', 'audio/m4a', 'audio/aac'],
    message: 'Please upload a valid audio file (mp3, wav, ogg, m4a, aac)',
  },
  DOCUMENT: {
    types: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      // Images
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
    ],
    message:
      'Please upload a valid document file (pdf, doc, docx, xls, xlsx, ppt, pptx, png, jpeg, jpg, webp)',
  },
});

export const ACHIEVEMENT_IMAGE_FOLDER = 'achievements';
export const PROJECT_THUMBNAIL_FOLDER = 'projects';

export const FILE_FOLDERS = Object.freeze({
  DOCUMENTS: 'documents',
  TUTOR_DOCUMENTS: 'tutor_documents',
});

// Auth Lockout Configuration
export const AUTH_LOCKOUT_CONFIG = Object.freeze({
  MAX_LOGIN_ATTEMPTS: 5, // Maximum failed login attempts before lockout
  LOCKOUT_DURATION_MINUTES: 30, // Duration of lockout in minutes
  ATTEMPT_WINDOW_MINUTES: 15, // Time window to count attempts (reset after this period)
  WARNING_THRESHOLD: 3, // Show warning after this many attempts
});

export const QUEUE_KEYS = Object.freeze({
  EMAIL: 'email',
  ECHO_MODERATION: 'echo_moderation',
  SPARK_FALLBACK: 'spark_fallback',
  WALL_MODERATION: 'wall_moderation',
  QUIZ_REMINDER_AUTOMATION: 'quiz_reminder_automation',
  RESOURCE_REMINDER_AUTOMATION: 'resource_reminder_automation',
  SPARK_STREAK_RISK_AUTOMATION: 'spark_streak_risk_automation',
  GROWTH_LIFECYCLE_AUTOMATION: 'growth_lifecycle_automation',
  ANNOUNCEMENT_ACK_REMINDER_AUTOMATION: 'announcement_ack_reminder_automation',
  TEST: 'test',
  PUSH_NOTIFICATION: 'push_notification',
  QUIZ_SCHEDULER: 'quiz_scheduler',
  QUIZ_ACTIVATE: 'quiz_activate',
  QUIZ_COMPLETE: 'quiz_complete',
  QUIZ_SUBMISSION: 'quiz_submission',
  QUIZ_SUBMISSION_PRIORITY: 'quiz_submission_priority',
  MORNING_QUOTE: 'morning_quote',
});

export const REMINDER_AUTOMATION_CONFIG = Object.freeze({
  QUIZ_DEADLINE_WINDOW_MS: 2 * 60 * 60 * 1000,
  QUIZ_SCAN_INTERVAL_MS: 30 * 60 * 1000,
  RESOURCE_SCAN_INTERVAL_MS: 60 * 60 * 1000,
  SPARK_STREAK_RISK_SCAN_INTERVAL_MS: 30 * 60 * 1000,
  GROWTH_LIFECYCLE_SCAN_INTERVAL_MS: 60 * 60 * 1000,
  ANNOUNCEMENT_ACK_REMINDER_SCAN_INTERVAL_MS: 60 * 60 * 1000,
  SPARK_STREAK_RISK_EVENING_START_HOUR: 18,
  SPARK_STREAK_RISK_MIN_WINDOW_MINUTES: 60,
  SPARK_STREAK_RISK_MAX_WINDOW_MINUTES: 360,
  DEFAULT_CANDIDATE_LIMIT: 500,
  MAX_CANDIDATE_LIMIT: 2000,
});

export const EMAIL_TYPES = Object.freeze({
  WELCOME: 'welcome',
  PROFILE_VERIFICATION: 'profileVerification',
  RECOVERY_EMAIL_VERIFICATION: 'recoveryEmailVerification',
  RESET_PASSWORD: 'resetPassword',
});

export const PUSH_NOTIFICATION_TYPES = Object.freeze({
  BROADCAST: 'broadcast',
  SINGLE: 'single',
});

export const PRIORITY_TYPES = Object.freeze({
  HIGH: 'high',
  NORMAL: 'normal',
});

export const NOTIFICATION_URLS = Object.freeze({
  HOME: '/dashboard',
  GROWTH_METER: '/dashboard/growth',
  DIRECT_INBOX: '/dashboard/notifications',
  ANNOUNCEMENTS: '/dashboard/notifications/announcements',
  ACKNOWLEDGMENTS: '/dashboard/notifications/acknowledgements',
  THOUGHTS: '/dashboard/profile',
  CAMPUS_WALL: '/dashboard/walls/school',
  QUIZ_HOME: '/dashboard/quizzes',
  ATTEMPTS: '/dashboard/quizzes/attempts',
  SURVEYS: '/dashboard',
});
