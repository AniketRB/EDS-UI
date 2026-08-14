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
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import { QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/app.constants";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ClockAlert,
  MessageCircleHeart,
  RefreshCw,
  School,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import { useTenantTeachingContext } from "../teacher/hooks/useTenantTeachingContext";
import { getTenantTeachingErrorMessage } from "../teacher/utils/tenantTeachingContext.utils";
import TenantEchoFeed from "./components/TenantEchoFeed";
import TenantEchoClassFeed from "./components/TenantEchoClassFeed";
import TenantEchoModeration from "./components/TenantEchoModeration";
import TenantEchoModerationDialog from "./components/TenantEchoModerationDialog";
import TenantEchoOverdueScanDialog from "./components/TenantEchoOverdueScanDialog";
import TenantEchoSchoolApproval from "./components/TenantEchoSchoolApproval";
import { useTenantEchoFeed } from "./hooks/useTenantEcho";
import {
  canAccessTenantEcho,
  canApproveTenantEchoForSchool,
  canPromoteTenantEchoToClassWall,
  canScanTenantEchoOverdue,
  getTenantEchoClassTeacherClasses,
  isTenantEchoTeacher,
  normalizeTenantEchoPagination,
} from "./utils/tenantEcho.utils";

const DEFAULT_FEED_FILTERS = { page: 1, limit: 20 };

const TenantEchoContent = ({ tenantContext }) => {
  const queryClient = useQueryClient();
  const teacher = isTenantEchoTeacher(tenantContext);
  const adminOversight = canScanTenantEchoOverdue(tenantContext);
  const schoolApprover = canApproveTenantEchoForSchool(tenantContext);
  const classWallPromotionEnabled =
    canPromoteTenantEchoToClassWall(tenantContext);
  const [feedFilters, setFeedFilters] = useState(DEFAULT_FEED_FILTERS);
  const [notice, setNotice] = useState(null);
  const [pendingModeration, setPendingModeration] = useState(null);
  const feedQuery = useTenantEchoFeed(feedFilters);
  const teachingQuery = useTenantTeachingContext(teacher);
  const feedItems = useMemo(
    () => (Array.isArray(feedQuery.data?.items) ? feedQuery.data.items : []),
    [feedQuery.data?.items],
  );
  const classTeacherClasses = useMemo(
    () => getTenantEchoClassTeacherClasses(teachingQuery.data?.classes ?? []),
    [teachingQuery.data?.classes],
  );
  const associatedClasses = useMemo(
    () =>
      Array.isArray(teachingQuery.data?.classes)
        ? teachingQuery.data.classes
        : [],
    [teachingQuery.data?.classes],
  );
  const canModerateClasses = teacher && classTeacherClasses.length > 0;
  const pagination = normalizeTenantEchoPagination(
    feedQuery.data?.pagination,
    feedFilters,
  );

  useEffect(
    () => () => {
      queryClient.removeQueries({ queryKey: QUERY_KEYS.TENANT.ECHO_FEED });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.ECHO_MODERATION,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.ECHO_CLASS_FEED,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.ECHO_SCHOOL_MODERATION,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHING_CONTEXT,
      });
    },
    [queryClient],
  );

  if (
    feedQuery.isError &&
    Number(feedQuery.error?.response?.status ?? 0) === 403
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Named reflection</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Echo
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Read approved reflections across {tenantContext.school.name}
            {teacher
              ? " on your associated class walls and the school-leader-approved school wall."
              : schoolApprover
                ? " and approve class Echoes before they reach the school wall."
                : " with read-only school oversight."}
          </p>
        </div>
        {adminOversight ? (
          <TenantEchoOverdueScanDialog onCompleted={setNotice} />
        ) : null}
      </div>

      <Alert className="bg-muted/30">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Who can see an Echo</AlertTitle>
        <AlertDescription>
          Class Teacher approval publishes only to the class wall. Principal
          approval is required before an Echo appears on the school wall.
        </AlertDescription>
      </Alert>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      <Tabs defaultValue="feed" className="space-y-4">
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="feed" icon={<MessageCircleHeart />}>
            School wall
          </WorkspaceTabsTrigger>
          {teacher ? (
            <WorkspaceTabsTrigger value="class-feed" icon={<School />}>
              Class wall
            </WorkspaceTabsTrigger>
          ) : null}
          {canModerateClasses ? (
            <WorkspaceTabsTrigger value="moderation" icon={<ShieldCheck />}>
              Moderation
            </WorkspaceTabsTrigger>
          ) : null}
          {schoolApprover ? (
            <WorkspaceTabsTrigger value="school-approval" icon={<School />}>
              School approval
            </WorkspaceTabsTrigger>
          ) : null}
          {adminOversight ? (
            <WorkspaceTabsTrigger value="oversight" icon={<ClockAlert />}>
              Overdue oversight
            </WorkspaceTabsTrigger>
          ) : null}
        </WorkspaceTabsList>

        <TabsContent value="feed">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle>Approved school-wide reflections</CardTitle>
                  <CardDescription>
                    Only Echoes with a recorded Principal or School Admin
                    approval are visible on this school wall.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{pagination.total} published</Badge>
                  {feedQuery.isFetching && !feedQuery.isLoading ? (
                    <Badge variant="secondary" className="gap-1">
                      <RefreshCw className="h-3 w-3 animate-spin" /> Refreshing
                    </Badge>
                  ) : null}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {feedQuery.isLoading ? (
                <div className="grid gap-4 xl:grid-cols-2">
                  {[0, 1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="h-56 animate-pulse rounded-lg bg-muted"
                    />
                  ))}
                </div>
              ) : null}
              {feedQuery.isError ? (
                <TenantErrorState
                  error={feedQuery.error}
                  onRetry={feedQuery.refetch}
                  title="School Echo feed could not be loaded"
                />
              ) : null}
              {!feedQuery.isLoading && !feedQuery.isError ? (
                <TenantEchoFeed
                  items={feedItems}
                  pagination={pagination}
                  disabled={feedQuery.isFetching}
                  onPageChange={(page) =>
                    setFeedFilters((current) => ({ ...current, page }))
                  }
                />
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        {teacher ? (
          <TabsContent value="class-feed">
            <TenantEchoClassFeed classes={associatedClasses} />
          </TabsContent>
        ) : null}

        {canModerateClasses ? (
          <TabsContent value="moderation" className="space-y-4">
            {teachingQuery.isError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Class assignment filters unavailable</AlertTitle>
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
            <TenantEchoModeration
              classes={classTeacherClasses}
              allowPromotion={classWallPromotionEnabled}
              teachingError={teachingQuery.error}
              onModerate={(echo, action) =>
                setPendingModeration({ echo, action })
              }
            />
          </TabsContent>
        ) : null}

        {schoolApprover ? (
          <TabsContent value="school-approval">
            <TenantEchoSchoolApproval onNotice={setNotice} />
          </TabsContent>
        ) : null}

        {adminOversight ? (
          <TabsContent value="oversight">
            <Card>
              <CardHeader>
                <CardTitle>Overdue moderation oversight</CardTitle>
                <CardDescription>
                  Principal and School Admin oversight is metadata-only. Student
                  reflection text remains with the assigned Class Teacher queue.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert>
                  <ClockAlert className="h-4 w-4" />
                  <AlertTitle>Reviews are due within 48 hours</AlertTitle>
                  <AlertDescription>
                    This check alerts administrators about overdue reviews
                    without showing the student&apos;s reflection. Running it
                    again will not create duplicate alerts.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}
      </Tabs>

      <TenantEchoModerationDialog
        echo={pendingModeration?.echo || null}
        action={pendingModeration?.action || null}
        onOpenChange={(open) => {
          if (!open) setPendingModeration(null);
        }}
        onCompleted={(nextNotice) => {
          setNotice(nextNotice);
          setPendingModeration(null);
        }}
      />
    </div>
  );
};

const TenantEcho = () => {
  const { tenantContext } = useOutletContext();
  if (!canAccessTenantEcho(tenantContext)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantEchoContent tenantContext={tenantContext} />;
};

export default TenantEcho;
