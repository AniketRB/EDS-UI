import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import SurfaceLoadingSpinner from "@/components/custom/utils/SurfaceLoadingSpinner";
import { routes } from "@/utils/app.constants";
import { Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import {
  AuthLayout,
  AuthenticatedDropEntry,
  AuthenticatedWallEntry,
  DashboardLayout,
  DashboardOverview,
  ErrorBoundaryLayout,
  ForgotPasswordPage,
  ForbiddenPage,
  LandingLayout,
  LandingPage,
  LoginForm,
  NotFoundPage,
  NotificationInbox,
  RecoveryEmailSetupPage,
  ResetPasswordPage,
  PublicDropPage,
  StudentEchoPage,
  StudentGrowthPage,
  StudentProfilePage,
  StudentProfileSetupPage,
  StudentQuizAttempt,
  StudentQuizList,
  StudentQuizResult,
  StudentResourcesPage,
  StudentSparkPage,
  VerifyRecoveryEmailPage,
} from "./index";
import PublicWallRoute from "./PublicWallRoute";

const loading = <SurfaceLoadingSpinner />;

const featureRoute = (path, capabilityKey, title) => ({
  path: `${path}/*`,
  element: <FeatureUnavailable capabilityKey={capabilityKey} title={title} />,
});

const staleRoute = (path, title, message) => ({
  path: `${path}/*`,
  element: <FeatureUnavailable title={title} message={message} />,
});

export const applicationRouter = createBrowserRouter([
  {
    element: (
      <Suspense fallback={loading}>
        <ErrorBoundaryLayout />
      </Suspense>
    ),
    children: [
      {
        element: <LandingLayout />,
        children: [
          {
            path: routes.CORE.path,
            element: (
              <Suspense fallback={loading}>
                <LandingPage />
              </Suspense>
            ),
          },
          {
            path: routes.AUTH.LOGIN,
            element: (
              <Suspense fallback={loading}>
                <LoginForm />
              </Suspense>
            ),
          },
          {
            path: routes.AUTH.FORGOT_PASSWORD,
            element: (
              <Suspense fallback={loading}>
                <ForgotPasswordPage />
              </Suspense>
            ),
          },
          {
            path: routes.AUTH.RESET_PASSWORD,
            element: (
              <Suspense fallback={loading}>
                <ResetPasswordPage />
              </Suspense>
            ),
          },
          {
            path: routes.AUTH.VERIFY_RECOVERY_EMAIL,
            element: (
              <Suspense fallback={loading}>
                <VerifyRecoveryEmailPage />
              </Suspense>
            ),
          },
        ],
      },
      {
        path: routes.CORE.DASHBOARD,
        element: <AuthLayout />,
        children: [
          {
            path: routes.CORE.DASHBOARD,
            element: <DashboardLayout />,
            children: [
              {
                index: true,
                element: (
                  <Navigate to={routes.DASHBOARD.routes.home.path} replace />
                ),
              },
              {
                path: routes.DASHBOARD.routes.home.path,
                element: (
                  <Suspense fallback={loading}>
                    <DashboardOverview />
                  </Suspense>
                ),
              },
              {
                path: "/dashboard/setup/recovery",
                element: (
                  <Suspense fallback={loading}>
                    <RecoveryEmailSetupPage />
                  </Suspense>
                ),
              },
              {
                path: "/dashboard/profile/setup",
                element: (
                  <Suspense fallback={loading}>
                    <StudentProfileSetupPage />
                  </Suspense>
                ),
              },
              {
                path: routes.PROFILE.path,
                element: (
                  <Suspense fallback={loading}>
                    <StudentProfilePage />
                  </Suspense>
                ),
              },
              {
                path: routes.FEATURES.GROWTH.path,
                element: (
                  <Suspense fallback={loading}>
                    <StudentGrowthPage />
                  </Suspense>
                ),
              },
              {
                path: routes.FEATURES.SPARK.path,
                element: (
                  <Suspense fallback={loading}>
                    <StudentSparkPage />
                  </Suspense>
                ),
              },
              {
                path: routes.FEATURES.ECHO.path,
                element: (
                  <Suspense fallback={loading}>
                    <StudentEchoPage />
                  </Suspense>
                ),
              },
              {
                path: `${routes.FEATURES.DROP.path}/*`,
                element: (
                  <Suspense fallback={loading}>
                    <AuthenticatedDropEntry />
                  </Suspense>
                ),
              },
              {
                path: `${routes.FEATURES.WALLS.path}/*`,
                element: (
                  <Suspense fallback={loading}>
                    <AuthenticatedWallEntry />
                  </Suspense>
                ),
              },
              {
                path: routes.FEATURES.QUIZZES.path,
                element: (
                  <Suspense fallback={loading}>
                    <StudentQuizList />
                  </Suspense>
                ),
              },
              {
                path: routes.FEATURES.QUIZZES.attemptPath,
                element: (
                  <Suspense fallback={loading}>
                    <StudentQuizAttempt />
                  </Suspense>
                ),
              },
              {
                path: routes.FEATURES.QUIZZES.resultPath,
                element: (
                  <Suspense fallback={loading}>
                    <StudentQuizResult />
                  </Suspense>
                ),
              },
              {
                path: routes.FEATURES.RESOURCES.path,
                element: (
                  <Suspense fallback={loading}>
                    <StudentResourcesPage />
                  </Suspense>
                ),
              },
              {
                path: `${routes.NOTIFICATIONS.path}/*`,
                element: (
                  <Suspense fallback={loading}>
                    <NotificationInbox />
                  </Suspense>
                ),
              },

              {
                path: routes.STALE.PORTFOLIO_GROWTH,
                element: <Navigate to={routes.FEATURES.GROWTH.path} replace />,
              },
              // Other known legacy bookmarks stay non-operational until matching APIs exist.
              featureRoute(routes.STALE.QUIZ, "quizzes", "Quizzes"),
              {
                path: routes.STALE.CAMPUS_WALL,
                element: <Navigate to={routes.FEATURES.WALLS.path} replace />,
              },
              staleRoute(
                routes.STALE.PORTFOLIO,
                "Portfolio",
                "Portfolio APIs are not mounted in the current student service.",
              ),
              staleRoute(
                routes.STALE.ENGAGEMENT,
                "Engagement",
                "Engagement APIs are not mounted in the current student service.",
              ),
              staleRoute(
                routes.STALE.SURVEYS,
                "Surveys",
                "Survey APIs are not mounted in the current student service.",
              ),
              staleRoute(
                routes.STALE.SUPPORT,
                "Support",
                "Support APIs are not mounted in the current student service.",
              ),
              {
                path: routes.CORE.NO_MATCH,
                element: <NotFoundPage />,
              },
            ],
          },
        ],
      },
      {
        path: routes.CORE.FORBIDDEN,
        element: <ForbiddenPage />,
      },
      {
        path: routes.PUBLIC_DROP.path,
        element: (
          <Suspense fallback={loading}>
            <PublicDropPage />
          </Suspense>
        ),
      },
      {
        path: routes.PUBLIC_DROP.receiptPath,
        element: (
          <Suspense fallback={loading}>
            <PublicDropPage />
          </Suspense>
        ),
      },
      {
        path: routes.PUBLIC_WALL.path,
        element: (
          <Suspense fallback={loading}>
            <PublicWallRoute />
          </Suspense>
        ),
      },
      {
        path: routes.CORE.NO_MATCH,
        element: <NotFoundPage />,
      },
    ],
  },
]);
