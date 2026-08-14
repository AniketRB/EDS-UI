import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { routes } from "@/utils/app.constants";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useOutletContext, useParams } from "react-router-dom";
import { formatTenantGrowthDate } from "../growth/utils/tenantGrowth.utils";
import ActorIdentityLink from "../components/ActorIdentityLink";
import AnomalyDetail from "./components/AnomalyDetail";
import AnomalyFilters from "./components/AnomalyFilters";
import { useTenantAnomalies } from "./hooks/useTenantAnomalies";
import {
  canViewTenantAnomalies,
  getTenantAnomalyErrorMessage,
} from "./utils/tenantAnomalies.utils";

const subjectLabel = (anomaly) =>
  anomaly.subject?.fullName ||
  anomaly.subject?.class?.displayName ||
  "School scope";

const TenantAnomalies = () => {
  const { anomalyId } = useParams();
  const { tenantContext } = useOutletContext();
  const allowed = canViewTenantAnomalies(tenantContext);
  const [filters, setFilters] = useState({
    page: 1,
    limit: 25,
    state: "OPEN",
    type: "ALL",
  });
  const query = useTenantAnomalies(filters, allowed && !anomalyId);

  if (!allowed) return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  if (anomalyId) return <AnomalyDetail anomalyId={anomalyId} />;

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-medium text-primary">
          Principal-only governance
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Growth anomaly queue
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Review safe evidence projections for observation coverage, score
          jumps, achievement spikes, and consecutive verifier safeguards. Every
          resolution preserves immutable history.
        </p>
      </header>

      <section className="rounded-xl border bg-background">
        <div className="border-b p-4">
          <AnomalyFilters
            values={filters}
            onApply={(values) =>
              setFilters((current) => ({ ...current, ...values, page: 1 }))
            }
          />
        </div>

        {query.isPending ? (
          <div
            className="space-y-3 p-4"
            role="status"
            aria-label="Loading anomaly queue"
          >
            {[1, 2, 3, 4].map((row) => (
              <Skeleton key={row} className="h-14 w-full" />
            ))}
          </div>
        ) : null}
        {query.isError ? (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Anomaly queue is unavailable</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>{getTenantAnomalyErrorMessage(query.error)}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => query.refetch()}
                >
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          </div>
        ) : null}
        {query.isSuccess && query.data.items.length ? (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Severity</TableHead>
                    <TableHead>Anomaly</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Cycle</TableHead>
                    <TableHead>State</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Detail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data.items.map((anomaly) => (
                    <TableRow key={anomaly.id}>
                      <TableCell>
                        <Badge
                          variant={
                            anomaly.severity === "CRITICAL"
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {anomaly.severity}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">
                        {anomaly.label}
                      </TableCell>
                      <TableCell>
                        {anomaly.subject?.fullName ? (
                          <ActorIdentityLink
                            actor={{
                              userId: anomaly.subject.userId,
                              kind: anomaly.subject.type,
                              fullName: anomaly.subject.fullName,
                            }}
                            tenantScoped
                          />
                        ) : subjectLabel(anomaly)}
                      </TableCell>
                      <TableCell>{anomaly.cycle?.cycleNumber || "—"}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{anomaly.state}</Badge>
                      </TableCell>
                      <TableCell>
                        {formatTenantGrowthDate(anomaly.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" variant="ghost">
                          <Link
                            to={routes.TENANT.routes.anomalyDetail.getPath(
                              anomaly.id,
                            )}
                          >
                            Review
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex flex-col gap-3 border-t p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="text-muted-foreground">
                {query.data.pagination.total}{" "}
                {query.data.pagination.total === 1 ? "anomaly" : "anomalies"}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!query.data.pagination.hasPrevious}
                  onClick={() =>
                    setFilters((current) => ({
                      ...current,
                      page: current.page - 1,
                    }))
                  }
                >
                  <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!query.data.pagination.hasNext}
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
          </>
        ) : null}
        {query.isSuccess && !query.data.items.length ? (
          <div className="p-8 text-center">
            <ShieldAlert className="mx-auto h-8 w-8 text-muted-foreground" />
            <h2 className="mt-3 font-semibold">
              No anomaly matches this queue
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Change the state or type filter. Resolved history remains
              available and is never deleted.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
};

export default TenantAnomalies;
