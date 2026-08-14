import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Archive, RefreshCw } from "lucide-react";
import { useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import SchoolErrorState from "../../components/SchoolErrorState";
import ConfigurationSkeleton from "./components/ConfigurationSkeleton";
import ConfigurationWorkspace from "./components/ConfigurationWorkspace";
import { useSchoolConfiguration } from "./hooks/useSchoolConfiguration";
import { splitConfigurationValues } from "./utils/configuration.utils";

const SchoolConfiguration = () => {
  const { school: workspaceSchool, schoolId } = useOutletContext();
  const query = useSchoolConfiguration(schoolId);
  const configuration = query.data;
  const splitValues = useMemo(
    () => splitConfigurationValues(configuration?.values ?? []),
    [configuration?.values],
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
  const readOnly =
    configuration.school.status === "ARCHIVED" ||
    workspaceSchool.status === "ARCHIVED";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">School configuration</h2>
          <p className="text-sm text-muted-foreground">
            Edit typed, tenant-specific policy values and review feature launch
            gates for {workspaceSchool.name}.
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

      {readOnly ? (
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
          schoolId={schoolId}
          splitValues={splitValues}
          features={features}
          readOnly={readOnly}
          readiness={configuration.readiness}
        />
      )}
    </div>
  );
};

export default SchoolConfiguration;
