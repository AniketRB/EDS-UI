import { Suspense } from "react";
import { useSelector } from "react-redux";
import { createBrowserRouter, Navigate } from "react-router-dom";
import SurfaceLoadingSpinner from "@/components/custom/utils/SurfaceLoadingSpinner";
import { getSessionKind } from "@/pages/Auth/utils/session.utils";
import { selectUser } from "@/store/slices/auth.slice";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import {
  AuthLayout,
  ErrorBoundaryLayout,
  ForbiddenPage,
  ForgotPassword,
  LandingLayout,
  LandingPage,
  LoginForm,
  NotFoundPage,
  ProtectedLayout,
  SchoolAcademicSetup,
  SchoolConfiguration,
  SchoolOverview,
  SchoolProfile,
  SchoolUsers,
  SchoolWorkspaceLayout,
  SystemAdminDashboardLayout,
  SystemAdminSchools,
  TenantAcademicSetup,
  TenantAchievements,
  TenantAnnouncements,
  TenantAnomalies,
  TenantAudit,
  TenantAuditDetail,
  TenantConfiguration,
  TenantContextLayout,
  TenantDrop,
  TenantDropDetail,
  TenantEcho,
  TenantGrowth,
  TenantHonourBoard,
  TenantNotifications,
  TenantOverview,
  TenantPeopleDirectory,
  TenantFacultyProfile,
  TenantPlanner,
  TenantQuizBuilder,
  TenantQuizDetail,
  TenantQuizzes,
  TenantRbac,
  TenantResourceBuilder,
  TenantResourceResponses,
  TenantResources,
  TenantSchoolProfile,
  TenantSchoolWall,
  TenantSpark,
  TenantSparkActivity,
  TenantStaffActivity,
  TenantStaffProfile,
  TenantStudentProfile,
  TenantStudentProfileEdit,
  TenantUsers,
  TenantViewingAs,
  TenantWorkUpdates,
} from "./index";

const LazySurface = ({ children }) => (
  <Suspense fallback={<SurfaceLoadingSpinner />}>{children}</Suspense>
);

const DashboardRootRedirect = () => {
  const user = useSelector(selectUser);
  return (
    <Navigate
      to={
        getSessionKind(user) === "SYSTEM_ADMIN"
          ? routes.SYSTEM_ADMIN.routes.schools.path
          : routes.TENANT.routes.overview.path
      }
      replace
    />
  );
};

export const applicationRouter = createBrowserRouter([
  {
    element: <ErrorBoundaryLayout />,
    children: [
      {
        path: routes.CORE.path,
        element: <LandingLayout />,
        children: [
          { index: true, element: <LandingPage /> },
          { path: routes.AUTH.LOGIN, element: <LoginForm /> },
          {
            path: routes.AUTH.FORGET_PASSWORD.path,
            element: <ForgotPassword />,
          },
        ],
      },
      { path: routes.CORE.FORBIDDEN, element: <ForbiddenPage /> },
      {
        path: routes.CORE.DASHBOARD,
        element: <AuthLayout />,
        children: [
          { index: true, element: <DashboardRootRedirect /> },
          {
            path: routes.TENANT.path,
            element: (
              <LazySurface>
                <TenantContextLayout />
              </LazySurface>
            ),
            children: [
              {
                index: true,
                element: (
                  <Navigate to={routes.TENANT.routes.overview.path} replace />
                ),
              },
              {
                path: routes.TENANT.routes.overview.path,
                element: (
                  <LazySurface>
                    <TenantOverview />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.growth.path,
                element: (
                  <LazySurface>
                    <TenantGrowth />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.growthStudent.path,
                element: (
                  <LazySurface>
                    <TenantGrowth />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.studentProfileEdit.path,
                element: (
                  <LazySurface>
                    <TenantStudentProfileEdit />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.studentProfile.path,
                element: (
                  <LazySurface>
                    <TenantStudentProfile />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.staffActivity.path,
                element: (
                  <LazySurface>
                    <TenantStaffActivity />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.anomalies.path,
                element: (
                  <LazySurface>
                    <TenantAnomalies />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.anomalyDetail.path,
                element: (
                  <LazySurface>
                    <TenantAnomalies />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.profile.path,
                element: (
                  <LazySurface>
                    <TenantSchoolProfile />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.staffProfile.path,
                element: (
                  <LazySurface>
                    <TenantStaffProfile />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.users.path,
                element: (
                  <LazySurface>
                    <TenantUsers />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.people.path,
                element: (
                  <LazySurface>
                    <TenantPeopleDirectory />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.facultyProfile.path,
                element: (
                  <LazySurface>
                    <TenantFacultyProfile />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.rbac.path,
                element: (
                  <LazySurface>
                    <TenantRbac />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.resources.path,
                element: (
                  <LazySurface>
                    <TenantResources />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.resourceBuilder.path,
                element: (
                  <LazySurface>
                    <TenantResourceBuilder />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.resourceResponses.path,
                element: (
                  <LazySurface>
                    <TenantResourceResponses />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.quizzes.path,
                element: (
                  <LazySurface>
                    <TenantQuizzes />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.quizBuilder.path,
                element: (
                  <LazySurface>
                    <TenantQuizBuilder />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.quizEditor.path,
                element: (
                  <LazySurface>
                    <TenantQuizBuilder />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.quizDetail.path,
                element: (
                  <LazySurface>
                    <TenantQuizDetail />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.planner.path,
                element: (
                  <LazySurface>
                    <TenantPlanner />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.spark.path,
                element: (
                  <LazySurface>
                    <TenantSpark />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.sparkActivity.path,
                element: (
                  <LazySurface>
                    <TenantSparkActivity />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.wall.path,
                element: (
                  <LazySurface>
                    <TenantSchoolWall />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.achievements.path,
                element: (
                  <LazySurface>
                    <TenantAchievements />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.honourBoard.path,
                element: (
                  <LazySurface>
                    <TenantHonourBoard />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.echo.path,
                element: (
                  <LazySurface>
                    <TenantEcho />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.academicSetup.path,
                element: (
                  <LazySurface>
                    <TenantAcademicSetup />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.configuration.path,
                element: (
                  <LazySurface>
                    <TenantConfiguration />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.drop.path,
                element: (
                  <LazySurface>
                    <TenantDrop />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.dropDetail.path,
                element: (
                  <LazySurface>
                    <TenantDropDetail />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.notifications.path,
                element: (
                  <LazySurface>
                    <TenantNotifications />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.announcements.path,
                element: (
                  <LazySurface>
                    <TenantAnnouncements />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.workUpdates.path,
                element: (
                  <LazySurface>
                    <TenantWorkUpdates />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.audit.path,
                element: (
                  <LazySurface>
                    <TenantAudit />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.auditDetail.path,
                element: (
                  <LazySurface>
                    <TenantAuditDetail />
                  </LazySurface>
                ),
              },
              {
                path: routes.TENANT.routes.viewingAs.path,
                element: (
                  <LazySurface>
                    <TenantViewingAs />
                  </LazySurface>
                ),
              },
              {
                path: "*",
                element: (
                  <NotFoundPage homePath={routes.TENANT.routes.overview.path} />
                ),
              },
            ],
          },
          {
            path: routes.SYSTEM_ADMIN.path,
            element: <SystemAdminDashboardLayout />,
            children: [
              {
                index: true,
                element: (
                  <Navigate
                    to={routes.SYSTEM_ADMIN.routes.schools.path}
                    replace
                  />
                ),
              },
              {
                path: routes.SYSTEM_ADMIN.routes.schools.path,
                element: (
                  <ProtectedLayout
                    requiredPermission={PERMISSIONS.MANAGE_SCHOOLS}
                  >
                    <LazySurface>
                      <SystemAdminSchools />
                    </LazySurface>
                  </ProtectedLayout>
                ),
              },
              {
                path: routes.SYSTEM_ADMIN.routes.schoolWorkspace.path,
                element: (
                  <ProtectedLayout
                    requiredPermission={PERMISSIONS.MANAGE_SCHOOLS}
                  >
                    <LazySurface>
                      <SchoolWorkspaceLayout />
                    </LazySurface>
                  </ProtectedLayout>
                ),
                children: [
                  { index: true, element: <Navigate to="overview" replace /> },
                  {
                    path: routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes
                      .overview.path,
                    element: (
                      <LazySurface>
                        <SchoolOverview />
                      </LazySurface>
                    ),
                  },
                  {
                    path: routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes
                      .profile.path,
                    element: (
                      <LazySurface>
                        <SchoolProfile />
                      </LazySurface>
                    ),
                  },
                  {
                    path: routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes
                      .users.path,
                    element: (
                      <LazySurface>
                        <SchoolUsers />
                      </LazySurface>
                    ),
                  },
                  {
                    path: routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes
                      .academicSetup.path,
                    element: (
                      <LazySurface>
                        <SchoolAcademicSetup />
                      </LazySurface>
                    ),
                  },
                  {
                    path: routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes
                      .configuration.path,
                    element: (
                      <LazySurface>
                        <SchoolConfiguration />
                      </LazySurface>
                    ),
                  },
                  {
                    path: "*",
                    element: (
                      <NotFoundPage
                        homePath={routes.SYSTEM_ADMIN.routes.schools.path}
                      />
                    ),
                  },
                ],
              },
              {
                path: "*",
                element: (
                  <NotFoundPage
                    homePath={routes.SYSTEM_ADMIN.routes.schools.path}
                  />
                ),
              },
            ],
          },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
