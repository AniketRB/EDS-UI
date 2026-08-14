import { lazy } from "react";

export const ErrorBoundaryLayout = lazy(
  () => import("@/layout/ErrorBoundaryLayout"),
);
export const DashboardLayout = lazy(() => import("@/layout/DashboardLayout"));
export const LandingLayout = lazy(() => import("@/layout/LandingLayout"));
export const AuthLayout = lazy(() => import("@/layout/AuthLayout"));

export const NotFoundPage = lazy(
  () => import("@/components/custom/utils/NotFoundPage"),
);
export const ForbiddenPage = lazy(
  () => import("@/components/common/ForbiddenPage"),
);
export const LandingPage = lazy(
  () => import("@/pages/Landing/LandingPageModern"),
);
export const LoginForm = lazy(() => import("@/pages/Auth/LoginPage"));
export const ForgotPasswordPage = lazy(
  () => import("@/pages/Auth/ForgotPasswordPage"),
);
export const ResetPasswordPage = lazy(
  () => import("@/pages/Auth/ResetPasswordPage"),
);
export const VerifyRecoveryEmailPage = lazy(
  () => import("@/pages/Auth/VerifyRecoveryEmailPage"),
);
export const RecoveryEmailSetupPage = lazy(
  () => import("@/pages/Auth/RecoveryEmailSetupPage"),
);
export const DashboardOverview = lazy(
  () => import("@/pages/Dashboard/Overview"),
);
export const StudentProfilePage = lazy(
  () => import("@/pages/Profile/StudentProfilePage"),
);
export const StudentProfileSetupPage = lazy(
  () => import("@/pages/Profile/StudentProfileSetupPage"),
);
export const PublicDropPage = lazy(() => import("@/pages/Drop/PublicDropPage"));
export const AuthenticatedDropEntry = lazy(
  () => import("@/pages/Drop/AuthenticatedDropEntry"),
);
export const AuthenticatedWallEntry = lazy(
  () => import("@/pages/Wall/AuthenticatedWallEntry"),
);
export const NotificationInbox = lazy(
  () => import("@/pages/Notifications/NotificationInbox"),
);
export const StudentQuizList = lazy(
  () => import("@/pages/Quiz/StudentQuizList"),
);
export const StudentQuizAttempt = lazy(
  () => import("@/pages/Quiz/StudentQuizAttempt"),
);
export const StudentQuizResult = lazy(
  () => import("@/pages/Quiz/StudentQuizResult"),
);
export const StudentGrowthPage = lazy(
  () => import("@/pages/Growth/StudentGrowthPage"),
);
export const StudentSparkPage = lazy(
  () => import("@/pages/Spark/StudentSparkPage"),
);
export const StudentEchoPage = lazy(
  () => import("@/pages/Echo/StudentEchoPage"),
);
export const StudentResourcesPage = lazy(
  () => import("@/pages/Resources/StudentResourcesPage"),
);
