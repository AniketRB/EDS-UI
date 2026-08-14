/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import { hasTenantPermission } from "../utils/tenantContext.utils";
import TenantAnnouncementFilters from "./components/TenantAnnouncementFilters";
import TenantAnnouncementForm from "./components/TenantAnnouncementForm";
import TenantAnnouncementList from "./components/TenantAnnouncementList";
import TenantAnnouncementsPagination from "./components/TenantAnnouncementsPagination";
import { useTenantAnnouncements } from "./hooks/useTenantAnnouncements";
import {
  normalizeTenantAnnouncementPagination,
  tenantAnnouncementFilterDefaults,
} from "./utils/tenantAnnouncements.utils";

const DEFAULT_FILTERS = {
  page: 1,
  limit: 20,
  ...tenantAnnouncementFilterDefaults,
};

const TenantAnnouncementsContent = ({ schoolName }) => {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [notice, setNotice] = useState(null);
  const query = useTenantAnnouncements(filters);
  const items = Array.isArray(query.data?.items) ? query.data.items : [];
  const pagination = normalizeTenantAnnouncementPagination(
    query.data?.pagination,
    filters
  );
  const hasFilters =
    filters.target !== "ALL" ||
    filters.priority !== "ALL" ||
    filters.state !== "ALL";

  useEffect(
    () => () =>
      queryClient.removeQueries({ queryKey: QUERY_KEYS.TENANT.ANNOUNCEMENTS }),
    [queryClient]
  );

  if (query.isError && query.error?.response?.status === 403) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium text-primary">School communications</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Announcements</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Publish targeted, immediate notices for {schoolName} and review their
          active or expired state.
        </p>
      </div>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      <TenantAnnouncementForm onPublished={setNotice} />

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Published announcements</CardTitle>
            <CardDescription>
              {pagination.total} {pagination.total === 1 ? "publication" : "publications"}
              {" "}in the current API-filtered view.
            </CardDescription>
          </div>
          <TenantAnnouncementFilters
            onApply={(values) => setFilters({ ...DEFAULT_FILTERS, ...values })}
            onClear={() => setFilters(DEFAULT_FILTERS)}
            hasAppliedFilters={hasFilters}
            isFetching={query.isFetching && !query.isLoading}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          {query.isLoading ? (
            <div className="rounded-lg border p-6 text-sm text-muted-foreground">
              Loading announcements...
            </div>
          ) : null}
          {query.isError ? (
            <TenantErrorState
              error={query.error}
              onRetry={query.refetch}
              title="Announcements could not be loaded"
            />
          ) : null}
          {!query.isLoading && !query.isError ? (
            <>
              <TenantAnnouncementList items={items} hasFilters={hasFilters} />
              <TenantAnnouncementsPagination
                pagination={pagination}
                onPageChange={(page) =>
                  setFilters((current) => ({ ...current, page }))
                }
                disabled={query.isFetching}
              />
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
};

const TenantAnnouncements = () => {
  const { tenantContext } = useOutletContext();
  if (
    !hasTenantPermission(
      tenantContext,
      PERMISSIONS.MANAGE_TENANT_ANNOUNCEMENTS
    )
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantAnnouncementsContent schoolName={tenantContext.school.name} />;
};

export default TenantAnnouncements;
