/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import { QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ListFilter,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import { useTenantTeachingContext } from "../teacher/hooks/useTenantTeachingContext";
import { getTenantTeachingErrorMessage } from "../teacher/utils/tenantTeachingContext.utils";
import { hasTenantPermission } from "../utils/tenantContext.utils";
import TenantPlannerEventsPanel from "./components/TenantPlannerEventsPanel";
import TenantPlannerForm from "./components/TenantPlannerForm";
import TenantPlannerWeeklySchedule from "./components/TenantPlannerWeeklySchedule";
import { useTenantPlannerEvents } from "./hooks/useTenantPlanner";
import {
  getTenantPlannerFilterDefaults,
  normalizeTenantPlannerPagination,
} from "./utils/tenantPlanner.utils";

const initialFilters = () => ({
  page: 1,
  limit: 50,
  ...getTenantPlannerFilterDefaults(),
});

const TenantPlannerContent = ({ tenantContext }) => {
  const queryClient = useQueryClient();
  const [activeView, setActiveView] = useState("week");
  const [filters, setFilters] = useState(initialFilters);
  const [notice, setNotice] = useState(null);
  const teachingQuery = useTenantTeachingContext(true);
  const plannerQuery = useTenantPlannerEvents(filters);
  const classes = useMemo(
    () =>
      Array.isArray(teachingQuery.data?.classes)
        ? teachingQuery.data.classes
        : [],
    [teachingQuery.data?.classes],
  );
  const items = useMemo(
    () =>
      Array.isArray(plannerQuery.data?.items) ? plannerQuery.data.items : [],
    [plannerQuery.data?.items],
  );
  const pagination = normalizeTenantPlannerPagination(
    plannerQuery.data?.pagination,
    filters,
  );
  const defaults = getTenantPlannerFilterDefaults();
  const hasFilters =
    filters.from !== defaults.from ||
    filters.to !== defaults.to ||
    filters.eventType !== "ALL" ||
    Boolean(filters.classSectionId);

  useEffect(
    () => () => {
      queryClient.removeQueries({ queryKey: QUERY_KEYS.TENANT.PLANNER });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.PLANNER_TIMETABLE,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHING_CONTEXT,
      });
    },
    [queryClient],
  );

  if (
    plannerQuery.isError &&
    Number(plannerQuery.error?.response?.status ?? 0) === 403
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium text-primary">Teacher workspace</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Planner
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Review your week, add an event, or find scheduled events for{" "}
          {tenantContext.school.name}.
        </p>
      </div>

      {teachingQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Mapped classes unavailable</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>
              {getTenantTeachingErrorMessage(teachingQuery.error)} You may still
              schedule event types that do not require a student class.
            </p>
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

      <Tabs
        value={activeView}
        onValueChange={setActiveView}
        className="space-y-4"
      >
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="week" icon={<CalendarDays />}>
            My week
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="schedule" icon={<CalendarPlus />}>
            Schedule event
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="events" icon={<ListFilter />}>
            Scheduled events
          </WorkspaceTabsTrigger>
        </WorkspaceTabsList>

        <TabsContent
          forceMount
          value="week"
          className="mt-0 data-[state=inactive]:hidden"
        >
          <TenantPlannerWeeklySchedule />
        </TabsContent>

        <TabsContent
          forceMount
          value="schedule"
          className="mt-0 data-[state=inactive]:hidden"
        >
          <TenantPlannerForm
            classes={classes}
            classesLoading={teachingQuery.isLoading}
            onScheduled={(nextNotice) => {
              setNotice(nextNotice);
              setActiveView("events");
            }}
          />
        </TabsContent>

        <TabsContent
          forceMount
          value="events"
          className="mt-0 space-y-4 data-[state=inactive]:hidden"
        >
          {notice ? (
            <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>{notice.title}</AlertTitle>
              <AlertDescription>{notice.message}</AlertDescription>
            </Alert>
          ) : null}
          <TenantPlannerEventsPanel
            classes={classes}
            filters={filters}
            hasFilters={hasFilters}
            items={items}
            pagination={pagination}
            query={plannerQuery}
            onApplyFilters={(values) =>
              setFilters((current) => ({ ...current, ...values, page: 1 }))
            }
            onClearFilters={() => setFilters(initialFilters())}
            onPageChange={(page) =>
              setFilters((current) => ({ ...current, page }))
            }
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

const TenantPlanner = () => {
  const { tenantContext } = useOutletContext();
  if (
    tenantContext.user.kind !== "TEACHER" ||
    !hasTenantPermission(tenantContext, PERMISSIONS.MANAGE_TENANT_PLANNER)
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantPlannerContent tenantContext={tenantContext} />;
};

export default TenantPlanner;
