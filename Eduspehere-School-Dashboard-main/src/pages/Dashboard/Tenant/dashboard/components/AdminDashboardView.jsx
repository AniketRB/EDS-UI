/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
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
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  GraduationCap,
  ShieldAlert,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { canViewTenantAnomalies } from "../../anomalies/utils/tenantAnomalies.utils";
import {
  formatTenantGrowthDate,
  formatTenantGrowthScore,
  tenantGrowthDirectionLabels,
} from "../../growth/utils/tenantGrowth.utils";
import { canRecalculateTenantGrowthCycle } from "../utils/tenantDashboard.utils";
import { isTenantFeatureEnabled } from "../../utils/tenantContext.utils";
import DashboardMetricCard from "./DashboardMetricCard";
import GrowthRecalculationDialog from "./GrowthRecalculationDialog";
import ResponseFeedbackAnalyticsCard from "./ResponseFeedbackAnalyticsCard";
import { AlertMixChart, ClassGrowthChart } from "./DashboardCharts";

const alertTone = {
  CRITICAL: "border-red-200 bg-red-50 text-red-950",
  WARNING: "border-amber-200 bg-amber-50 text-amber-950",
  INFO: "border-sky-200 bg-sky-50 text-sky-950",
};

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

export default function AdminDashboardView({ data, tenantContext }) {
  const [notice, setNotice] = useState(null);
  const cycle = data.growthCycle;
  const cyclePercent = cycle?.totalDays
    ? Math.min(100, Math.max(0, (cycle.daysElapsed / cycle.totalDays) * 100))
    : 0;
  const principalAnomalies = canViewTenantAnomalies(tenantContext);
  const growthEnabled = isTenantFeatureEnabled(tenantContext, "growth.enabled");
  const dropEnabled = isTenantFeatureEnabled(tenantContext, "drop.enabled");
  const echoEnabled = isTenantFeatureEnabled(tenantContext, "echo.enabled");
  const schoolWallEnabled = isTenantFeatureEnabled(
    tenantContext,
    "schoolWall.enabled",
  );
  const visibleAlerts = data.alerts.feed.filter((alert) => {
    if (alert.key === "CRITICAL_DROP") return dropEnabled;
    if (["TIER_2_CONCERN", "GROWTH_ANOMALY"].includes(alert.key)) {
      return growthEnabled;
    }
    if (alert.key === "PENDING_WALL") return schoolWallEnabled;
    if (alert.key === "SCHOOL_ECHO") return echoEnabled && schoolWallEnabled;
    return true;
  });
  const visibleAlertCount = visibleAlerts.reduce(
    (total, alert) => total + alert.count,
    0,
  );

  return (
    <div className="space-y-6">
      <header className="tenant-story-hero tenant-story-hero--admin">
        <div className="relative z-10 max-w-3xl">
          <p className="text-sm font-medium text-white/70">
            {greeting()},{" "}
            {tenantContext.user.fullName?.split(" ")[0] || "school leader"}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Begin with what matters today.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75">
            A calm view of {tenantContext.school.name}: attend to people first,
            understand the pattern, then move into detail.
          </p>
        </div>
        <div className="relative z-10 flex flex-wrap gap-2">
          {growthEnabled ? (
            <Badge className="border-white/20 bg-white/10 text-white hover:bg-white/15">
              Growth cycle {cycle?.cycleNumber || "not open"}
            </Badge>
          ) : null}
        </div>
      </header>

      <section aria-labelledby="admin-metrics-heading">
        <div className="mb-3">
          <h2 id="admin-metrics-heading" className="text-lg font-semibold">
            At a glance
          </h2>
          <p className="text-sm text-muted-foreground">
            School-wide counts with a direct path to the underlying records.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <DashboardMetricCard
            label="Active students"
            value={data.summary.activeStudents}
            helper="Open the complete student directory"
            icon={UsersRound}
            to={routes.TENANT.routes.people.path}
          />
          {growthEnabled ? (
            <>
              <DashboardMetricCard
                label="Average Growth"
                value={formatTenantGrowthScore(
                  data.summary.schoolAverageGrowthScore,
                )}
                helper="Explore school and class Growth"
                icon={Activity}
                to={routes.TENANT.routes.growth.path}
              />
              <DashboardMetricCard
                label="Classes needing support"
                value={data.summary.atRiskClassCount}
                helper="Review the classes behind this signal"
                icon={AlertTriangle}
                to={routes.TENANT.routes.growth.path}
              />
            </>
          ) : null}
          <DashboardMetricCard
            label="Open alerts"
            value={visibleAlertCount}
            helper={
              principalAnomalies && growthEnabled
                ? "Open the anomaly review queue"
                : "Review current Growth interventions"
            }
            icon={ShieldAlert}
            to={
              principalAnomalies && growthEnabled
                ? routes.TENANT.routes.anomalies.path
                : routes.TENANT.routes.growth.path
            }
          />
        </div>
      </section>

      <div className="insight-grid">
        {growthEnabled ? <ClassGrowthChart rows={data.classPerformanceRankings} /> : null}
        <AlertMixChart alerts={visibleAlerts} />
      </div>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="size-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      <Tabs defaultValue="today" className="space-y-5">
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="today">Today</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="pulse">
            School pulse
          </WorkspaceTabsTrigger>
          {growthEnabled ? (
            <WorkspaceTabsTrigger value="classes">Classes</WorkspaceTabsTrigger>
          ) : null}
        </WorkspaceTabsList>

        <TabsContent value="today" className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(20rem,0.75fr)]">
            <section className="tenant-section-card">
              <div className="tenant-section-card__header">
                <div>
                  <h2 className="font-semibold">
                    What is asking for attention
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    A triaged feed—not every event in the system.
                  </p>
                </div>
              </div>
              <div className="space-y-2 p-4 sm:p-5">
                {visibleAlerts.length ? (
                  visibleAlerts.map((alert) => (
                    <div
                      key={alert.key}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${alertTone[alert.severity] || alertTone.INFO}`}
                    >
                      <div>
                        <p className="text-sm font-medium">{alert.label}</p>
                        <p className="mt-0.5 text-xs opacity-65">
                          {alert.severity.toLowerCase()} workflow
                        </p>
                      </div>
                      <Badge variant="outline" className="bg-white/70">
                        {alert.count}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Nothing urgent is waiting right now.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2 border-t p-4">
                {growthEnabled ? (
                  <Button asChild size="sm" variant="outline">
                    <Link to={routes.TENANT.routes.growth.path}>
                      Growth interventions
                    </Link>
                  </Button>
                ) : null}
                {principalAnomalies && growthEnabled ? (
                  <Button asChild size="sm" variant="outline">
                    <Link to={routes.TENANT.routes.anomalies.path}>
                      Anomaly review
                    </Link>
                  </Button>
                ) : null}
              </div>
            </section>

            {growthEnabled ? (
              <section className="tenant-section-card">
                <div className="tenant-section-card__header">
                  <div>
                    <h2 className="font-semibold">
                      The current Growth chapter
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      One deliberate cycle, with history preserved.
                    </p>
                  </div>
                  {cycle ? (
                    <Badge variant="outline">{cycle.status}</Badge>
                  ) : null}
                </div>
                {cycle ? (
                  <div className="space-y-5 p-5">
                    <div>
                      <div className="flex justify-between text-sm">
                        <span>Cycle {cycle.cycleNumber}</span>
                        <span>
                          Day {cycle.daysElapsed} of {cycle.totalDays}
                        </span>
                      </div>
                      <Progress className="mt-2" value={cyclePercent} />
                      <p className="mt-2 text-xs text-muted-foreground">
                        {formatTenantGrowthDate(
                          cycle.startsOn,
                          "Start unavailable",
                        )}{" "}
                        –{" "}
                        {formatTenantGrowthDate(
                          cycle.endsOn,
                          "End unavailable",
                        )}
                      </p>
                    </div>
                    <div className="rounded-xl bg-muted/45 p-3">
                      <p className="text-xs text-muted-foreground">
                        Last recalculated
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        {formatTenantGrowthDate(cycle.lastRecalculatedAt)}
                      </p>
                    </div>
                    <GrowthRecalculationDialog
                      cycle={cycle}
                      disabled={
                        !canRecalculateTenantGrowthCycle(tenantContext, cycle)
                      }
                      onCompleted={setNotice}
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-6 text-sm text-muted-foreground">
                    <Clock3 className="size-5" /> No Growth cycle is open for
                    the current year.
                  </div>
                )}
              </section>
            ) : null}
          </div>
        </TabsContent>

        <TabsContent value="pulse" className="space-y-5">
          <div>
            <h2 className="text-lg font-semibold">The school at a glance</h2>
            <p className="text-sm text-muted-foreground">
              A small set of measures to understand direction—not a wall of
              statistics.
            </p>
          </div>
          <ResponseFeedbackAnalyticsCard />
          <div className="tenant-reading-panel">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Reading the signal
            </p>
            <h3 className="mt-2 text-xl font-semibold">
              Numbers become useful only when they lead to care.
            </h3>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              {growthEnabled
                ? "Use Growth to understand where support is needed, Staff activity to understand capacity, and the alert feed to choose the next humane action."
                : "Use Staff activity to understand capacity and the alert feed to choose the next humane action."}{" "}
              Students never see peer ranks or intervention labels.
            </p>
          </div>
        </TabsContent>

        {growthEnabled ? (
          <TabsContent value="classes" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">
                  Class-level perspective
                </h2>
                <p className="text-sm text-muted-foreground">
                  Administrator-only aggregates, separated from today’s action
                  queue.
                </p>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link to={routes.TENANT.routes.staffActivity.path}>
                  Staff activity <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </div>
            <section className="tenant-section-card overflow-hidden">
              {data.classPerformanceRankings.length ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">Rank</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Students</TableHead>
                      <TableHead>Average Growth</TableHead>
                      <TableHead>Direction</TableHead>
                      <TableHead>At risk</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.classPerformanceRankings.map(
                      (classSection, index) => (
                        <TableRow key={classSection.id}>
                          <TableCell className="font-semibold">
                            {index + 1}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <GraduationCap className="size-4 text-muted-foreground" />
                              {classSection.displayName}
                            </div>
                          </TableCell>
                          <TableCell>{classSection.studentCount}</TableCell>
                          <TableCell>
                            {formatTenantGrowthScore(
                              classSection.averageGrowthScore,
                            )}
                          </TableCell>
                          <TableCell>
                            {
                              tenantGrowthDirectionLabels[
                                classSection.direction
                              ]
                            }
                          </TableCell>
                          <TableCell>{classSection.atRiskCount}</TableCell>
                        </TableRow>
                      ),
                    )}
                  </TableBody>
                </Table>
              ) : (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  Class perspective appears after active enrolments and Growth
                  snapshots exist.
                </p>
              )}
            </section>
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
