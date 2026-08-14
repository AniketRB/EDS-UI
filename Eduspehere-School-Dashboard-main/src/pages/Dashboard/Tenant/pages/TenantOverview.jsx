import { routes } from "@/utils/app.constants";
import { Navigate, useOutletContext } from "react-router-dom";
import AdminDashboardView from "../dashboard/components/AdminDashboardView";
import TeacherDashboardView from "../dashboard/components/TeacherDashboardView";
import TenantDashboardError from "../dashboard/components/TenantDashboardError";
import TenantDashboardSkeleton from "../dashboard/components/TenantDashboardSkeleton";
import { useTenantRoleDashboard } from "../dashboard/hooks/useTenantDashboard";
import {
  getTenantDashboardMode,
  tenantDashboardModes,
} from "../dashboard/utils/tenantDashboard.utils";

const TenantOverview = () => {
  const { tenantContext } = useOutletContext();
  const mode = getTenantDashboardMode(tenantContext);
  const dashboardQuery = useTenantRoleDashboard(mode);

  if (!mode) return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  if (dashboardQuery.isPending) return <TenantDashboardSkeleton />;
  if (dashboardQuery.isError) {
    return (
      <TenantDashboardError
        error={dashboardQuery.error}
        onRetry={() => dashboardQuery.refetch()}
      />
    );
  }
  if (mode === tenantDashboardModes.TEACHER) {
    return (
      <TeacherDashboardView
        data={dashboardQuery.data}
        tenantContext={tenantContext}
      />
    );
  }
  return (
    <AdminDashboardView
      data={dashboardQuery.data}
      tenantContext={tenantContext}
    />
  );
};

export default TenantOverview;
