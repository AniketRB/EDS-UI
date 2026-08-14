/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { routes } from "@/utils/app.constants";
import { Clock3, Eye, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import ViewingAsActiveSession from "./components/ViewingAsActiveSession";
import ViewingAsFilters from "./components/ViewingAsFilters";
import ViewingAsPagination from "./components/ViewingAsPagination";
import ViewingAsStartDialog from "./components/ViewingAsStartDialog";
import ViewingAsTargetTable from "./components/ViewingAsTargetTable";
import {
  useManagedViewingAsSession,
  useTenantViewingAsTargets,
} from "./hooks/useTenantViewingAs";
import {
  canManageTenantViewingAs,
  normalizeViewingAsPagination,
} from "./utils/tenantViewingAs.utils";

const DEFAULT_FILTERS = Object.freeze({
  page: 1,
  limit: 20,
  search: "",
  kind: "ALL",
});

const TenantViewingAsContent = ({ tenantContext }) => {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedTarget, setSelectedTarget] = useState(null);
  const [blockedStudentUrl, setBlockedStudentUrl] = useState(null);
  const managedSession = useManagedViewingAsSession();
  const targetsQuery = useTenantViewingAsTargets(filters);
  const targets = Array.isArray(targetsQuery.data?.items)
    ? targetsQuery.data.items
    : [];
  const pagination = normalizeViewingAsPagination(
    targetsQuery.data?.pagination,
    filters,
  );
  const hasFilters = Boolean(filters.search) || filters.kind !== "ALL";

  useEffect(() => {
    if (!managedSession) setBlockedStudentUrl(null);
  }, [managedSession]);

  if (targetsQuery.isError && targetsQuery.error?.response?.status === 403) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Audited support access</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Viewing As
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Reproduce a teacher or student experience without replacing your
            administrator identity or gaining write access as the target.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className="gap-1">
            <Clock3 className="h-3.5 w-3.5" /> 30-minute expiry
          </Badge>
          <Badge variant="outline" className="gap-1">
            <Eye className="h-3.5 w-3.5" /> Read only
          </Badge>
          {targetsQuery.isFetching && !targetsQuery.isLoading ? (
            <Badge variant="secondary" className="gap-1">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Refreshing
            </Badge>
          ) : null}
        </div>
      </div>

      <Alert className="border-sky-200 bg-sky-50 text-sky-950">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Preview another user’s view safely</AlertTitle>
        <AlertDescription>
          Enter a reason before starting. The preview is recorded, works only
          for active people in this school, and does not allow you to make
          changes as them.
        </AlertDescription>
      </Alert>

      {managedSession?.target?.kind === "STUDENT" ? (
        <ViewingAsActiveSession
          session={managedSession}
          launchUrl={blockedStudentUrl}
          onLaunch={() => window.setTimeout(() => setBlockedStudentUrl(null), 0)}
        />
      ) : null}

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Eligible school identities</CardTitle>
            <CardDescription>
              {pagination.total} active {pagination.total === 1 ? "target" : "targets"}
              {` in ${tenantContext.school.name}`}. Sensitive contact, guardian, and
              growth data are not returned by this directory.
            </CardDescription>
          </div>
          <ViewingAsFilters
            values={filters}
            onApply={(values) =>
              setFilters((current) => ({ ...current, ...values, page: 1 }))
            }
            onClear={() => setFilters(DEFAULT_FILTERS)}
            isFetching={targetsQuery.isFetching}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          {targetsQuery.isLoading ? (
            <div className="space-y-3" aria-label="Loading Viewing As targets">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-16 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : null}
          {targetsQuery.isError ? (
            <TenantErrorState
              error={targetsQuery.error}
              onRetry={targetsQuery.refetch}
              title="Viewing As targets could not be loaded"
            />
          ) : null}
          {!targetsQuery.isLoading && !targetsQuery.isError ? (
            <>
              <ViewingAsTargetTable
                targets={targets}
                hasFilters={hasFilters}
                onPrepare={setSelectedTarget}
              />
              <ViewingAsPagination
                pagination={pagination}
                onPageChange={(page) =>
                  setFilters((current) => ({ ...current, page }))
                }
                disabled={targetsQuery.isFetching}
              />
            </>
          ) : null}
        </CardContent>
      </Card>

      <ViewingAsStartDialog
        target={selectedTarget}
        open={Boolean(selectedTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSelectedTarget(null);
        }}
        onStudentSessionStarted={(_session, blockedUrl) => {
          setBlockedStudentUrl(blockedUrl);
          setSelectedTarget(null);
        }}
      />
    </div>
  );
};

const TenantViewingAs = () => {
  const { tenantContext, viewingAsReadOnly } = useOutletContext();
  if (viewingAsReadOnly) {
    return (
      <Alert className="border-amber-300 bg-amber-50 text-amber-950">
        <Eye className="h-4 w-4" />
        <AlertTitle>Administrator support controls are paused</AlertTitle>
        <AlertDescription>
          End the active preview from the persistent banner before selecting another
          target. The original administrator workspace remains preserved.
        </AlertDescription>
      </Alert>
    );
  }
  if (!canManageTenantViewingAs(tenantContext)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantViewingAsContent tenantContext={tenantContext} />;
};

export default TenantViewingAs;
