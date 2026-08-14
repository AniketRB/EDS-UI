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
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  EyeOff,
  ListChecks,
  LockKeyhole,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import { useTenantTeachingContext } from "../teacher/hooks/useTenantTeachingContext";
import { getTenantTeachingErrorMessage } from "../teacher/utils/tenantTeachingContext.utils";
import TenantSparkFallbackScanDialog from "./components/TenantSparkFallbackScanDialog";
import TenantSparkLibrary from "./components/TenantSparkLibrary";
import TenantSparkModeration from "./components/TenantSparkModeration";
import TenantSparkPrompts from "./components/TenantSparkPrompts";
import TenantSparkWallSelection from "./components/TenantSparkWallSelection";
import { useTenantSparkAudienceClasses } from "./hooks/useTenantSpark";
import {
  canAuthorTenantSparkPrompt,
  canEnterTenantSpark,
  canModerateTenantSpark,
  canScanTenantSparkFallbacks,
  canSelectTenantSparkWall,
  getTenantSparkClassTeacherClasses,
  getTenantSparkMappedClasses,
  hasTenantSparkAuthority,
  isTenantSparkAdmin,
  isTenantSparkTeacher,
} from "./utils/tenantSpark.utils";

const TenantSparkContent = ({ tenantContext }) => {
  const queryClient = useQueryClient();
  const teacher = isTenantSparkTeacher(tenantContext);
  const admin = isTenantSparkAdmin(tenantContext);
  const teachingQuery = useTenantTeachingContext(teacher);
  const [notice, setNotice] = useState(null);
  const mappedClasses = useMemo(
    () => getTenantSparkMappedClasses(teachingQuery.data?.classes ?? []),
    [teachingQuery.data?.classes],
  );
  const classTeacherClasses = useMemo(
    () => getTenantSparkClassTeacherClasses(teachingQuery.data?.classes ?? []),
    [teachingQuery.data?.classes],
  );
  const audienceClassesQuery = useTenantSparkAudienceClasses(admin);
  const audienceClasses = admin
    ? (audienceClassesQuery.data ?? [])
    : mappedClasses;
  const canAuthor = canAuthorTenantSparkPrompt(tenantContext, mappedClasses);
  const canModerate = canModerateTenantSpark(tenantContext, mappedClasses);
  const canSelect = canSelectTenantSparkWall(
    tenantContext,
    classTeacherClasses,
  );
  const canScan = canScanTenantSparkFallbacks(tenantContext);
  const perClassEnabled = tenantContext.features?.some(
    (feature) => feature.key === "spark.perClass" && feature.enabled === true,
  );

  useEffect(
    () => () => {
      queryClient.removeQueries({ queryKey: QUERY_KEYS.TENANT.SPARK_PROMPTS });
      queryClient.removeQueries({ queryKey: QUERY_KEYS.TENANT.SPARK_LIBRARY });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_MODERATION,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_WALL_SELECTION,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHING_CONTEXT,
      });
    },
    [queryClient],
  );

  if (
    teacher &&
    teachingQuery.isSuccess &&
    !canEnterTenantSpark(tenantContext, mappedClasses, true)
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">
            Short-form reflection
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Spark staff workspace
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            {teacher
              ? `Schedule and review Spark activity only within your current teaching mappings at ${tenantContext.school.name}.`
              : `Schedule the school-wide fallback and monitor delayed selection coverage for ${tenantContext.school.name}.`}
          </p>
        </div>
        {canScan ? (
          <TenantSparkFallbackScanDialog onCompleted={setNotice} />
        ) : null}
      </div>

      <Alert className="bg-muted/30">
        <EyeOff className="h-4 w-4" />
        <AlertTitle>What each role can do</AlertTitle>
        <AlertDescription>
          Subject Teachers can nominate responses. Class Teachers can review
          responses and make the weekly selection without seeing student names.
          Administrators manage prompts and check overdue groups, but cannot
          review responses. Responses cannot be edited, deleted, or scored.
        </AlertDescription>
      </Alert>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      {teacher && teachingQuery.isLoading ? (
        <div className="space-y-3">
          <div className="h-56 animate-pulse rounded-lg bg-muted" />
          <div className="h-72 animate-pulse rounded-lg bg-muted" />
        </div>
      ) : null}
      {teacher && teachingQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Your class details could not be loaded</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>
              {getTenantTeachingErrorMessage(teachingQuery.error)} Spark
              prompts, review, and weekly selection will be available once your
              class details reload.
            </p>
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

      {admin || (teacher && teachingQuery.isSuccess) ? (
        <Tabs defaultValue="prompts" className="space-y-4">
          <WorkspaceTabsList>
            {canAuthor ? (
              <WorkspaceTabsTrigger value="library" className="gap-2">
                <BookOpen className="h-4 w-4" /> Library
              </WorkspaceTabsTrigger>
            ) : null}
            <WorkspaceTabsTrigger value="prompts" className="gap-2">
              <Sparkles className="h-4 w-4" /> Prompts
            </WorkspaceTabsTrigger>
            {canModerate ? (
              <WorkspaceTabsTrigger value="moderation" className="gap-2">
                <ListChecks className="h-4 w-4" /> Review
              </WorkspaceTabsTrigger>
            ) : null}
            {canSelect ? (
              <WorkspaceTabsTrigger value="selection" className="gap-2">
                <LockKeyhole className="h-4 w-4" /> Weekly selection
              </WorkspaceTabsTrigger>
            ) : null}
          </WorkspaceTabsList>

          {canAuthor ? (
            <TabsContent value="library">
              <TenantSparkLibrary
                teacher={teacher}
                classes={audienceClasses}
                perClassEnabled={perClassEnabled}
                onNotice={setNotice}
              />
            </TabsContent>
          ) : null}
          <TabsContent value="prompts">
            <TenantSparkPrompts
              teacher={teacher}
              perClassEnabled={perClassEnabled}
              mappedClasses={mappedClasses}
              audienceClasses={audienceClasses}
              canAuthor={canAuthor}
              onNotice={setNotice}
            />
          </TabsContent>
          {canModerate ? (
            <TabsContent value="moderation">
              <TenantSparkModeration
                classes={mappedClasses}
                onNotice={setNotice}
              />
            </TabsContent>
          ) : null}
          {canSelect ? (
            <TabsContent value="selection">
              <TenantSparkWallSelection
                classes={classTeacherClasses}
                onNotice={setNotice}
              />
            </TabsContent>
          ) : null}
        </Tabs>
      ) : null}
    </div>
  );
};

const TenantSpark = () => {
  const { tenantContext } = useOutletContext();
  if (!hasTenantSparkAuthority(tenantContext)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantSparkContent tenantContext={tenantContext} />;
};

export default TenantSpark;
