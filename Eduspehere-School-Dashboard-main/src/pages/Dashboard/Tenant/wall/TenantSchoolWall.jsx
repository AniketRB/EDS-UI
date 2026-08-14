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
  CheckCircle2,
  FileCheck2,
  Globe2,
  Images,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import { useTenantTeachingContext } from "../teacher/hooks/useTenantTeachingContext";
import { getTenantTeachingErrorMessage } from "../teacher/utils/tenantTeachingContext.utils";
import TenantWallConsents from "./components/TenantWallConsents";
import TenantWallOverdueScanDialog from "./components/TenantWallOverdueScanDialog";
import TenantWallPostForm from "./components/TenantWallPostForm";
import TenantWallPosts from "./components/TenantWallPosts";
import TenantWallPublicControls from "./components/TenantWallPublicControls";
import {
  canEnterTenantWall,
  getTenantWallClassTeacherClasses,
  getTenantWallMappedClasses,
  hasTenantWallAuthority,
  hasTenantWallScope,
  isTenantWallAdmin,
  isTenantWallTeacher,
} from "./utils/tenantWall.utils";

const TenantSchoolWallContent = ({ tenantContext }) => {
  const queryClient = useQueryClient();
  const teacher = isTenantWallTeacher(tenantContext);
  const admin = isTenantWallAdmin(tenantContext);
  const classWallEnabled = hasTenantWallScope(tenantContext, "CLASS");
  const schoolWallEnabled = hasTenantWallScope(tenantContext, "SCHOOL");
  const teachingQuery = useTenantTeachingContext(teacher);
  const [notice, setNotice] = useState(null);
  const mappedClasses = useMemo(
    () => getTenantWallMappedClasses(teachingQuery.data?.classes ?? []),
    [teachingQuery.data?.classes],
  );
  const classTeacherClasses = useMemo(
    () => getTenantWallClassTeacherClasses(teachingQuery.data?.classes ?? []),
    [teachingQuery.data?.classes],
  );

  useEffect(
    () => () => {
      queryClient.removeQueries({ queryKey: QUERY_KEYS.TENANT.WALL_POSTS });
      queryClient.removeQueries({ queryKey: QUERY_KEYS.TENANT.WALL_CONSENTS });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHING_CONTEXT,
      });
    },
    [queryClient],
  );

  if (
    teacher &&
    teachingQuery.isSuccess &&
    !canEnterTenantWall(tenantContext, mappedClasses, true)
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">
            Consent-backed publication
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Class &amp; School Walls
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            {teacher
              ? `Share thoughts and Media Vault images with your associated classes at ${tenantContext.school.name}.`
              : `Oversee Class Walls, promote suitable posts, manage consent, and control the School Wall for ${tenantContext.school.name}.`}
          </p>
        </div>
        {admin && schoolWallEnabled ? (
          <TenantWallOverdueScanDialog onCompleted={setNotice} />
        ) : null}
      </div>

      <Alert className="bg-muted/30">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>How School Wall publishing works</AlertTitle>
        <AlertDescription>
          Teacher posts appear on their Class Wall first. Administrators can
          also share them on the School Wall without removing the class post.
          Every featured student needs active consent, and withdrawing consent
          archives linked public posts immediately.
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
          <div className="h-64 animate-pulse rounded-lg bg-muted" />
          <div className="h-72 animate-pulse rounded-lg bg-muted" />
        </div>
      ) : null}
      {teacher && teachingQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Your class details could not be loaded</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>
              {getTenantTeachingErrorMessage(teachingQuery.error)} Submission,
              source selection, and student selection will be available once
              your class details reload.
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
        <Tabs defaultValue="posts" className="space-y-4">
          <WorkspaceTabsList>
            <WorkspaceTabsTrigger value="posts" className="gap-2">
              <Images className="h-4 w-4" /> Posts
            </WorkspaceTabsTrigger>
            {admin && schoolWallEnabled ? (
              <WorkspaceTabsTrigger value="consents" className="gap-2">
                <FileCheck2 className="h-4 w-4" /> Consent
              </WorkspaceTabsTrigger>
            ) : null}
            {admin && schoolWallEnabled ? (
              <WorkspaceTabsTrigger value="public-policy" className="gap-2">
                <Globe2 className="h-4 w-4" /> Public feed
              </WorkspaceTabsTrigger>
            ) : null}
          </WorkspaceTabsList>
          <TabsContent value="posts" className="space-y-4">
            {(admin && schoolWallEnabled) || (teacher && classWallEnabled) ? (
              <TenantWallPostForm
                tenantContext={tenantContext}
                mappedClasses={mappedClasses}
                classTeacherClasses={classTeacherClasses}
                onCompleted={setNotice}
              />
            ) : null}
            <TenantWallPosts
              tenantContext={tenantContext}
              admin={admin}
              onNotice={setNotice}
            />
          </TabsContent>
          {admin && schoolWallEnabled ? (
            <TabsContent value="consents">
              <TenantWallConsents onNotice={setNotice} />
            </TabsContent>
          ) : null}
          {admin && schoolWallEnabled ? (
            <TabsContent value="public-policy">
              <TenantWallPublicControls
                tenantContext={tenantContext}
                onNotice={setNotice}
              />
            </TabsContent>
          ) : null}
        </Tabs>
      ) : null}
    </div>
  );
};

const TenantSchoolWall = () => {
  const { tenantContext } = useOutletContext();
  if (!hasTenantWallAuthority(tenantContext)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantSchoolWallContent tenantContext={tenantContext} />;
};

export default TenantSchoolWall;
