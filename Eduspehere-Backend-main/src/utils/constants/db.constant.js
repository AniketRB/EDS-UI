export const GENDER = Object.freeze({
  MALE: 'Male',
  FEMALE: 'Female',
  OTHER: 'Other',
});

export const GRADE_TYPE = Object.freeze({
  PERCENTAGE: 'PERCENTAGE',
  CGPA: 'CGPA',
});

export const TUTOR_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  INACTIVE: 'INACTIVE',
  SUSPENDED: 'SUSPENDED',
});

export const METADATA_KEYS = Object.freeze({
  IS_REGISTRATION_ENABLED: 'isRegistrationEnable',
  REGISTRATION_CODE: 'registrationCode',
  THRESHOLD_RATING: 'threshold_rating',
  IS_DELETING_STUDENT_ALLOWED: 'isDeletingStudentAllowed',
});

// Each key maps to the exact slug stored in permissionsinfo.permission_slug.
// Slugs are embedded in JWT tokens — keep the list stable and lean.
export const PERMISSIONS = Object.freeze({
  DASHBOARD: {
    ACCESS: 'access_dashboard',
  },

  STUDENTS: {
    VIEW: 'view_students',
    MANAGE: 'manage_students',
    VERIFY: 'verify_students',
    MANAGE_ALUMNI: 'manage_alumni',
  },

  QUIZ: {
    VIEW: 'view_quizzes',
    MANAGE: 'manage_quizzes',
    CONDUCT: 'conduct_quizzes',
    VIEW_REPORTS: 'view_quiz_reports',
  },

  SURVEYS: {
    MANAGE: 'manage_surveys',
    VIEW_RESPONSES: 'view_survey_responses',
  },

  NOTIFICATIONS: {
    SEND: 'send_notifications',
    MANAGE_ACKNOWLEDGEMENTS: 'manage_acknowledgements',
  },

  ACADEMICS: {
    VIEW: 'view_academics',
    MANAGE: 'manage_academics',
  },

  USERS: {
    VIEW: 'view_users',
    MANAGE: 'manage_users',
  },

  RBAC: {
    MANAGE: 'manage_rbac',
    MANAGE_PERMISSIONS: 'manage_permissions',
  },

  MASTER_DATA: {
    MANAGE: 'manage_master_data',
  },

  CONFIGURATION: {
    MANAGE: 'manage_app_config',
  },

  THOUGHTS: {
    FEATURE: 'feature_thoughts',
  },

  CAMPUS_WALL: {
    VIEW: 'view_campus_wall',
  },
});

export const SURVEY_FORM_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  CLOSED: 'CLOSED',
  ARCHIVED: 'ARCHIVED',
});

export const SURVEY_FIELD_TYPES = Object.freeze({
  SHORT_TEXT: 'SHORT_TEXT',
  LONG_TEXT: 'LONG_TEXT',
  SINGLE_CHOICE: 'SINGLE_CHOICE',
  MULTIPLE_CHOICE: 'MULTIPLE_CHOICE',
  DROPDOWN: 'DROPDOWN',
  RATING: 'RATING',
  YES_NO: 'YES_NO',
  NUMBER: 'NUMBER',
  DATE: 'DATE',
});

// Valid status transitions: key → allowed next statuses
export const SURVEY_STATUS_TRANSITIONS = Object.freeze({
  DRAFT: ['ACTIVE', 'ARCHIVED'],
  ACTIVE: ['CLOSED'],
  CLOSED: ['ARCHIVED'],
  ARCHIVED: [],
});

export const SYSTEM_LOG_ACTIONS = Object.freeze({
  LOGIN: 'LOGIN',
  LOGOUT: 'LOGOUT',
  REGISTER: 'REGISTER',
  PASSWORD_CHANGE: 'PASSWORD_CHANGE',
  ADD_USER: 'ADD_USER',
  DELETE_STUDENT: 'DELETE_STUDENT',
  UPDATE_STUDENT: 'UPDATE_STUDENT',
  VERIFY_STUDENT: 'VERIFY_STUDENT',
  MARK_ALUMNI: 'MARK_ALUMNI',
  UPDATE_CONFIG: 'UPDATE_CONFIG',
  ASSIGN_FACULTY_TO_SUBJECT: 'ASSIGN_FACULTY_TO_SUBJECT',
  REMOVE_FACULTY_FROM_SUBJECT: 'REMOVE_FACULTY_FROM_SUBJECT',
  CREATE_PERMISSION: 'CREATE_PERMISSION',
  UPDATE_PERMISSION: 'UPDATE_PERMISSION',
  CREATE_USER_TYPE: 'CREATE_USER_TYPE',
  UPDATE_USER_TYPE: 'UPDATE_USER_TYPE',
  UPDATE_ACADEMIC_PERMISSION: 'UPDATE_ACADEMIC_PERMISSION',
  CREATE_QUIZ: 'CREATE_QUIZ',
  UPDATE_QUIZ_STATUS: 'UPDATE_QUIZ_STATUS',
  AUTO_MARK_QUIZ: 'AUTO_MARK_QUIZ',
  DELETE_QUIZ: 'DELETE_QUIZ',
  GROWTH_METER_UPDATE: 'GROWTH_METER_UPDATE',
  FEATURE_THOUGHT: 'FEATURE_THOUGHT',
  CREATE_SURVEY_FORM: 'CREATE_SURVEY_FORM',
  UPDATE_SURVEY_FORM: 'UPDATE_SURVEY_FORM',
  UPDATE_SURVEY_FORM_STATUS: 'UPDATE_SURVEY_FORM_STATUS',
  SUBMIT_SURVEY_RESPONSE: 'SUBMIT_SURVEY_RESPONSE',
  // RBAC
  GRANT_ROLE_PERMISSION: 'GRANT_ROLE_PERMISSION',
  REVOKE_ROLE_PERMISSION: 'REVOKE_ROLE_PERMISSION',
  SET_USER_PERMISSION_OVERRIDE: 'SET_USER_PERMISSION_OVERRIDE',
  REMOVE_USER_PERMISSION_OVERRIDE: 'REMOVE_USER_PERMISSION_OVERRIDE',
});
