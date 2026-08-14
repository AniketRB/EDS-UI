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
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  School,
} from "lucide-react";
import { useMemo, useState } from "react";
import TenantErrorState from "../../components/TenantErrorState";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import {
  usePublishTenantEchoToSchool,
  useTenantEchoSchoolModeration,
} from "../hooks/useTenantEcho";
import {
  formatTenantEchoDate,
  getTenantEchoErrorMessage,
  getTenantEchoSchoolPublishNotice,
  normalizeTenantEchoPagination,
} from "../utils/tenantEcho.utils";

const DEFAULT_FILTERS = { page: 1, limit: 20 };

const TenantEchoSchoolApproval = ({ onNotice }) => {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const query = useTenantEchoSchoolModeration(filters, true);
  const mutation = usePublishTenantEchoToSchool();
  const items = useMemo(
    () => (Array.isArray(query.data?.items) ? query.data.items : []),
    [query.data?.items],
  );
  const pagination = normalizeTenantEchoPagination(
    query.data?.pagination,
    filters,
  );

  const publish = async (echoId) => {
    try {
      const result = await mutation.mutateAsync(echoId);
      onNotice(getTenantEchoSchoolPublishNotice(result));
    } catch {
      // Keep the item in place so the principal can retry safely.
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Class-approved Echoes</CardTitle>
            <CardDescription>
              Every Class Teacher-approved reflection is available here. Only a
              Principal or School Admin can promote one to the school wall.
            </CardDescription>
          </div>
          <Badge variant="outline">{pagination.total} awaiting review</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>School-wall approval was not saved</AlertTitle>
            <AlertDescription>
              {getTenantEchoErrorMessage(mutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}
        {query.isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-44 animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        ) : null}
        {query.isError ? (
          <TenantErrorState
            error={query.error}
            onRetry={query.refetch}
            title="School-wall approval queue could not be loaded"
          />
        ) : null}
        {!query.isLoading && !query.isError && !items.length ? (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <School className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
            <p className="font-medium">No class-approved Echoes are waiting</p>
            <p className="text-sm text-muted-foreground">
              New Class Teacher approvals will appear here before they can
              become school-wide.
            </p>
          </div>
        ) : null}
        {!query.isLoading && !query.isError ? (
          <div className="space-y-3">
            {items.map((echo) => (
              <article
                key={echo.id}
                className="space-y-4 rounded-lg border p-4"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="font-semibold">
                      <ActorIdentityLink actor={echo.student} tenantScoped />
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {echo.classSection?.displayName || "School class"} · Class
                      approved {formatTenantEchoDate(echo.moderatedAt)}
                    </p>
                  </div>
                  {echo.conductBonus > 0 ? (
                    <Badge>+{echo.conductBonus} points</Badge>
                  ) : null}
                </div>
                <p className="whitespace-pre-wrap rounded-md bg-muted/30 p-3 text-sm">
                  {echo.text}
                </p>
                {echo.remark ? (
                  <p className="rounded-md border p-3 text-sm">
                    <span className="font-medium">Class Teacher remark:</span>{" "}
                    {echo.remark.text}
                  </p>
                ) : null}
                <div className="flex justify-end border-t pt-4">
                  <Button
                    type="button"
                    size="sm"
                    className="gap-2"
                    disabled={mutation.isPending}
                    onClick={() => publish(echo.id)}
                  >
                    {mutation.isPending && mutation.variables === echo.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <School className="h-4 w-4" />
                    )}
                    Promote to school wall
                  </Button>
                </div>
              </article>
            ))}
          </div>
        ) : null}
        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages} ·{" "}
            {pagination.total} awaiting item
            {pagination.total === 1 ? "" : "s"}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={query.isFetching || !pagination.hasPrevious}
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
              disabled={query.isFetching || !pagination.hasNext}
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
  );
};

export default TenantEchoSchoolApproval;
