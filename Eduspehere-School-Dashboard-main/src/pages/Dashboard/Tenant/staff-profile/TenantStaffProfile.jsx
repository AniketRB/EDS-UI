import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import SurfaceLoadingSpinner from "@/components/custom/utils/SurfaceLoadingSpinner";
import { CheckCircle2, RefreshCw, UserRound } from "lucide-react";
import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import StaffProfileEditDialog from "./components/StaffProfileEditDialog";
import {
  StaffAccessCard,
  StaffIdentityCard,
} from "./components/StaffProfileOverview";
import {
  StaffMetricsCard,
  TeacherAssignmentsCard,
} from "./components/StaffProfileActivity";
import { useStaffProfile } from "./hooks/useStaffProfile";
import { getStaffProfileErrorMessage } from "./utils/staffProfile.utils";

const TenantStaffProfile = () => {
  const { viewingAsReadOnly, tenantContext } = useOutletContext();
  const profileQuery = useStaffProfile();
  const [success, setSuccess] = useState(null);

  if (profileQuery.isPending) return <SurfaceLoadingSpinner />;
  if (profileQuery.isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Staff profile is unavailable</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>{getStaffProfileErrorMessage(profileQuery.error)}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => profileQuery.refetch()}
          >
            <RefreshCw className="mr-2 h-4 w-4" /> Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const data = profileQuery.data;
  const teacher = data.user.kind === "TEACHER";
  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-primary">
            <UserRound className="h-4 w-4" /> My staff profile
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Profile & access
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Your live biography, administrator-managed assignments and access,
            and system-generated school metrics.
          </p>
        </div>
        <StaffProfileEditDialog
          profile={data}
          disabled={viewingAsReadOnly}
          onUpdated={setSuccess}
        />
      </section>

      {success ? (
        <Alert>
          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          <AlertTitle>{success.title}</AlertTitle>
          <AlertDescription>{success.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <StaffIdentityCard data={data} />
        <StaffAccessCard data={data} />
      </div>
      {teacher ? (
        <TeacherAssignmentsCard assignments={data.assignments} />
      ) : null}
      <StaffMetricsCard data={data} tenantContext={tenantContext} />
    </div>
  );
};

export default TenantStaffProfile;
