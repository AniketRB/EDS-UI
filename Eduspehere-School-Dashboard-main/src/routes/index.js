import React from "react";

export { default as AuthLayout } from "@/layout/AuthLayout";
export { default as ErrorBoundaryLayout } from "@/layout/ErrorBoundaryLayout";
export { default as LandingLayout } from "@/layout/LandingLayout";
export { default as SystemAdminDashboardLayout } from "@/layout/SystemAdminDashboardLayout";
export { default as ProtectedLayout } from "@/components/ProtectedLayout";
export { default as ForbiddenPage } from "@/components/common/ForbiddenPage";
export { default as NotFoundPage } from "@/components/custom/utils/NotFoundPage";
export { default as LoginForm } from "@/pages/Auth/LoginPage";
export { default as ForgotPassword } from "@/pages/Auth/ForgotPassword";
export { default as LandingPage } from "@/pages/Landing/LandingPageModern";

export const SystemAdminSchools = React.lazy(
  () => import("@/pages/Dashboard/SystemAdmin/Schools/SystemAdminSchools"),
);
export const SchoolWorkspaceLayout = React.lazy(
  () =>
    import("@/pages/Dashboard/SystemAdmin/Schools/workspace/SchoolWorkspaceLayout"),
);
export const SchoolOverview = React.lazy(
  () =>
    import("@/pages/Dashboard/SystemAdmin/Schools/workspace/pages/SchoolOverview"),
);
export const SchoolProfile = React.lazy(
  () =>
    import("@/pages/Dashboard/SystemAdmin/Schools/workspace/pages/SchoolProfile"),
);
export const SchoolUsers = React.lazy(
  () =>
    import("@/pages/Dashboard/SystemAdmin/Schools/workspace/users/SchoolUsers"),
);
export const SchoolAcademicSetup = React.lazy(
  () =>
    import("@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/SchoolAcademicSetup"),
);
export const SchoolConfiguration = React.lazy(
  () =>
    import("@/pages/Dashboard/SystemAdmin/Schools/workspace/configuration/SchoolConfiguration"),
);

export const TenantContextLayout = React.lazy(
  () => import("@/pages/Dashboard/Tenant/TenantContextLayout"),
);
export const TenantOverview = React.lazy(
  () => import("@/pages/Dashboard/Tenant/pages/TenantOverview"),
);
export const TenantGrowth = React.lazy(
  () => import("@/pages/Dashboard/Tenant/growth/TenantGrowth"),
);
export const TenantStudentProfile = React.lazy(
  () => import("@/pages/Dashboard/Tenant/student-profile/TenantStudentProfile"),
);
export const TenantStudentProfileEdit = React.lazy(
  () =>
    import("@/pages/Dashboard/Tenant/student-profile/TenantStudentProfileEdit"),
);
export const TenantStaffActivity = React.lazy(
  () => import("@/pages/Dashboard/Tenant/staff-activity/TenantStaffActivity"),
);
export const TenantAnomalies = React.lazy(
  () => import("@/pages/Dashboard/Tenant/anomalies/TenantAnomalies"),
);
export const TenantSchoolProfile = React.lazy(
  () => import("@/pages/Dashboard/Tenant/profile/TenantSchoolProfile"),
);
export const TenantStaffProfile = React.lazy(
  () => import("@/pages/Dashboard/Tenant/staff-profile/TenantStaffProfile"),
);
export const TenantUsers = React.lazy(
  () => import("@/pages/Dashboard/Tenant/users/TenantUsers"),
);
export const TenantPeopleDirectory = React.lazy(
  () => import("@/pages/Dashboard/Tenant/people/TenantPeopleDirectory"),
);
export const TenantFacultyProfile = React.lazy(
  () => import("@/pages/Dashboard/Tenant/people/TenantFacultyProfile"),
);
export const TenantRbac = React.lazy(
  () => import("@/pages/Dashboard/Tenant/rbac/TenantRbac"),
);
export const TenantResources = React.lazy(
  () => import("@/pages/Dashboard/Tenant/resources/TenantResources"),
);
export const TenantResourceBuilder = React.lazy(
  () => import("@/pages/Dashboard/Tenant/resources/TenantResourceBuilder"),
);
export const TenantResourceResponses = React.lazy(
  () => import("@/pages/Dashboard/Tenant/resources/TenantResourceResponses"),
);
export const TenantQuizzes = React.lazy(
  () => import("@/pages/Dashboard/Tenant/quizzes/TenantQuizzes"),
);
export const TenantQuizBuilder = React.lazy(
  () => import("@/pages/Dashboard/Tenant/quizzes/TenantQuizBuilder"),
);
export const TenantQuizDetail = React.lazy(
  () => import("@/pages/Dashboard/Tenant/quizzes/TenantQuizDetail"),
);
export const TenantPlanner = React.lazy(
  () => import("@/pages/Dashboard/Tenant/planner/TenantPlanner"),
);
export const TenantSpark = React.lazy(
  () => import("@/pages/Dashboard/Tenant/spark/TenantSpark"),
);
export const TenantSparkActivity = React.lazy(
  () => import("@/pages/Dashboard/Tenant/spark/TenantSparkActivity"),
);
export const TenantSchoolWall = React.lazy(
  () => import("@/pages/Dashboard/Tenant/wall/TenantSchoolWall"),
);
export const TenantAchievements = React.lazy(
  () => import("@/pages/Dashboard/Tenant/achievements/TenantAchievements"),
);
export const TenantHonourBoard = React.lazy(
  () => import("@/pages/Dashboard/Tenant/honour-board/TenantHonourBoard"),
);
export const TenantEcho = React.lazy(
  () => import("@/pages/Dashboard/Tenant/echo/TenantEcho"),
);
export const TenantAcademicSetup = React.lazy(
  () => import("@/pages/Dashboard/Tenant/academic/TenantAcademicSetup"),
);
export const TenantConfiguration = React.lazy(
  () => import("@/pages/Dashboard/Tenant/configuration/TenantConfiguration"),
);
export const TenantDrop = React.lazy(
  () => import("@/pages/Dashboard/Tenant/drop/TenantDrop"),
);
export const TenantDropDetail = React.lazy(
  () => import("@/pages/Dashboard/Tenant/drop/TenantDropDetail"),
);
export const TenantNotifications = React.lazy(
  () => import("@/pages/Dashboard/Tenant/notifications/TenantNotifications"),
);
export const TenantAnnouncements = React.lazy(
  () => import("@/pages/Dashboard/Tenant/announcements/TenantAnnouncements"),
);
export const TenantWorkUpdates = React.lazy(
  () => import("@/pages/Dashboard/Tenant/work-updates/TenantWorkUpdates"),
);
export const TenantAudit = React.lazy(
  () => import("@/pages/Dashboard/Tenant/audit/TenantAudit"),
);
export const TenantAuditDetail = React.lazy(
  () => import("@/pages/Dashboard/Tenant/audit/TenantAuditDetail"),
);
export const TenantViewingAs = React.lazy(
  () => import("@/pages/Dashboard/Tenant/viewing-as/TenantViewingAs"),
);
