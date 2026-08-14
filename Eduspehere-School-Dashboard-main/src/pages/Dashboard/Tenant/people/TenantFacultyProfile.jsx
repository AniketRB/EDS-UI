import SurfaceLoadingSpinner from "@/components/custom/utils/SurfaceLoadingSpinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { ArrowLeft, RefreshCw, UserRound } from "lucide-react";
import { Link, Navigate, useOutletContext, useParams } from "react-router-dom";
import {
  StaffAccessCard,
  StaffIdentityCard,
} from "../staff-profile/components/StaffProfileOverview";
import {
  StaffMetricsCard,
  TeacherAssignmentsCard,
} from "../staff-profile/components/StaffProfileActivity";
import { hasTenantPermission } from "../utils/tenantContext.utils";
import { useFacultyProfile } from "./hooks/useSchoolDirectory";
import { getDirectoryErrorMessage } from "./utils/schoolDirectory.utils";

const TenantFacultyProfile = () => {
  const { staffUserId } = useParams();
  const { tenantContext } = useOutletContext();
  const allowed =
    ["PRINCIPAL", "SCHOOL_ADMIN"].includes(tenantContext.user.kind) &&
    hasTenantPermission(tenantContext, PERMISSIONS.MANAGE_TENANT_USERS);
  const query = useFacultyProfile(staffUserId, allowed);

  if (!allowed) {
    return <Navigate to={routes.TENANT.routes.people.path} replace />;
  }
  if (query.isPending) return <SurfaceLoadingSpinner />;
  if (query.isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Faculty profile is unavailable</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>{getDirectoryErrorMessage(query.error, "Faculty profile")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => query.refetch()}
          >
            <RefreshCw className="size-4" /> Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const data = query.data;
  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm">
        <Link to={routes.TENANT.routes.people.path}>
          <ArrowLeft className="size-4" /> Back to faculty
        </Link>
      </Button>
      <header className="tenant-page-intro">
        <div>
          <p className="tenant-eyebrow">
            <UserRound className="mr-2 inline size-4" /> Faculty profile
          </p>
          <h1>{data.user.fullName}</h1>
          <p>
            Current identity, responsibilities, access, and school-generated
            activity metrics.
          </p>
        </div>
      </header>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <StaffIdentityCard data={data} />
        <StaffAccessCard data={data} />
      </div>
      <TeacherAssignmentsCard assignments={data.assignments} />
      <StaffMetricsCard data={data} tenantContext={tenantContext} />
    </div>
  );
};

export default TenantFacultyProfile;
