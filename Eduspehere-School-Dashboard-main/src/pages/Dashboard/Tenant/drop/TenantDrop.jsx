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
import { useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useOutletContext,
} from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import TenantDropFilters from "./components/TenantDropFilters";
import TenantDropPagination from "./components/TenantDropPagination";
import TenantDropSkeleton from "./components/TenantDropSkeleton";
import TenantDropTable from "./components/TenantDropTable";
import { useTenantDropSubmissions } from "./hooks/useTenantDrop";
import {
  canManageTenantDrop,
  normalizeTenantDropPagination,
} from "./utils/tenantDrop.utils";

const DEFAULT_FILTERS = {
  page: 1,
  limit: 20,
  status: "ALL",
  categorySlug: "",
};

const TenantDropContent = ({ tenantContext }) => {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [filterDraft, setFilterDraft] = useState({
    status: "ALL",
    categorySlug: "",
  });
  const navigate = useNavigate();
  const location = useLocation();
  const query = useTenantDropSubmissions(filters);
  const submissions = useMemo(
    () => (Array.isArray(query.data?.items) ? query.data.items : []),
    [query.data?.items],
  );
  const pagination = normalizeTenantDropPagination(
    query.data?.pagination,
    filters,
  );
  const hasFilters = filters.status !== "ALL" || Boolean(filters.categorySlug);
  const knownCategories = useMemo(() => {
    const categories = new Map();
    submissions.forEach((submission) => {
      if (submission.category?.slug) {
        categories.set(submission.category.slug, submission.category);
      }
    });
    return [...categories.values()];
  }, [submissions]);

  useEffect(
    () => () => {
      // Protected source text must not remain cached after leaving this page.
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.DROP_SUBMISSIONS,
      });
    },
    [queryClient],
  );

  if (query.isError && query.error?.response?.status === 403) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  const applyFilters = () => {
    setFilters((current) => ({
      ...current,
      page: 1,
      status: filterDraft.status,
      categorySlug: filterDraft.categorySlug.trim(),
    }));
  };

  const clearFilters = () => {
    setFilterDraft({ status: "ALL", categorySlug: "" });
    setFilters(DEFAULT_FILTERS);
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium text-primary">
          Confidential administration
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          The Drop
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review anonymous submissions for {tenantContext.school.name} and
          record audited outcomes without exposing the source.
        </p>
      </div>

      <Alert className="border-sky-200 bg-sky-50 text-sky-950">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Anonymous messages stay private</AlertTitle>
        <AlertDescription>
          Source messages appear only after opening a private review. Internal
          notes remain private; only an addressed accountability note can become
          public.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Submissions</CardTitle>
            <CardDescription>
              {pagination.total} confidential{" "}
              {pagination.total === 1 ? "record" : "records"}
            </CardDescription>
          </div>
          <TenantDropFilters
            categorySlug={filterDraft.categorySlug}
            status={filterDraft.status}
            knownCategories={knownCategories}
            onCategoryChange={(categorySlug) =>
              setFilterDraft((current) => ({ ...current, categorySlug }))
            }
            onStatusChange={(status) =>
              setFilterDraft((current) => ({ ...current, status }))
            }
            onSubmit={applyFilters}
            onClear={clearFilters}
            canClear={
              hasFilters ||
              filterDraft.status !== "ALL" ||
              Boolean(filterDraft.categorySlug)
            }
            isFetching={query.isFetching && !query.isLoading}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          {query.isLoading ? <TenantDropSkeleton /> : null}
          {query.isError ? (
            <TenantErrorState
              error={query.error}
              onRetry={query.refetch}
              title="Drop submissions could not be loaded"
            />
          ) : null}
          {!query.isLoading && !query.isError ? (
            <>
              <TenantDropTable
                submissions={submissions}
                hasFilters={hasFilters}
                onReview={(submission) =>
                  navigate(
                    routes.TENANT.routes.dropDetail.getPath(submission.id),
                    {
                      state: {
                        returnTo: `${location.pathname}${location.search}`,
                      },
                    },
                  )
                }
              />
              <TenantDropPagination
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

const TenantDrop = () => {
  const { tenantContext } = useOutletContext();
  if (!canManageTenantDrop(tenantContext)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantDropContent tenantContext={tenantContext} />;
};

export default TenantDrop;
