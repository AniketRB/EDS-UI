/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { routes } from "@/utils/app.constants";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatTenantGrowthDate } from "../../growth/utils/tenantGrowth.utils";
import { useTenantAnomalyDetail } from "../hooks/useTenantAnomalies";
import {
  getTenantAnomalyErrorMessage,
  getTenantAnomalyEvidenceRows,
} from "../utils/tenantAnomalies.utils";
import ResolveAnomalyDialog from "./ResolveAnomalyDialog";

const AnomalyDetail = ({ anomalyId }) => {
  const query = useTenantAnomalyDetail(anomalyId, true);
  const [notice, setNotice] = useState(null);

  if (query.isPending) {
    return (
      <div
        className="space-y-4"
        role="status"
        aria-label="Loading anomaly detail"
      >
        <Skeleton className="h-10 w-52" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Anomaly detail is unavailable</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>{getTenantAnomalyErrorMessage(query.error)}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => query.refetch()}
            >
              Try again
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to={routes.TENANT.routes.anomalies.path}>
                Back to anomaly queue
              </Link>
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  const anomaly = query.data;
  const evidenceRows = getTenantAnomalyEvidenceRows(anomaly);
  const subjectName =
    anomaly.subject?.fullName ||
    anomaly.subject?.class?.displayName ||
    "School scope";
  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" className="-ml-3 w-fit">
        <Link to={routes.TENANT.routes.anomalies.path}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to anomaly queue
        </Link>
      </Button>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      <section className="rounded-xl border bg-background p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  anomaly.severity === "CRITICAL" ? "destructive" : "secondary"
                }
              >
                {anomaly.severity}
              </Badge>
              <Badge variant="outline">{anomaly.state}</Badge>
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight">
              {anomaly.label}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {anomaly.subject?.fullName ? (
                <ActorIdentityLink
                  actor={{
                    userId: anomaly.subject.userId,
                    kind: anomaly.subject.type,
                    fullName: anomaly.subject.fullName,
                  }}
                  tenantScoped
                />
              ) : subjectName}{" "}
              · Cycle{" "}
              {anomaly.cycle?.cycleNumber || "unavailable"} · Created{" "}
              {formatTenantGrowthDate(anomaly.createdAt)}
            </p>
          </div>
          <ResolveAnomalyDialog
            anomaly={anomaly}
            onCompleted={({ notice: nextNotice }) => setNotice(nextNotice)}
          />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border bg-background">
          <div className="border-b p-4">
            <h2 className="font-semibold">Safe projected evidence</h2>
            <p className="text-sm text-muted-foreground">
              Type-specific allowlisted fields only; raw stored JSON and
              internal sources are not available to this screen.
            </p>
          </div>
          {evidenceRows.length ? (
            <dl className="divide-y">
              {evidenceRows.map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-4 p-4"
                >
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="text-right text-sm font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="p-6 text-sm text-muted-foreground">
              No public-safe evidence fields are defined for this anomaly type.
            </p>
          )}
        </section>

        <section className="rounded-xl border bg-background">
          <div className="border-b p-4">
            <h2 className="font-semibold">Governance history</h2>
            <p className="text-sm text-muted-foreground">
              Resolution is retained with the original Principal identity and
              reason.
            </p>
          </div>
          {anomaly.resolution ? (
            <div className="space-y-4 p-4">
              <div className="flex items-center gap-3 text-emerald-800">
                <CheckCircle2 className="h-5 w-5" />
                <p className="font-medium">Resolved</p>
              </div>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-muted-foreground">Resolver</dt>
                  <dd className="font-medium">
                    <ActorIdentityLink
                      actor={anomaly.resolution.resolvedBy}
                      tenantScoped
                    >
                      {anomaly.resolution.resolvedBy?.fullName || "Principal"}
                    </ActorIdentityLink>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Resolved at</dt>
                  <dd className="font-medium">
                    {formatTenantGrowthDate(anomaly.resolution.resolvedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Reason</dt>
                  <dd className="mt-1 rounded-lg bg-muted/40 p-3">
                    {anomaly.resolution.reason}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="flex gap-3 p-6 text-sm text-muted-foreground">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              This anomaly remains open. Verify the evidence and record the
              actual resolution; do not dismiss it merely to clear the queue.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default AnomalyDetail;
