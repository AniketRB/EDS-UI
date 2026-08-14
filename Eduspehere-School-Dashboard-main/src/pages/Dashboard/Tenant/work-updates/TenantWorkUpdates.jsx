/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/app.constants";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Eye, Plus, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import TenantWorkUpdateDialog from "./components/TenantWorkUpdateDialog";
import TenantWorkUpdateFilters from "./components/TenantWorkUpdateFilters";
import TenantWorkUpdateList from "./components/TenantWorkUpdateList";
import TenantWorkUpdatesPagination from "./components/TenantWorkUpdatesPagination";
import { useTenantWorkUpdates } from "./hooks/useTenantWorkUpdates";
import {
  getTenantWorkUpdateFilterDefaults,
  getTenantWorkUpdateMode,
  getTenantWorkUpdateVisibility,
  normalizeTenantWorkUpdatePagination,
  tenantWorkUpdateModes,
} from "./utils/tenantWorkUpdates.utils";

const TenantWorkUpdatesContent = ({ tenantContext, mode }) => {
  const queryClient = useQueryClient();
  const defaults = useMemo(
    () => ({ page: 1, limit: 20, ...getTenantWorkUpdateFilterDefaults(mode) }),
    [mode]
  );
  const [filters, setFilters] = useState(defaults);
  const [dialog, setDialog] = useState({ open: false, item: null });
  const [notice, setNotice] = useState(null);
  const query = useTenantWorkUpdates(filters, mode);
  const items = Array.isArray(query.data?.items) ? query.data.items : [];
  const pagination = normalizeTenantWorkUpdatePagination(query.data?.pagination, filters);
  const visibility = getTenantWorkUpdateVisibility(query.data?.visibility);
  const canEdit = mode === tenantWorkUpdateModes.OWN;
  const hasFilters = mode === tenantWorkUpdateModes.SHARED_ONLY
    ? Boolean(filters.teacherName || filters.from || filters.to)
    : filters.completed !== "ALL" || Boolean(filters.from || filters.to);

  useEffect(
    () => () =>
      queryClient.removeQueries({ queryKey: QUERY_KEYS.TENANT.WORK_UPDATES }),
    [queryClient]
  );

  if (query.isError && query.error?.response?.status === 403) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Privacy-scoped teacher activity</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Work updates</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {canEdit ? "Manage updates owned by your teacher identity." : `Review updates teachers explicitly shared with ${tenantContext.school.name} administration.`}
          </p>
        </div>
        {canEdit ? <Button type="button" className="gap-2" onClick={() => setDialog({ open: true, item: null })}><Plus className="h-4 w-4" /> Add update</Button> : null}
      </div>

      {!query.isLoading && !query.isError ? (
        <Alert className={query.data?.visibility === "SHARED_ONLY" ? "border-sky-200 bg-sky-50 text-sky-950" : "bg-muted/30"}>
          {query.data?.visibility === "SHARED_ONLY" ? <Eye className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
          <AlertTitle>{visibility.title}</AlertTitle>
          <AlertDescription>{visibility.description} No keyword search or delete action is available.</AlertDescription>
        </Alert>
      ) : null}

      {notice ? <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900"><CheckCircle2 className="h-4 w-4" /><AlertTitle>Work updates refreshed</AlertTitle><AlertDescription>{notice}</AlertDescription></Alert> : null}

      <Card>
        <CardHeader className="space-y-4">
          <div><CardTitle>Visible updates</CardTitle><CardDescription>{pagination.total} {pagination.total === 1 ? "record" : "records"} in the API-confirmed projection</CardDescription></div>
          <TenantWorkUpdateFilters
            mode={mode}
            onApply={(values) => setFilters({ ...defaults, ...values })}
            onClear={() => setFilters(defaults)}
            hasAppliedFilters={hasFilters}
            isFetching={query.isFetching && !query.isLoading}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          {query.isLoading ? <div className="rounded-lg border p-6 text-sm text-muted-foreground">Loading work updates...</div> : null}
          {query.isError ? <TenantErrorState error={query.error} onRetry={query.refetch} title="Work updates could not be loaded" /> : null}
          {!query.isLoading && !query.isError ? (
            <>
              <TenantWorkUpdateList items={items} hasFilters={hasFilters} canEdit={canEdit} onEdit={(item) => setDialog({ open: true, item })} />
              <TenantWorkUpdatesPagination pagination={pagination} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} disabled={query.isFetching} />
            </>
          ) : null}
        </CardContent>
      </Card>

      {canEdit ? (
        <TenantWorkUpdateDialog
          open={dialog.open}
          item={dialog.item}
          onOpenChange={(open) => setDialog((current) => ({ ...current, open, ...(open ? {} : { item: null }) }))}
          onSaved={setNotice}
        />
      ) : null}
    </div>
  );
};

const TenantWorkUpdates = () => {
  const { tenantContext } = useOutletContext();
  const mode = getTenantWorkUpdateMode(tenantContext);
  if (mode === tenantWorkUpdateModes.NONE) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantWorkUpdatesContent tenantContext={tenantContext} mode={mode} />;
};

export default TenantWorkUpdates;
