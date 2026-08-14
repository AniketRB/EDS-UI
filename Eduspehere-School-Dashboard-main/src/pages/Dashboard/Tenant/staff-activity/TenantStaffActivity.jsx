import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { routes } from "@/utils/app.constants";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import TenantGrowthError from "../growth/components/TenantGrowthError";
import { formatTenantGrowthDate } from "../growth/utils/tenantGrowth.utils";
import StaffActivityFilters from "./components/StaffActivityFilters";
import StaffActivityTable from "./components/StaffActivityTable";
import { useTenantStaffActivity } from "./hooks/useTenantStaffActivity";
import { canViewTenantStaffActivity } from "./utils/tenantStaffActivity.utils";

const TenantStaffActivity = () => {
  const { tenantContext } = useOutletContext();
  const allowed = canViewTenantStaffActivity(tenantContext);
  const [filters, setFilters] = useState({ page: 1, limit: 25, search: "" });
  const query = useTenantStaffActivity(filters, allowed);

  if (!allowed) return <Navigate to={routes.CORE.FORBIDDEN} replace />;

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-medium text-primary">
          Privacy-safe administrator insight
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Staff activity
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Thirty-day system-event rollups for active teachers. This surface
          never reads private Work Update text, shared/private totals, or
          log-derived evaluation evidence.
        </p>
      </header>

      <Alert className="bg-muted/30">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Private updates are not included</AlertTitle>
        <AlertDescription>
          This summary uses activity recorded in EduSphere. Private Work Update
          text and totals are never shown here.
          {query.data?.periodStart ? (
            <span className="mt-1 block">
              Period: {formatTenantGrowthDate(query.data.periodStart)} to{" "}
              {formatTenantGrowthDate(query.data.periodEnd)}
            </span>
          ) : null}
        </AlertDescription>
      </Alert>

      <section className="rounded-xl border bg-background">
        <div className="border-b p-4">
          <StaffActivityFilters
            search={filters.search}
            onApply={(search) =>
              setFilters((current) => ({ ...current, search, page: 1 }))
            }
          />
        </div>
        {query.isPending ? (
          <div
            className="space-y-3 p-4"
            role="status"
            aria-label="Loading staff activity"
          >
            {[1, 2, 3, 4].map((row) => (
              <Skeleton key={row} className="h-14 w-full" />
            ))}
          </div>
        ) : null}
        {query.isError ? (
          <div className="p-4">
            <TenantGrowthError
              error={query.error}
              onRetry={() => query.refetch()}
              title="Staff activity is unavailable"
            />
          </div>
        ) : null}
        {query.isSuccess ? (
          <StaffActivityTable
            data={query.data}
            tenantContext={tenantContext}
            onPage={(page) => setFilters((current) => ({ ...current, page }))}
          />
        ) : null}
      </section>
    </div>
  );
};

export default TenantStaffActivity;
