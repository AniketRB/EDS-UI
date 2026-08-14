import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSchoolAcademicSetup } from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/hooks/useSchoolAcademicSetup";
import { formatAcademicDate } from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/utils/academicSetup.utils";
import { routes } from "@/utils/app.constants";
import {
  AlertCircle,
  Calculator,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock3,
  LockKeyhole,
  Play,
  RefreshCw,
  Snowflake,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTenantGrowthCycles } from "../hooks/useTenantGrowth";
import {
  getTenantGrowthCycleActions,
  getTenantGrowthErrorMessage,
  tenantGrowthCycleStatusContent,
} from "../utils/tenantGrowth.utils";
import GrowthCycleActionDialog from "./GrowthCycleActionDialog";
import GrowthCycleCreateDialog from "./GrowthCycleCreateDialog";

const actionButtons = Object.freeze([
  { key: "open", action: "OPEN", label: "Open", icon: Play },
  { key: "freeze", action: "FREEZE", label: "Freeze", icon: Snowflake },
  {
    key: "recalculate",
    action: "RECALCULATE",
    label: "Calculate",
    icon: Calculator,
  },
  { key: "lock", action: "LOCK", label: "Lock", icon: LockKeyhole },
]);

const dateTime = (value) => {
  if (!value) return "Not calculated yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not calculated yet";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

const CycleSkeleton = () => (
  <div className="space-y-3 rounded-xl border p-4">
    <Skeleton className="h-5 w-44" />
    <Skeleton className="h-4 w-64 max-w-full" />
    <Skeleton className="h-9 w-full" />
  </div>
);

const AdminGrowthCycles = () => {
  const cyclesQuery = useTenantGrowthCycles(true);
  const academicQuery = useSchoolAcademicSetup(undefined, { tenantMode: true });
  const [selectedAction, setSelectedAction] = useState(null);
  const [notice, setNotice] = useState(null);
  const cycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);
  const academicYears = useMemo(
    () => academicQuery.data?.academicYears ?? [],
    [academicQuery.data?.academicYears],
  );
  const unlockedAcademicYears = useMemo(
    () => academicYears.filter((year) => !year.isLocked),
    [academicYears],
  );
  const yearById = useMemo(
    () => new Map(academicYears.map((year) => [year.id, year])),
    [academicYears],
  );
  const counts = useMemo(
    () => ({
      total: cycles.length,
      open: cycles.filter((cycle) => cycle.effectiveStatus === "OPEN").length,
      planned: cycles.filter((cycle) => cycle.effectiveStatus === "PLANNED")
        .length,
      locked: cycles.filter((cycle) => cycle.status === "LOCKED").length,
    }),
    [cycles],
  );

  const actionCompleted = ({ action, result }) => {
    const details =
      action === "RECALCULATE"
        ? `${Number(result?.studentsCalculated ?? 0)} student scores calculated${Number(result?.anomaliesFlagged ?? 0) ? ` · ${result.anomaliesFlagged} anomalies flagged for review` : ""}.`
        : "The cycle lifecycle was updated and recorded in the audit log.";
    setNotice({
      title:
        action === "RECALCULATE"
          ? "Growth calculation completed"
          : "Growth cycle updated",
      message: details,
    });
  };

  if (cyclesQuery.isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Growth cycles could not be loaded</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>{getTenantGrowthErrorMessage(cyclesQuery.error)}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => cyclesQuery.refetch()}
          >
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 rounded-xl border bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold">Growth cycle management</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Schedule protected 15-day evidence windows and deliberately progress
            each cycle through calculation and locking.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            onClick={() => cyclesQuery.refetch()}
            disabled={cyclesQuery.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${cyclesQuery.isFetching ? "animate-spin" : ""}`}
            />{" "}
            Refresh
          </Button>
          <GrowthCycleCreateDialog
            academicYears={academicYears}
            disabled={academicQuery.isPending || academicQuery.isError}
            onCreated={(cycle) => {
              const message =
                cycle.status === "OPEN"
                  ? "The cycle is open because today falls within its window."
                  : cycle.status === "FROZEN"
                    ? "The historical window has elapsed and the cycle is ready for calculation."
                    : "The cycle will open automatically on its scheduled start date.";
              setNotice({
                title: `Cycle ${cycle.cycleNumber} created`,
                message,
              });
            }}
          />
        </div>
      </section>

      {academicQuery.isError ? (
        <Alert className="border-amber-300 bg-amber-50">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>New cycles are temporarily unavailable</AlertTitle>
          <AlertDescription>
            Academic years could not be loaded. Existing cycles and lifecycle
            actions remain available.
          </AlertDescription>
        </Alert>
      ) : null}

      {!academicQuery.isPending &&
      !academicQuery.isError &&
      !unlockedAcademicYears.length ? (
        <Alert className="border-amber-300 bg-amber-50">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>An unlocked academic year is required</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Create or unlock the academic year before scheduling a new Growth
              cycle.
            </span>
            <Button asChild type="button" size="sm" variant="outline">
              <Link to={routes.TENANT.routes.academicSetup.path}>
                Open Academic structure
              </Link>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["All cycles", counts.total, CalendarDays],
          ["Open now", counts.open, Clock3],
          ["Scheduled", counts.planned, CalendarClock],
          ["Locked", counts.locked, LockKeyhole],
        ].map(([label, value, Icon]) => (
          <div key={label} className="rounded-xl border bg-background p-4">
            <Icon className="h-4 w-4 text-muted-foreground" />
            <p className="mt-3 text-2xl font-semibold">{value}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      {cyclesQuery.isPending ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <CycleSkeleton />
          <CycleSkeleton />
        </div>
      ) : cycles.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {cycles.map((cycle) => {
            const actions = getTenantGrowthCycleActions(cycle);
            const status =
              tenantGrowthCycleStatusContent[cycle.effectiveStatus];
            const year = yearById.get(cycle.academicYearId);
            const term = year?.terms?.find(
              (item) => item.id === cycle.academicTermId,
            );
            const lifecyclePending = cycle.status !== cycle.effectiveStatus;
            return (
              <article
                key={cycle.id}
                className="flex min-w-0 flex-col rounded-xl border bg-background p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">Cycle {cycle.cycleNumber}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {year?.name ?? "Academic year"}
                      {term ? ` · ${term.name}` : ""}
                    </p>
                  </div>
                  <Badge variant="outline" className={status.className}>
                    {status.label}
                  </Badge>
                </div>

                <div className="mt-4 grid gap-3 rounded-lg bg-muted/30 p-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Evidence window
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {formatAcademicDate(cycle.startsOn)} –{" "}
                      {formatAcademicDate(cycle.endsOn)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Last calculation
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {dateTime(cycle.lastRecalculatedAt)}
                    </p>
                  </div>
                </div>

                {lifecyclePending ? (
                  <p className="mt-3 text-xs text-amber-700">
                    The calendar window has advanced. Complete the available
                    lifecycle action to synchronise the stored status.
                  </p>
                ) : null}

                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  {actionButtons.map(({ key, action, label, icon: Icon }) =>
                    actions[key] ? (
                      <Button
                        key={action}
                        type="button"
                        size="sm"
                        variant={
                          action === "LOCK"
                            ? "destructive"
                            : action === "RECALCULATE"
                              ? "default"
                              : "outline"
                        }
                        className="gap-2"
                        onClick={() => setSelectedAction({ cycle, action })}
                      >
                        <Icon className="h-4 w-4" />{" "}
                        {action === "RECALCULATE" && cycle.status === "COMPUTED"
                          ? "Recalculate"
                          : label}
                      </Button>
                    ) : null,
                  )}
                  {!Object.values(actions).some(Boolean) ? (
                    <span className="text-xs text-muted-foreground">
                      {cycle.status === "LOCKED"
                        ? "This cycle is permanently closed."
                        : "No action is required today."}
                    </span>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed bg-muted/20 p-8 text-center">
          <CalendarDays className="mx-auto h-8 w-8 text-muted-foreground" />
          <h3 className="mt-4 font-semibold">No Growth cycles yet</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Create the first 15-day cycle to give teachers a clear evidence
            window and establish a reliable calculation cadence.
          </p>
        </div>
      )}

      {selectedAction ? (
        <GrowthCycleActionDialog
          cycle={selectedAction.cycle}
          action={selectedAction.action}
          open
          onOpenChange={(open) => !open && setSelectedAction(null)}
          onCompleted={actionCompleted}
        />
      ) : null}
    </div>
  );
};

export default AdminGrowthCycles;
