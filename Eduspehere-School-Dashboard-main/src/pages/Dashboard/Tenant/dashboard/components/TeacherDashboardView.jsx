/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import {
  ArrowRight,
  BookCheck,
  CheckCircle2,
  CircleAlert,
  GraduationCap,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  formatTenantGrowthDate,
  formatTenantGrowthScore,
  tenantGrowthDirectionLabels,
  tenantGrowthScoreBands,
} from "../../growth/utils/tenantGrowth.utils";
import {
  hasTenantPermission,
  isTenantFeatureEnabled,
} from "../../utils/tenantContext.utils";
import { tenantDashboardQuickActionPath } from "../utils/tenantDashboard.utils";
import DashboardMetricCard from "./DashboardMetricCard";
import ResponseFeedbackAnalyticsCard from "./ResponseFeedbackAnalyticsCard";
import { ClassGrowthChart, SubmissionChart } from "./DashboardCharts";

export default function TeacherDashboardView({ data, tenantContext }) {
  const homeworkProgress = data.homeworkTracker.assignedStudents
    ? ((data.homeworkTracker.assignedStudents -
        data.homeworkTracker.pendingStudents) /
        data.homeworkTracker.assignedStudents) *
      100
    : 0;
  const firstName = tenantContext.user.fullName?.split(" ")[0] || "Teacher";
  const canManageQuizzes =
    hasTenantPermission(tenantContext, PERMISSIONS.MANAGE_TENANT_QUIZZES) &&
    isTenantFeatureEnabled(tenantContext, "quiz.enabled");
  const growthEnabled = isTenantFeatureEnabled(tenantContext, "growth.enabled");
  const actionEnabled = (key) =>
    ({
      CREATE_QUIZ: canManageQuizzes,
      MODERATE_SPARK: isTenantFeatureEnabled(tenantContext, "spark.enabled"),
      ASK_A_RESPONSE:
        isTenantFeatureEnabled(tenantContext, "classWall.enabled") ||
        isTenantFeatureEnabled(tenantContext, "schoolWall.enabled"),
    })[key] === true;
  const quickActions = data.quickActions.filter((action) =>
    actionEnabled(action.key),
  );
  return (
    <div className="space-y-6">
      <header className="tenant-story-hero tenant-story-hero--teacher">
        <div className="relative z-10 max-w-3xl">
          <p className="text-sm font-medium text-white/70">
            Your teaching day · {tenantContext.school.name}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Welcome back, {firstName}. What will move learning forward?
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75">
            Start with students who need you, continue with today’s teaching,
            and leave a small trail of reflection for tomorrow.
          </p>
        </div>
      </header>

      <section aria-labelledby="teacher-metrics-heading">
        <div className="mb-3">
          <h2 id="teacher-metrics-heading" className="text-lg font-semibold">
            At a glance
          </h2>
          <p className="text-sm text-muted-foreground">
            Counts from only the classes and students associated with you.
          </p>
        </div>
        <div
          className={`grid gap-3 sm:grid-cols-2 ${
            canManageQuizzes ? "xl:grid-cols-4" : "xl:grid-cols-3"
          }`}
        >
          <DashboardMetricCard
            label="Students in scope"
            value={data.scopedStudentCount}
            helper="Open your scoped student directory"
            icon={UsersRound}
            to={routes.TENANT.routes.people.path}
          />
          {growthEnabled ? (
            <>
              <DashboardMetricCard
                label="Mapped classes"
                value={data.classSummaries.length}
                helper="Review class-level Growth"
                icon={GraduationCap}
                to={routes.TENANT.routes.growth.path}
              />
              <DashboardMetricCard
                label="Students needing support"
                value={data.atRiskStudents.total}
                helper="Open the current support signals"
                icon={CircleAlert}
                to={routes.TENANT.routes.growth.path}
              />
            </>
          ) : null}
          {canManageQuizzes ? (
            <DashboardMetricCard
              label="Active quizzes"
              value={data.activeQuizCount}
              helper="Open quiz management"
              icon={BookCheck}
              to={routes.TENANT.routes.quizzes.path}
            />
          ) : null}
        </div>
      </section>

      <div className="insight-grid">
        {growthEnabled ? <ClassGrowthChart rows={data.classSummaries} /> : null}
        <SubmissionChart submissions={data.homeworkTracker.submissions} />
      </div>

      <Tabs defaultValue="today" className="space-y-5">
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="today">Today</WorkspaceTabsTrigger>
          {growthEnabled ? (
            <WorkspaceTabsTrigger value="classes">
              My classes
            </WorkspaceTabsTrigger>
          ) : null}
          <WorkspaceTabsTrigger value="work">My work</WorkspaceTabsTrigger>
        </WorkspaceTabsList>
        <TabsContent value="today" className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.65fr)]">
            {growthEnabled ? (
              <section className="tenant-section-card">
                <div className="tenant-section-card__header">
                  <div>
                    <h2 className="font-semibold">
                      Students asking for a closer look
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Private support signals from your mapped classes.
                    </p>
                  </div>
                </div>
                {data.atRiskStudents.items.length ? (
                  <div className="divide-y">
                    {data.atRiskStudents.items.map((student) => {
                      const band = tenantGrowthScoreBands[student.scoreBand];
                      return (
                        <Link
                          key={student.studentId}
                          to={routes.TENANT.routes.growthStudent.getPath(
                            student.studentId,
                          )}
                          className="flex items-center justify-between gap-3 p-4 transition hover:bg-muted/30"
                        >
                          <div>
                            <p className="font-medium">{student.fullName}</p>
                            <p className="text-xs text-muted-foreground">
                              {student.className} · Roll{" "}
                              {student.rollNo || "not set"}
                            </p>
                          </div>
                          <span className="flex items-center gap-2 text-sm">
                            <span
                              className={`size-2.5 rounded-full ${band.className}`}
                            />
                            {formatTenantGrowthScore(student.score)}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-6 text-sm text-muted-foreground">
                    <CheckCircle2 className="size-5 text-emerald-600" />
                    No mapped student currently meets the intervention rule.
                  </div>
                )}
              </section>
            ) : null}
            <section className="tenant-section-card p-5">
              <h2 className="font-semibold">Next useful step</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Only actions available to your role are offered.
              </p>
              <div className="mt-4 grid gap-2">
                {quickActions.length ? (
                  quickActions.map((action) => {
                    const path = tenantDashboardQuickActionPath(action.key);
                    return path ? (
                      <Button
                        key={action.key}
                        asChild
                        variant="outline"
                        className="justify-between rounded-xl"
                      >
                        <Link to={path}>
                          {action.label}
                          <ArrowRight className="size-4" />
                        </Link>
                      </Button>
                    ) : null;
                  })
                ) : (
                  <p className="rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">
                    No action is waiting.
                  </p>
                )}
              </div>
            </section>
          </div>
          <section className="tenant-section-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">
                  Learning activities, in motion
                </h2>
                <p className="text-sm text-muted-foreground">
                  A single progress view across active response-based
                  activities.
                </p>
              </div>
              <Badge variant="outline">
                {data.homeworkTracker.homeworkCount} active
              </Badge>
            </div>
            <div className="mt-5">
              <div className="flex justify-between text-sm">
                <span>Student responses</span>
                <span>{Math.round(homeworkProgress)}%</span>
              </div>
              <Progress className="mt-2" value={homeworkProgress} />
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Object.entries(data.homeworkTracker.submissions).map(
                ([status, count]) => (
                  <div key={status} className="rounded-xl bg-muted/40 p-3">
                    <dt className="text-xs text-muted-foreground">
                      {status
                        .toLowerCase()
                        .replace(/^./, (value) => value.toUpperCase())}
                    </dt>
                    <dd className="mt-1 font-semibold">{count}</dd>
                  </div>
                ),
              )}
            </dl>
          </section>
        </TabsContent>
        {growthEnabled ? (
          <TabsContent value="classes" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">The classes you hold</h2>
                <p className="text-sm text-muted-foreground">
                  Identity, participation, and direction—one class at a time.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to={routes.TENANT.routes.growth.path}>
                  Open Growth <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </div>
            <section className="tenant-section-card">
              {data.classSummaries.length ? (
                <div className="divide-y">
                  {data.classSummaries.map((row) => (
                    <div
                      key={row.id}
                      className="grid gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_repeat(3,minmax(90px,auto))] sm:items-center"
                    >
                      <div>
                        <p className="font-medium">{row.displayName}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.roles.join(" · ") || "Subject mapping"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Students
                        </p>
                        <p className="font-semibold">{row.studentCount}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Average</p>
                        <p className="font-semibold">
                          {formatTenantGrowthScore(row.averageGrowthScore)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Direction
                        </p>
                        <p className="font-semibold">
                          {tenantGrowthDirectionLabels[row.direction]}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  No active class or subject mapping is available yet.
                </p>
              )}
            </section>
          </TabsContent>
        ) : null}
        <TabsContent value="work" className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Your reflective trail</h2>
            <p className="text-sm text-muted-foreground">
              Recent work logs stay separate from the urgency of today.
            </p>
          </div>
          <section className="tenant-section-card">
            {data.recentLogs.length ? (
              <div className="divide-y">
                {data.recentLogs.map((log) => (
                  <article key={log.id} className="p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={log.private ? "outline" : "secondary"}>
                        {log.private
                          ? "Private"
                          : log.sharedWithAdmin
                            ? "Shared with admin"
                            : "Own log"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatTenantGrowthDate(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-3 max-w-3xl text-sm leading-6">
                      {log.text}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="p-8 text-center text-sm text-muted-foreground">
                No work updates have been logged yet.
              </p>
            )}
          </section>
        </TabsContent>
      </Tabs>
      <ResponseFeedbackAnalyticsCard />
    </div>
  );
}
