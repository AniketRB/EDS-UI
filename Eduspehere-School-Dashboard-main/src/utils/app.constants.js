export const brandIcon = "/icons/edusphere-192.png";

export const routes = {
  CORE: {
    path: "/",
    DASHBOARD: "/dashboard",
    FORBIDDEN: "/forbidden",
  },
  AUTH: {
    LOGIN: "/login",
    FORGET_PASSWORD: {
      path: "/reset-password",
      routeKey: "reset-password",
    },
  },
  DASHBOARD: {
    path: "/dashboard",
  },
  TENANT: {
    path: "/dashboard/tenant",
    routes: {
      overview: {
        path: "/dashboard/tenant/overview",
        routeKey: "tenantOverview",
      },
      growth: {
        path: "/dashboard/tenant/growth",
        routeKey: "tenantGrowth",
      },
      growthStudent: {
        path: "/dashboard/tenant/growth/students/:studentId",
        getPath: (studentId) =>
          `/dashboard/tenant/growth/students/${encodeURIComponent(studentId)}`,
        routeKey: "tenantGrowthStudent",
      },
      studentProfile: {
        path: "/dashboard/tenant/students/:studentUserId/profile",
        getPath: (studentUserId) =>
          `/dashboard/tenant/students/${encodeURIComponent(studentUserId)}/profile`,
        routeKey: "tenantStudentProfile",
      },
      studentProfileEdit: {
        path: "/dashboard/tenant/students/:studentUserId/profile/edit",
        getPath: (studentUserId) =>
          `/dashboard/tenant/students/${encodeURIComponent(studentUserId)}/profile/edit`,
        routeKey: "tenantStudentProfileEdit",
      },
      staffActivity: {
        path: "/dashboard/tenant/staff-activity",
        routeKey: "tenantStaffActivity",
      },
      anomalies: {
        path: "/dashboard/tenant/anomalies",
        routeKey: "tenantAnomalies",
      },
      anomalyDetail: {
        path: "/dashboard/tenant/anomalies/:anomalyId",
        getPath: (anomalyId) =>
          `/dashboard/tenant/anomalies/${encodeURIComponent(anomalyId)}`,
        routeKey: "tenantAnomalyDetail",
      },
      profile: {
        path: "/dashboard/tenant/profile",
        routeKey: "tenantProfile",
      },
      staffProfile: {
        path: "/dashboard/tenant/staff-profile",
        routeKey: "tenantStaffProfile",
      },
      users: {
        path: "/dashboard/tenant/users",
        routeKey: "tenantUsers",
      },
      people: {
        path: "/dashboard/tenant/people",
        routeKey: "tenantPeople",
      },
      facultyProfile: {
        path: "/dashboard/tenant/people/faculty/:staffUserId",
        getPath: (staffUserId) =>
          `/dashboard/tenant/people/faculty/${encodeURIComponent(staffUserId)}`,
        routeKey: "tenantFacultyProfile",
      },
      rbac: {
        path: "/dashboard/tenant/rbac",
        routeKey: "tenantRbac",
      },
      resources: {
        path: "/dashboard/tenant/resources",
        routeKey: "tenantResources",
      },
      resourceBuilder: {
        path: "/dashboard/tenant/resources/new",
        routeKey: "tenantResourceBuilder",
      },
      resourceResponses: {
        path: "/dashboard/tenant/resources/:resourceId/responses",
        getPath: (resourceId) =>
          `/dashboard/tenant/resources/${encodeURIComponent(resourceId)}/responses`,
        routeKey: "tenantResourceResponses",
      },
      planner: {
        path: "/dashboard/tenant/planner",
        routeKey: "tenantPlanner",
      },
      spark: {
        path: "/dashboard/tenant/spark",
        routeKey: "tenantSpark",
      },
      sparkActivity: {
        path: "/dashboard/tenant/spark/prompts/:promptId/activity",
        getPath: (promptId) =>
          `/dashboard/tenant/spark/prompts/${encodeURIComponent(promptId)}/activity`,
        routeKey: "tenantSparkActivity",
      },
      wall: {
        path: "/dashboard/tenant/wall",
        routeKey: "tenantWall",
      },
      achievements: {
        path: "/dashboard/tenant/achievements",
        routeKey: "tenantAchievements",
      },
      honourBoard: {
        path: "/dashboard/tenant/honour-board",
        routeKey: "tenantHonourBoard",
      },
      echo: {
        path: "/dashboard/tenant/echo",
        routeKey: "tenantEcho",
      },
      academicSetup: {
        path: "/dashboard/tenant/academic-setup",
        routeKey: "tenantAcademicSetup",
      },
      configuration: {
        path: "/dashboard/tenant/configuration",
        routeKey: "tenantConfiguration",
      },
      drop: {
        path: "/dashboard/tenant/drop",
        routeKey: "tenantDrop",
      },
      dropDetail: {
        path: "/dashboard/tenant/drop/:submissionId",
        getPath: (submissionId) =>
          `/dashboard/tenant/drop/${encodeURIComponent(submissionId)}`,
        routeKey: "tenantDropDetail",
      },
      notifications: {
        path: "/dashboard/tenant/notifications",
        routeKey: "tenantNotifications",
      },
      announcements: {
        path: "/dashboard/tenant/announcements",
        routeKey: "tenantAnnouncements",
      },
      workUpdates: {
        path: "/dashboard/tenant/work-updates",
        routeKey: "tenantWorkUpdates",
      },
      audit: {
        path: "/dashboard/tenant/audit",
        routeKey: "tenantAudit",
      },
      auditDetail: {
        path: "/dashboard/tenant/audit/:auditId",
        getPath: (auditId) =>
          `/dashboard/tenant/audit/${encodeURIComponent(auditId)}`,
        routeKey: "tenantAuditDetail",
      },
      viewingAs: {
        path: "/dashboard/tenant/viewing-as",
        routeKey: "tenantViewingAs",
      },
      quizzes: {
        path: "/dashboard/tenant/quizzes",
        routeKey: "tenantQuizzes",
      },
      quizBuilder: {
        path: "/dashboard/tenant/quizzes/new",
        routeKey: "tenantQuizBuilder",
      },
      quizEditor: {
        path: "/dashboard/tenant/quizzes/:quizId/edit",
        getPath: (quizId) =>
          `/dashboard/tenant/quizzes/${encodeURIComponent(quizId)}/edit`,
        routeKey: "tenantQuizEditor",
      },
      quizDetail: {
        path: "/dashboard/tenant/quizzes/:quizId",
        getPath: (quizId) =>
          `/dashboard/tenant/quizzes/${encodeURIComponent(quizId)}`,
        routeKey: "tenantQuizDetail",
      },
    },
  },
  SYSTEM_ADMIN: {
    path: "/dashboard/system-admin",
    routes: {
      schools: {
        path: "/dashboard/system-admin/schools",
        routeKey: "systemAdminSchools",
      },
      schoolWorkspace: {
        path: "/dashboard/system-admin/schools/:schoolId",
        getPath: (schoolId) => `/dashboard/system-admin/schools/${schoolId}`,
        routes: {
          overview: {
            path: "/dashboard/system-admin/schools/:schoolId/overview",
            getPath: (schoolId) =>
              `/dashboard/system-admin/schools/${schoolId}/overview`,
            routeKey: "systemAdminSchoolOverview",
          },
          profile: {
            path: "/dashboard/system-admin/schools/:schoolId/profile",
            getPath: (schoolId) =>
              `/dashboard/system-admin/schools/${schoolId}/profile`,
            routeKey: "systemAdminSchoolProfile",
          },
          users: {
            path: "/dashboard/system-admin/schools/:schoolId/users",
            getPath: (schoolId) =>
              `/dashboard/system-admin/schools/${schoolId}/users`,
            routeKey: "systemAdminSchoolUsers",
          },
          academicSetup: {
            path: "/dashboard/system-admin/schools/:schoolId/academic-setup",
            getPath: (schoolId) =>
              `/dashboard/system-admin/schools/${schoolId}/academic-setup`,
            routeKey: "systemAdminSchoolAcademicSetup",
          },
          configuration: {
            path: "/dashboard/system-admin/schools/:schoolId/configuration",
            getPath: (schoolId) =>
              `/dashboard/system-admin/schools/${schoolId}/configuration`,
            routeKey: "systemAdminSchoolConfiguration",
          },
          rbac: {
            path: "/dashboard/system-admin/schools/:schoolId/rbac",
            getPath: (schoolId) =>
              `/dashboard/system-admin/schools/${schoolId}/rbac`,
            routeKey: "systemAdminSchoolRbac",
          },
        },
      },
    },
  },
};

export const environmentVariables = {
  BASE_DEV_API_URL: import.meta.env.VITE_DEV_API_URL,
  BASE_PROD_API_URL: import.meta.env.VITE_PROD_API_URL,
  ENV: import.meta.env.VITE_ENV,
  STUDENT_PORTAL_URL: import.meta.env.VITE_STUDENT_PORTAL_URL || "",
};
