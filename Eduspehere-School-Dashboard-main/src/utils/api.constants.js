export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: "/auth/login",
    LOGOUT: "/auth/logout",
    ACCOUNT_RECOVERY_REQUEST: "/auth/forgot-password",
    RESET_PASSWORD: "/auth/reset-password",
    REFRESH_TOKEN: "/auth/refresh-token",
    CHANGE_PASSWORD: "/auth/change-password",
  },
  SCHOOL: {
    CONTEXT: "/school/context",
    STAFF_PROFILE: "/school/staff-profile/me",
    TEACHER_DASHBOARD: "/school/dashboard/teacher",
    TEACHER_GROWTH_CLASSES: "/school/dashboard/teacher/growth/classes",
    TEACHER_GROWTH_STUDENTS: (classSectionId) =>
      `/school/dashboard/teacher/growth/classes/${encodeURIComponent(classSectionId)}/students`,
    TEACHER_GROWTH_STUDENT: (studentId) =>
      `/school/dashboard/teacher/growth/students/${encodeURIComponent(studentId)}`,
    ADMIN_DASHBOARD: "/school/dashboard/admin",
    ADMIN_GROWTH: "/school/dashboard/admin/growth",
    ADMIN_STAFF_ACTIVITY: "/school/dashboard/admin/staff-activity",
    ADMIN_GROWTH_ALERT_CLASS_TEACHER: (studentId) =>
      `/school/dashboard/admin/growth/students/${encodeURIComponent(studentId)}/alert-class-teacher`,
    ADMIN_ANOMALIES: "/school/dashboard/admin/anomalies",
    ADMIN_ANOMALY: (anomalyId) =>
      `/school/dashboard/admin/anomalies/${encodeURIComponent(anomalyId)}`,
    ADMIN_ANOMALY_RESOLVE: (anomalyId) =>
      `/school/dashboard/admin/anomalies/${encodeURIComponent(anomalyId)}/resolve`,
    GROWTH_CYCLES: "/school/growth/cycles",
    GROWTH_CYCLE_OPEN: (cycleId) =>
      `/school/growth/cycles/${encodeURIComponent(cycleId)}/open`,
    GROWTH_CYCLE_FREEZE: (cycleId) =>
      `/school/growth/cycles/${encodeURIComponent(cycleId)}/freeze`,
    GROWTH_CYCLE_RECALCULATE: (cycleId) =>
      `/school/growth/cycles/${encodeURIComponent(cycleId)}/recalculate`,
    GROWTH_CYCLE_LOCK: (cycleId) =>
      `/school/growth/cycles/${encodeURIComponent(cycleId)}/lock`,
    GROWTH_OBSERVATION_TAGS: "/school/growth/observation-tags",
    GROWTH_OBSERVATIONS: "/school/growth/observations",
    PROFILE: "/school/profile",
    USERS: "/school/users",
    USERS_BULK: "/school/users/bulk",
    STUDENT_DIRECTORY: "/school/directory/students",
    FACULTY_DIRECTORY: "/school/directory/faculty",
    FACULTY_PROFILE: (staffUserId) =>
      `/school/staff-profile/teachers/${encodeURIComponent(staffUserId)}`,
    STUDENTS_IMPORT: "/school/students/import",
    STUDENT_CREDENTIALS_ISSUE: "/school/students/credentials/issue",
    STUDENT_CREDENTIALS_ROTATE: (studentUserId) =>
      `/school/students/${encodeURIComponent(studentUserId)}/credentials/rotate`,
    STUDENT_PROFILE: (studentUserId) =>
      `/school/students/${encodeURIComponent(studentUserId)}/profile`,
    STUDENT_SKILLS_MATRIX: (studentUserId) =>
      `/school/skills-matrix/students/${encodeURIComponent(studentUserId)}`,
    STUDENT_SKILL: (studentUserId, skillId) =>
      `/school/skills-matrix/students/${encodeURIComponent(studentUserId)}/${encodeURIComponent(skillId)}`,
    ACADEMIC_SETUP: "/school/academic-setup",
    ACADEMIC_SETUP_RESOURCE: (resource) =>
      `/school/academic-setup/${encodeURIComponent(resource)}`,
    ACADEMIC_YEAR: (academicYearId) =>
      `/school/academic-setup/academic-years/${encodeURIComponent(academicYearId)}`,
    ACADEMIC_RELATIONSHIPS: (classSectionId) =>
      `/school/academic-setup/class-sections/${encodeURIComponent(classSectionId)}/relationships`,
    TEACHER_ASSIGNMENTS: "/school/academic-setup/teacher-assignments",
    SUBJECT_TEACHER_MAPPINGS: "/school/academic-setup/subject-teacher-mappings",
    ENROLLMENTS: "/school/academic-setup/enrollments",
    ENROLLMENT_MOVEMENTS: "/school/academic-setup/enrollment-movements",
    TIMETABLE_PERIODS: "/school/academic-setup/timetable-periods",
    TIMETABLE_PERIOD_ARCHIVE: (periodId) =>
      `/school/academic-setup/timetable-periods/${encodeURIComponent(periodId)}/archive`,
    CONFIGURATION: "/school/configuration",
    CONFIGURATION_ACHIEVEMENT_CATEGORIES:
      "/school/configuration/achievement-categories",
    CONFIGURATION_ACHIEVEMENT_CATEGORY: (categoryId) =>
      `/school/configuration/achievement-categories/${encodeURIComponent(categoryId)}`,
    DROP_SUBMISSIONS: "/school/drop/submissions",
    DROP_SUBMISSION: (submissionId) =>
      `/school/drop/submissions/${encodeURIComponent(submissionId)}`,
    NOTIFICATIONS: "/school/notifications",
    EVENT_STREAM: "/school/events/stream",
    TEACHER_NOTICES: "/school/notifications/notices",
    SENT_TEACHER_NOTICES: "/school/notifications/notices/sent",
    NOTIFICATIONS_READ_ALL: "/school/notifications/read-all",
    NOTIFICATION_READ: (recipientId) =>
      `/school/notifications/${encodeURIComponent(recipientId)}/read`,
    NOTIFICATION_ACKNOWLEDGE: (recipientId) =>
      `/school/notifications/${encodeURIComponent(recipientId)}/acknowledge`,
    ANNOUNCEMENTS: "/school/announcements",
    WORK_UPDATES: "/school/work-updates",
    WORK_UPDATE: (workUpdateId) =>
      `/school/work-updates/${encodeURIComponent(workUpdateId)}`,
    AUDIT: "/school/audit",
    AUDIT_DETAIL: (auditId) => `/school/audit/${encodeURIComponent(auditId)}`,
    TEACHING_CONTEXT: "/school/teaching-context",
    TEACHING_CLASS_STUDENTS: (classSectionId) =>
      `/school/teaching-context/classes/${encodeURIComponent(classSectionId)}/students`,
    RESOURCES: "/school/resources",
    RESOURCE_ARCHIVE: (resourceId) =>
      `/school/resources/${encodeURIComponent(resourceId)}/archive`,
    RESOURCE_REMINDER: (resourceId) =>
      `/school/resources/${encodeURIComponent(resourceId)}/reminder`,
    HOMEWORK_SUBMISSIONS: (resourceId) =>
      `/school/resources/${encodeURIComponent(resourceId)}/homework-submissions`,
    HOMEWORK_SUBMISSION_REVIEW: (resourceId, submissionId) =>
      `/school/resources/${encodeURIComponent(
        resourceId,
      )}/homework-submissions/${encodeURIComponent(submissionId)}/review`,
    TEACHER_QUIZZES: "/school/quizzes/teacher",
    TEACHER_QUIZ: (quizId) =>
      `/school/quizzes/teacher/${encodeURIComponent(quizId)}`,
    TEACHER_QUIZ_DUPLICATE: (quizId) =>
      `/school/quizzes/teacher/${encodeURIComponent(quizId)}/duplicate`,
    TEACHER_QUIZ_GENERATE_QUESTION: "/school/quizzes/teacher/generate-question",
    TEACHER_QUIZ_PUBLISH: (quizId) =>
      `/school/quizzes/teacher/${encodeURIComponent(quizId)}/publish`,
    TEACHER_QUIZ_ARCHIVE: (quizId) =>
      `/school/quizzes/teacher/${encodeURIComponent(quizId)}/archive`,
    TEACHER_QUIZ_ANALYTICS: (quizId) =>
      `/school/quizzes/teacher/${encodeURIComponent(quizId)}/analytics`,
    TEACHER_QUIZ_REMINDERS: (quizId) =>
      `/school/quizzes/teacher/${encodeURIComponent(quizId)}/reminders`,
    PLANNER: "/school/planner",
    PLANNER_TIMETABLE: "/school/planner/timetable",
    SPARK_PROMPTS: "/school/spark/prompts",
    SPARK_LIBRARY: "/school/spark/library",
    SPARK_LIBRARY_IMPORT: "/school/spark/library/import",
    SPARK_LIBRARY_GENERATE: "/school/spark/library/generate",
    SPARK_LIBRARY_STATUS: "/school/spark/library/status",
    SPARK_LIBRARY_SCHEDULE: "/school/spark/library/schedule",
    SPARK_LIBRARY_ITEM: (libraryItemId) =>
      `/school/spark/library/${encodeURIComponent(libraryItemId)}`,
    MEDIA_VAULT: "/school/media-vault",
    RESPONSE_FEEDBACK_ANALYTICS: "/school/response-feedback/analytics",
    SPARK_PROMPT_ACTIVITY: (promptId) =>
      `/school/spark/prompts/${encodeURIComponent(promptId)}/activity`,
    SPARK_MODERATION: "/school/spark/moderation",
    SPARK_RESPONSE_MODERATION: (responseId) =>
      `/school/spark/responses/${encodeURIComponent(responseId)}/moderate`,
    SPARK_WALL_SELECTION: "/school/spark/wall-selection",
    SPARK_WALL_SELECTION_LOCK: (selectionId) =>
      `/school/spark/wall-selection/${encodeURIComponent(selectionId)}/lock`,
    SPARK_FALLBACK_SCAN: "/school/spark/fallback-scan",
    WALL: "/school/wall",
    WALL_POST: (postId) => `/school/wall/${encodeURIComponent(postId)}`,
    WALL_REVIEW: (postId) =>
      `/school/wall/${encodeURIComponent(postId)}/review`,
    WALL_PROMOTE_SCHOOL: (postId) =>
      `/school/wall/${encodeURIComponent(postId)}/promote-school`,
    WALL_CONSENTS: "/school/wall/consents",
    WALL_CONSENT_REVOKE: (consentId) =>
      `/school/wall/consents/${encodeURIComponent(consentId)}/revoke`,
    WALL_OVERDUE_SCAN: "/school/wall/overdue-scan",
    PUBLIC_WALL: (schoolSlug) =>
      `/public/wall/${encodeURIComponent(schoolSlug)}`,
    ACHIEVEMENTS: "/school/achievements",
    ACHIEVEMENT_VERIFICATION: "/school/achievements/verification",
    ACHIEVEMENT_REVIEW: (achievementId) =>
      `/school/achievements/${encodeURIComponent(achievementId)}/review`,
    ACHIEVEMENT_CATEGORIES: "/school/achievements/categories",
    ECHO_FEED: "/school/echo/feed",
    ECHO_CLASS_FEED: "/school/echo/class-feed",
    ECHO_MODERATION: "/school/echo/moderation",
    ECHO_SCHOOL_MODERATION: "/school/echo/school-moderation",
    ECHO_PUBLISH_SCHOOL: (echoId) =>
      `/school/echo/${encodeURIComponent(echoId)}/publish-school`,
    ECHO_OVERDUE_SCAN: "/school/echo/overdue-scan",
    ECHO_MODERATE: (echoId) =>
      `/school/echo/${encodeURIComponent(echoId)}/moderate`,
    VIEWING_AS_TARGETS: "/school/viewing-as/targets",
    VIEWING_AS_SESSIONS: "/school/viewing-as/sessions",
    VIEWING_AS_SESSION_END: (sessionId) =>
      `/school/viewing-as/sessions/${encodeURIComponent(sessionId)}/end`,
    RBAC_ROLES: "/school/rbac/roles",
    RBAC_ROLE: (roleId) => `/school/rbac/roles/${encodeURIComponent(roleId)}`,
    RBAC_ROLE_PERMISSIONS: (roleId) =>
      `/school/rbac/roles/${encodeURIComponent(roleId)}/permissions`,
    RBAC_PERMISSIONS: "/school/rbac/permissions",
    RBAC_PERMISSION: (permissionId) =>
      `/school/rbac/permissions/${encodeURIComponent(permissionId)}`,
    RBAC_USER_ACCESS: (userId) =>
      `/school/rbac/users/${encodeURIComponent(userId)}`,
    RBAC_USER_ROLE_ASSIGNMENTS: (userId) =>
      `/school/rbac/users/${encodeURIComponent(userId)}/role-assignments`,
    RBAC_USER_PERMISSION_OVERRIDE: (userId, permissionId) =>
      `/school/rbac/users/${encodeURIComponent(
        userId,
      )}/permission-overrides/${encodeURIComponent(permissionId)}`,
  },
  ONBOARDING: {
    SCHOOLS: "/onboarding/schools",
    DEMO_SCHOOLS: "/onboarding/demo-schools",
    DEMO_SCHOOL_RESET: (schoolId) =>
      `/onboarding/demo-schools/${encodeURIComponent(schoolId)}/reset`,
    SCHOOL: (schoolId) => `/onboarding/schools/${encodeURIComponent(schoolId)}`,
    SCHOOL_STATUS: (schoolId) =>
      `/onboarding/schools/${encodeURIComponent(schoolId)}/status`,
    SCHOOL_USERS: (schoolId) =>
      `/onboarding/schools/${encodeURIComponent(schoolId)}/users`,
    SCHOOL_ACADEMIC_SETUP: (schoolId) =>
      `/onboarding/schools/${encodeURIComponent(schoolId)}/academic-setup`,
    SCHOOL_ACADEMIC_SETUP_RESOURCE: (schoolId, resource) =>
      `/onboarding/schools/${encodeURIComponent(
        schoolId,
      )}/academic-setup/${encodeURIComponent(resource)}`,
    SCHOOL_ACADEMIC_YEAR: (schoolId, academicYearId) =>
      `/onboarding/schools/${encodeURIComponent(
        schoolId,
      )}/academic-setup/academic-years/${encodeURIComponent(academicYearId)}`,
    SCHOOL_CONFIGURATION: (schoolId) =>
      `/onboarding/schools/${encodeURIComponent(schoolId)}/configuration`,
    SCHOOL_ACHIEVEMENT_CATEGORIES: (schoolId) =>
      `/onboarding/schools/${encodeURIComponent(
        schoolId,
      )}/configuration/achievement-categories`,
    SCHOOL_ACHIEVEMENT_CATEGORY: (schoolId, categoryId) =>
      `/onboarding/schools/${encodeURIComponent(
        schoolId,
      )}/configuration/achievement-categories/${encodeURIComponent(categoryId)}`,
    SCHOOL_RBAC_ROLES: (schoolId) =>
      `/onboarding/schools/${encodeURIComponent(schoolId)}/rbac/roles`,
    SCHOOL_RBAC_ROLE_PERMISSIONS: (schoolId, roleId) =>
      `/onboarding/schools/${encodeURIComponent(
        schoolId,
      )}/rbac/roles/${encodeURIComponent(roleId)}/permissions`,
    SCHOOL_RBAC_PERMISSIONS: (schoolId) =>
      `/onboarding/schools/${encodeURIComponent(schoolId)}/rbac/permissions`,
    SCHOOL_RBAC_USER_ACCESS: (schoolId, userId) =>
      `/onboarding/schools/${encodeURIComponent(
        schoolId,
      )}/rbac/users/${encodeURIComponent(userId)}`,
    SCHOOL_RBAC_USER_ROLE_ASSIGNMENTS: (schoolId, userId) =>
      `/onboarding/schools/${encodeURIComponent(
        schoolId,
      )}/rbac/users/${encodeURIComponent(userId)}/role-assignments`,
    SCHOOL_RBAC_USER_PERMISSION_OVERRIDE: (schoolId, userId, permissionId) =>
      `/onboarding/schools/${encodeURIComponent(
        schoolId,
      )}/rbac/users/${encodeURIComponent(
        userId,
      )}/permission-overrides/${encodeURIComponent(permissionId)}`,
  },
};

export const QUERY_KEYS = {
  SYSTEM_ADMIN: {
    SCHOOLS: "system-admin-schools",
    SCHOOL: (schoolId) => ["system-admin-school", String(schoolId)],
    SCHOOL_USERS: (schoolId) => ["system-admin-school-users", String(schoolId)],
    SCHOOL_ACADEMIC_SETUP: (schoolId) => [
      "system-admin-school-academic-setup",
      String(schoolId),
    ],
    SCHOOL_CONFIGURATION: (schoolId) => [
      "system-admin-school-configuration",
      String(schoolId),
    ],
    SCHOOL_ACHIEVEMENT_CATEGORIES: (schoolId) => [
      "system-admin-school-achievement-categories",
      String(schoolId),
    ],
    SCHOOL_RBAC_ROLES: (schoolId) => [
      "system-admin-school-rbac-roles",
      String(schoolId),
    ],
    SCHOOL_RBAC_PERMISSIONS: (schoolId) => [
      "system-admin-school-rbac-permissions",
      String(schoolId),
    ],
    SCHOOL_RBAC_USER_ACCESS: (schoolId, userId) => [
      "system-admin-school-rbac-user-access",
      String(schoolId),
      String(userId),
    ],
  },
  TENANT: {
    CONTEXT: ["tenant-school-context"],
    STAFF_PROFILE: ["tenant-staff-profile"],
    TEACHER_DASHBOARD: ["tenant-teacher-dashboard"],
    TEACHER_GROWTH_ROOT: ["tenant-teacher-growth"],
    TEACHER_GROWTH_CLASSES: ["tenant-teacher-growth", "classes"],
    TEACHER_GROWTH_STUDENTS: (classSectionId, filters) => [
      "tenant-teacher-growth",
      "students",
      String(classSectionId),
      filters,
    ],
    TEACHER_GROWTH_STUDENT: (studentId) => [
      "tenant-teacher-growth",
      "student",
      String(studentId),
    ],
    STUDENT_PROFILE: (studentUserId) => [
      "tenant-student-profile",
      String(studentUserId),
    ],
    GROWTH_OBSERVATION_TAGS: ["tenant-growth-observation-tags"],
    ADMIN_DASHBOARD: ["tenant-admin-dashboard"],
    ADMIN_GROWTH: ["tenant-admin-growth"],
    GROWTH_CYCLES: ["tenant-growth-cycles"],
    STAFF_ACTIVITY: (filters) => ["tenant-staff-activity", filters],
    ANOMALIES_ROOT: ["tenant-admin-anomalies"],
    ANOMALIES: (filters) => ["tenant-admin-anomalies", "list", filters],
    ANOMALY: (anomalyId) => [
      "tenant-admin-anomalies",
      "detail",
      String(anomalyId),
    ],
    USERS: ["tenant-school-users"],
    STUDENT_DIRECTORY: ["tenant-student-directory"],
    FACULTY_DIRECTORY: ["tenant-faculty-directory"],
    FACULTY_PROFILE: (staffUserId) => [
      "tenant-faculty-profile",
      String(staffUserId),
    ],
    ACADEMIC_SETUP: ["tenant-school-academic-setup"],
    ACADEMIC_RELATIONSHIPS: (classSectionId) => [
      "tenant-school-academic-relationships",
      String(classSectionId),
    ],
    TIMETABLE_PERIODS: ["tenant-teacher-timetable-periods"],
    CONFIGURATION: ["tenant-school-configuration"],
    CONFIGURATION_ACHIEVEMENT_CATEGORIES: [
      "tenant-configuration-achievement-categories",
    ],
    DROP_SUBMISSIONS: ["tenant-drop-submissions"],
    DROP_SUBMISSION: (submissionId) => ["tenant-drop-submission", submissionId],
    NOTIFICATIONS: ["tenant-notifications"],
    SENT_TEACHER_NOTICES: ["tenant-sent-teacher-notices"],
    ANNOUNCEMENTS: ["tenant-announcements"],
    WORK_UPDATES: ["tenant-work-updates"],
    AUDIT: ["tenant-audit"],
    AUDIT_DETAIL: (auditId) => ["tenant-audit-detail", auditId],
    TEACHING_CONTEXT: ["tenant-teaching-context"],
    TEACHING_CLASS_STUDENTS_ROOT: ["tenant-teaching-class-students"],
    TEACHING_CLASS_STUDENTS: (classSectionId) => [
      "tenant-teaching-class-students",
      String(classSectionId),
    ],
    RESOURCES: ["tenant-resources"],
    HOMEWORK_SUBMISSIONS_ROOT: ["tenant-homework-submissions"],
    HOMEWORK_SUBMISSIONS: (resourceId) => [
      "tenant-homework-submissions",
      String(resourceId),
    ],
    TEACHER_QUIZZES: ["tenant-teacher-quizzes"],
    TEACHER_QUIZ_ANALYTICS_ROOT: ["tenant-teacher-quiz-analytics"],
    TEACHER_QUIZ_ANALYTICS: (quizId) => [
      "tenant-teacher-quiz-analytics",
      String(quizId),
    ],
    PLANNER: ["tenant-planner"],
    PLANNER_TIMETABLE: ["tenant-planner-timetable"],
    SPARK_PROMPTS: ["tenant-spark-prompts"],
    SPARK_LIBRARY: ["tenant-spark-library"],
    MEDIA_VAULT: ["tenant-media-vault"],
    RESPONSE_FEEDBACK_ANALYTICS: ["tenant-response-feedback-analytics"],
    SPARK_PROMPT_ACTIVITY: (promptId) => [
      "tenant-spark-prompt-activity",
      String(promptId),
    ],
    SPARK_MODERATION: ["tenant-spark-moderation"],
    SPARK_WALL_SELECTION: ["tenant-spark-wall-selection"],
    WALL_POSTS: ["tenant-wall-posts"],
    WALL_CONSENTS: ["tenant-wall-consents"],
    ACHIEVEMENT_VERIFICATION: ["tenant-achievement-verification"],
    ACHIEVEMENT_CATEGORIES: ["tenant-achievement-categories"],
    ECHO_FEED: ["tenant-echo-feed"],
    ECHO_CLASS_FEED: ["tenant-echo-class-feed"],
    ECHO_MODERATION: ["tenant-echo-moderation"],
    ECHO_SCHOOL_MODERATION: ["tenant-echo-school-moderation"],
    VIEWING_AS_TARGETS: ["tenant-viewing-as-targets"],
    RBAC_ROLES: ["tenant-rbac-roles"],
    RBAC_PERMISSIONS: ["tenant-rbac-permissions"],
    RBAC_USER_ACCESS: (userId) => ["tenant-rbac-user-access", String(userId)],
  },
};
