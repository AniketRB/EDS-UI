/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import SchoolErrorState from "@/pages/Dashboard/SystemAdmin/Schools/components/SchoolErrorState";
import ConfigurationSkeleton from "@/pages/Dashboard/SystemAdmin/Schools/workspace/configuration/components/ConfigurationSkeleton";
import ConfigurationWorkspace from "@/pages/Dashboard/SystemAdmin/Schools/workspace/configuration/components/ConfigurationWorkspace";
import { useSchoolConfiguration } from "@/pages/Dashboard/SystemAdmin/Schools/workspace/configuration/hooks/useSchoolConfiguration";
import { splitConfigurationValues } from "@/pages/Dashboard/SystemAdmin/Schools/workspace/configuration/utils/configuration.utils";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { Archive, Eye, LockKeyhole, RefreshCw } from "lucide-react";
import { useMemo } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import { hasTenantPermission } from "../utils/tenantContext.utils";

const TenantConfigurationContent = ({ tenantContext }) => {
  const query = useSchoolConfiguration(undefined, { tenantMode: true });
  const configuration = query.data;
  const splitValues = useMemo(
    () => splitConfigurationValues(configuration?.values ?? []),
    [configuration?.values],
  );
  const canManage = hasTenantPermission(
    tenantContext,
    PERMISSIONS.MANAGE_TENANT_CONFIGURATION,
  );

  if (query.isLoading) return <ConfigurationSkeleton />;
  if (query.isError) {
    return (
      <SchoolErrorState
        error={query.error}
        onRetry={query.refetch}
        title="School configuration could not be loaded"
      />
    );
  }
  if (!configuration?.school) {
    return (
      <SchoolErrorState
        error={
          new Error(
            "The configuration response did not include school metadata.",
          )
        }
        onRetry={query.refetch}
        title="School configuration is unavailable"
      />
    );
  }

  const values = configuration.values ?? [];
  const features = configuration.features ?? [];
  const archived = configuration.school.status === "ARCHIVED";
  const readOnly = archived || !canManage;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">
            Typed tenant policy
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            School configuration
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review backend-defined policy values and launch gates for{" "}
            {tenantContext.school.name}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{values.length} values</Badge>
          <Badge variant="outline">{features.length} features</Badge>
          <Badge variant="secondary">
            {configuration.readiness?.currentClassCount ?? 0} current classes
          </Badge>
          <Badge variant="secondary">
            {configuration.readiness?.curricularClassCount ?? 0} curricula
          </Badge>
          {query.isFetching ? (
            <Badge variant="secondary" className="gap-1">
              <RefreshCw className="h-3 w-3 animate-spin" /> Refreshing
            </Badge>
          ) : null}
        </div>
      </div>

      <Alert className="bg-muted/30">
        <LockKeyhole className="h-4 w-4" />
        <AlertTitle>Private values stay hidden</AlertTitle>
        <AlertDescription>
          Saved passwords, keys, and other private values are never shown on
          this page. You can replace a value without revealing the current one.
        </AlertDescription>
      </Alert>
      {!canManage ? (
        <Alert>
          <Eye className="h-4 w-4" />
          <AlertTitle>Read-only configuration</AlertTitle>
          <AlertDescription>
            Your permissions allow configuration viewing but not changes.
          </AlertDescription>
        </Alert>
      ) : null}
      {archived ? (
        <Alert>
          <Archive className="h-4 w-4" />
          <AlertTitle>Archived school is read-only</AlertTitle>
          <AlertDescription>
            You can still view these settings, but they cannot be changed while
            the school is archived.
          </AlertDescription>
        </Alert>
      ) : null}

      {!values.length ? (
        <Alert variant="destructive">
          <AlertTitle>Settings could not be displayed</AlertTitle>
          <AlertDescription>
            The information needed to build this settings page is missing. Try
            refreshing the page.
          </AlertDescription>
        </Alert>
      ) : (
        <ConfigurationWorkspace
          tenantMode
          splitValues={splitValues}
          features={features}
          readOnly={readOnly}
          readiness={configuration.readiness}
        />
      )}
    </div>
  );
};

const TenantConfiguration = () => {
  const { tenantContext } = useOutletContext();
  if (
    !hasTenantPermission(tenantContext, PERMISSIONS.VIEW_TENANT_CONFIGURATION)
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantConfigurationContent tenantContext={tenantContext} />;
};

export default TenantConfiguration;
