/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  RefreshCw,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useOutletContext,
} from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import { useTenantTeachingContext } from "../teacher/hooks/useTenantTeachingContext";
import { getTenantTeachingErrorMessage } from "../teacher/utils/tenantTeachingContext.utils";
import { hasTenantPermission } from "../utils/tenantContext.utils";
import TenantResourceActionDialog from "./components/TenantResourceActionDialog";
import TenantResourceList from "./components/TenantResourceList";
import { useTenantResources } from "./hooks/useTenantResources";
import {
  normalizeTenantResourcePagination,
  tenantResourceTypeLabels,
} from "./utils/tenantResources.utils";

const DEFAULT_FILTERS = { page: 1, limit: 20, type: "ALL", state: "ACTIVE" };

const TenantResourcesContent = ({ tenantContext }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [notice, setNotice] = useState(location.state?.notice ?? null);
  const [pendingAction, setPendingAction] = useState(null);
  const teachingQuery = useTenantTeachingContext(true);
  const resourcesQuery = useTenantResources(filters);
  const classes = useMemo(
    () =>
      Array.isArray(teachingQuery.data?.classes)
        ? teachingQuery.data.classes
        : [],
    [teachingQuery.data?.classes],
  );
  const resources = useMemo(
    () =>
      Array.isArray(resourcesQuery.data?.items)
        ? resourcesQuery.data.items
        : [],
    [resourcesQuery.data?.items],
  );
  const pagination = normalizeTenantResourcePagination(
    resourcesQuery.data?.pagination,
    filters,
  );
  const hasFilters = filters.type !== "ALL" || filters.state !== "ACTIVE";

  useEffect(
    () => () => {
      queryClient.removeQueries({ queryKey: QUERY_KEYS.TENANT.RESOURCES });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHING_CONTEXT,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHING_CLASS_STUDENTS_ROOT,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.HOMEWORK_SUBMISSIONS_ROOT,
      });
    },
    [queryClient],
  );

  useEffect(() => {
    if (!location.state?.notice) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  if (
    resourcesQuery.isError &&
    Number(resourcesQuery.error?.response?.status ?? 0) === 403
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Teacher workspace</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Learning activities
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Publish assignments, reflections, opinions, observations, polls,
            surveys, and supporting material to your live teaching mappings at{" "}
            {tenantContext.school.name}. Track responses and preserve archived
            history.
          </p>
        </div>
        <Button
          type="button"
          className="gap-2"
          disabled={
            teachingQuery.isLoading || teachingQuery.isError || !classes.length
          }
          onClick={() => navigate(routes.TENANT.routes.resourceBuilder.path)}
        >
          <PlusCircle className="h-4 w-4" /> New activity
        </Button>
      </div>

      <Alert className="bg-muted/30">
        <BookOpenCheck className="h-4 w-4" />
        <AlertTitle>Who receives a learning activity</AlertTitle>
        <AlertDescription>
          You can send activities only to your current classes and students.
          Published activities can be archived, but not deleted. A reminder is
          sent only to students who still need to respond.
        </AlertDescription>
      </Alert>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      {teachingQuery.isLoading ? (
        <div className="h-20 animate-pulse rounded-lg bg-muted" />
      ) : null}
      {teachingQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Teaching assignments could not be loaded</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{getTenantTeachingErrorMessage(teachingQuery.error)}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => teachingQuery.refetch()}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {!teachingQuery.isLoading && !teachingQuery.isError && !classes.length ? (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>No active teaching mappings</AlertTitle>
          <AlertDescription>
            Activity publishing is disabled until an administrator maps this
            teacher to an active class or subject. Existing owned history
            remains readable below.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>Published learning activities</CardTitle>
              <CardDescription>
                {pagination.total}{" "}
                {pagination.total === 1
                  ? "learning activity"
                  : "learning activities"}{" "}
                in this filtered view.
              </CardDescription>
            </div>
            {resourcesQuery.isFetching && !resourcesQuery.isLoading ? (
              <Badge variant="secondary" className="gap-1">
                <RefreshCw className="h-3 w-3 animate-spin" /> Refreshing
              </Badge>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                className="text-sm font-medium"
                htmlFor="resource-type-filter"
              >
                Type
              </label>
              <Select
                value={filters.type}
                disabled={resourcesQuery.isFetching}
                onValueChange={(type) =>
                  setFilters((current) => ({ ...current, page: 1, type }))
                }
              >
                <SelectTrigger id="resource-type-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All types</SelectItem>
                  {Object.entries(tenantResourceTypeLabels).map(
                    ([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label
                className="text-sm font-medium"
                htmlFor="resource-state-filter"
              >
                Lifecycle
              </label>
              <Select
                value={filters.state}
                disabled={resourcesQuery.isFetching}
                onValueChange={(state) =>
                  setFilters((current) => ({ ...current, page: 1, state }))
                }
              >
                <SelectTrigger id="resource-state-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                  <SelectItem value="ALL">All history</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {resourcesQuery.isLoading ? (
            <div className="grid gap-4 xl:grid-cols-2">
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-64 animate-pulse rounded-lg bg-muted"
                />
              ))}
            </div>
          ) : null}
          {resourcesQuery.isError ? (
            <TenantErrorState
              error={resourcesQuery.error}
              onRetry={resourcesQuery.refetch}
              title="Learning activities could not be loaded"
            />
          ) : null}
          {!resourcesQuery.isLoading && !resourcesQuery.isError ? (
            <TenantResourceList
              items={resources}
              hasFilters={hasFilters}
              onHomework={(resource) =>
                navigate(
                  routes.TENANT.routes.resourceResponses.getPath(resource.id),
                  {
                    state: {
                      returnTo: `${location.pathname}${location.search}`,
                    },
                  },
                )
              }
              onAction={(resource, action) =>
                setPendingAction({ resource, action })
              }
            />
          ) : null}
          <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={resourcesQuery.isFetching || !pagination.hasPrevious}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: Math.max(1, current.page - 1),
                  }))
                }
              >
                <ChevronLeft className="mr-1 h-4 w-4" /> Previous
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={resourcesQuery.isFetching || !pagination.hasNext}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page + 1,
                  }))
                }
              >
                Next <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <TenantResourceActionDialog
        resource={pendingAction?.resource || null}
        action={pendingAction?.action || null}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        onCompleted={(nextNotice) => {
          setNotice(nextNotice);
          setPendingAction(null);
        }}
      />
    </div>
  );
};

const TenantResources = () => {
  const { tenantContext } = useOutletContext();
  if (
    tenantContext.user.kind !== "TEACHER" ||
    !hasTenantPermission(tenantContext, PERMISSIONS.MANAGE_TENANT_RESOURCES)
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantResourcesContent tenantContext={tenantContext} />;
};

export default TenantResources;
