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
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  ShieldCheck,
  PlusCircle,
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
import {
  getTenantTeachingClassLabel,
  getTenantTeachingErrorMessage,
} from "../teacher/utils/tenantTeachingContext.utils";
import TenantQuizList from "./components/TenantQuizList";
import { useTenantQuizzes } from "./hooks/useTenantQuizzes";
import {
  canAccessTenantQuizzes,
  normalizeTenantQuizPagination,
  tenantQuizLifecycleLabels,
} from "./utils/tenantQuizzes.utils";

const DEFAULT_FILTERS = {
  page: 1,
  limit: 20,
  status: "ALL",
  classSectionId: "",
};

const TenantQuizzesContent = ({ tenantContext }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [notice] = useState(location.state?.notice ?? null);
  const teachingQuery = useTenantTeachingContext(true);
  const quizzesQuery = useTenantQuizzes(filters);
  const classes = useMemo(
    () =>
      Array.isArray(teachingQuery.data?.classes)
        ? teachingQuery.data.classes
        : [],
    [teachingQuery.data?.classes],
  );
  const quizzes = useMemo(
    () =>
      Array.isArray(quizzesQuery.data?.items) ? quizzesQuery.data.items : [],
    [quizzesQuery.data?.items],
  );
  const pagination = normalizeTenantQuizPagination(
    quizzesQuery.data?.pagination,
    filters,
  );
  const hasFilters =
    filters.status !== "ALL" || Boolean(filters.classSectionId);

  useEffect(
    () => () => {
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHER_QUIZZES,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHER_QUIZ_ANALYTICS_ROOT,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHING_CONTEXT,
      });
    },
    [queryClient],
  );

  useEffect(() => {
    if (!location.state?.notice) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  if (
    quizzesQuery.isError &&
    Number(quizzesQuery.error?.response?.status ?? 0) === 403
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Teacher workspace</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Quizzes
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Build locked auto-scoreable checks for your live mappings at{" "}
            {tenantContext.school.name}, monitor participation, and inspect
            question-level errors.
          </p>
        </div>
        <Button
          type="button"
          className="gap-2"
          disabled={
            teachingQuery.isLoading || teachingQuery.isError || !classes.length
          }
          onClick={() => navigate(routes.TENANT.routes.quizBuilder.path)}
        >
          <PlusCircle className="h-4 w-4" /> New quiz
        </Button>
      </div>

      <Alert className="bg-muted/30">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Answers stay hidden until release</AlertTitle>
        <AlertDescription>
          Students cannot see correct answers, explanations, or question results
          before the release time. You can publish only to classes and subjects
          you currently teach.
        </AlertDescription>
      </Alert>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      {teachingQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Teaching mappings could not be loaded</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{getTenantTeachingErrorMessage(teachingQuery.error)}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => teachingQuery.refetch()}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" /> My mapped quizzes
              </CardTitle>
              <CardDescription>
                Lifecycle state is derived from the server clock. Archived
                records remain available as history.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">{pagination.total} total</Badge>
              {quizzesQuery.isFetching && !quizzesQuery.isLoading ? (
                <Badge variant="secondary" className="gap-1">
                  <RefreshCw className="h-3 w-3 animate-spin" /> Refreshing
                </Badge>
              ) : null}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2">
            <Select
              value={filters.status}
              disabled={quizzesQuery.isFetching}
              onValueChange={(status) =>
                setFilters((current) => ({ ...current, status, page: 1 }))
              }
            >
              <SelectTrigger aria-label="Filter quizzes by lifecycle">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All lifecycle states</SelectItem>
                {Object.entries(tenantQuizLifecycleLabels).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
            <Select
              value={filters.classSectionId || "ALL"}
              disabled={quizzesQuery.isFetching || teachingQuery.isLoading}
              onValueChange={(value) =>
                setFilters((current) => ({
                  ...current,
                  classSectionId: value === "ALL" ? "" : value,
                  page: 1,
                }))
              }
            >
              <SelectTrigger aria-label="Filter quizzes by mapped class">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All mapped classes</SelectItem>
                {classes.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {getTenantTeachingClassLabel(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {quizzesQuery.isLoading ? (
            <div
              className="grid gap-4 xl:grid-cols-2"
              aria-label="Loading quizzes"
            >
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-64 animate-pulse rounded-lg bg-muted"
                />
              ))}
            </div>
          ) : null}
          {quizzesQuery.isError ? (
            <TenantErrorState
              error={quizzesQuery.error}
              onRetry={quizzesQuery.refetch}
              title="Quizzes could not be loaded"
            />
          ) : null}
          {!quizzesQuery.isLoading && !quizzesQuery.isError ? (
            <TenantQuizList
              items={quizzes}
              hasFilters={hasFilters}
              onOpen={(quiz) =>
                navigate(routes.TENANT.routes.quizDetail.getPath(quiz.id))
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
                disabled={quizzesQuery.isFetching || !pagination.hasPrevious}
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
                disabled={quizzesQuery.isFetching || !pagination.hasNext}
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
    </div>
  );
};

const TenantQuizzes = () => {
  const { tenantContext } = useOutletContext();
  if (!canAccessTenantQuizzes(tenantContext)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantQuizzesContent tenantContext={tenantContext} />;
};

export default TenantQuizzes;
