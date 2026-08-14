/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/utils/app.constants";
import {
  ArrowRight,
  ChartNoAxesCombined,
  CircleAlert,
  ClipboardCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import {
  formatTenantGrowthScore,
  tenantGrowthDirectionLabels,
  tenantGrowthPriorityContent,
} from "../utils/tenantGrowth.utils";

const MetricCard = ({
  icon: Icon,
  label,
  value,
  helper,
  onClick,
  tone = "text-primary",
}) => {
  const content = (
    <>
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-lg bg-muted ${tone}`}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-xl font-semibold">{value}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{helper}</p>
      </div>
    </>
  );

  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full gap-3 rounded-xl border bg-background p-4 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {content}
    </button>
  ) : (
    <div className="flex gap-3 rounded-xl border bg-background p-4">
      {content}
    </div>
  );
};

const TeacherGrowthInsightsOverview = ({
  classSection,
  insights,
  onFilter,
}) => {
  const total = Math.max(1, insights.totalStudents);
  const steadyCount = Math.max(
    0,
    insights.totalStudents -
      insights.momentumCount -
      insights.needsAttentionCount,
  );
  const directionSegments = [
    {
      label: "Improving",
      count: insights.momentumCount,
      className: "bg-emerald-500",
    },
    {
      label: "Steady",
      count: steadyCount,
      className: "bg-sky-500",
    },
    {
      label: "Needs attention",
      count: insights.needsAttentionCount,
      className: "bg-amber-500",
    },
  ];

  return (
    <div className="space-y-5">
      <section aria-labelledby="growth-class-summary">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="growth-class-summary" className="font-semibold">
              Class snapshot
            </h2>
            <p className="text-sm text-muted-foreground">
              A quick view of progress and where your attention may help.
            </p>
          </div>
          <Badge variant="outline">
            {tenantGrowthDirectionLabels[classSection.direction]}
          </Badge>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            icon={ChartNoAxesCombined}
            label="Class average"
            value={formatTenantGrowthScore(classSection.averageGrowthScore)}
            helper={`${insights.calculatedCount} of ${insights.totalStudents} students calculated`}
          />
          <MetricCard
            icon={CircleAlert}
            label="Needs support"
            value={insights.atRiskCount}
            helper="Open the priority view"
            tone="text-amber-700"
            onClick={() => onFilter("AT_RISK")}
          />
          <MetricCard
            icon={Sparkles}
            label="Improving"
            value={insights.momentumCount}
            helper="Students with positive momentum"
            tone="text-emerald-700"
            onClick={() => onFilter("MOMENTUM")}
          />
          <MetricCard
            icon={ClipboardCheck}
            label="Observation coverage"
            value={`${insights.observationCoveragePercent.toFixed(0)}%`}
            helper={`${insights.observedStudentCount} students observed in 30 days`}
            tone="text-violet-700"
            onClick={() => onFilter("NEEDS_OBSERVATION")}
          />
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(340px,1.1fr)]">
        <section
          className="rounded-xl border bg-background p-4"
          aria-labelledby="growth-class-patterns"
        >
          <h2 id="growth-class-patterns" className="font-semibold">
            Class patterns
          </h2>
          <p className="text-sm text-muted-foreground">
            Direction and dimension patterns for the selected class.
          </p>

          <div className="mt-5">
            <div className="flex h-3 overflow-hidden rounded-full bg-muted">
              {directionSegments.map((segment) =>
                segment.count ? (
                  <div
                    key={segment.label}
                    className={segment.className}
                    style={{ width: `${(segment.count / total) * 100}%` }}
                    title={`${segment.label}: ${segment.count}`}
                  />
                ) : null,
              )}
            </div>
            <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
              {directionSegments.map((segment) => (
                <div key={segment.label} className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${segment.className}`}
                  />
                  <span className="text-muted-foreground">{segment.label}</span>
                  <span className="ml-auto font-medium">{segment.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {insights.dimensions.map((dimension) => (
              <div key={dimension.code}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium">{dimension.name}</span>
                  <span className="text-muted-foreground">
                    {formatTenantGrowthScore(dimension.averageScore)}
                  </span>
                </div>
                <Progress
                  className="mt-2"
                  value={dimension.averagePercent ?? 0}
                />
              </div>
            ))}
            {!insights.dimensions.length ? (
              <p className="text-sm text-muted-foreground">
                Dimension patterns will appear after Growth is calculated.
              </p>
            ) : null}
          </div>
        </section>

        <section
          className="rounded-xl border bg-background"
          aria-labelledby="growth-priority-queue"
        >
          <div className="flex items-start justify-between gap-3 border-b p-4">
            <div>
              <h2 id="growth-priority-queue" className="font-semibold">
                Suggested next steps
              </h2>
              <p className="text-sm text-muted-foreground">
                Start with the students who may benefit most from a review.
              </p>
            </div>
            <UsersRound className="h-5 w-5 text-muted-foreground" />
          </div>
          {insights.priorities.length ? (
            <div className="divide-y">
              {insights.priorities.map((student) => {
                const priority =
                  tenantGrowthPriorityContent[student.priorityReason];
                return (
                  <article
                    key={student.studentId}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">
                          <ActorIdentityLink
                            actor={{ userId: student.studentUserId, kind: "STUDENT", fullName: student.fullName }}
                            tenantScoped
                            relationshipScoped
                          />
                        </p>
                        <Badge
                          variant={
                            student.priorityReason === "AT_RISK"
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {priority.label}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {priority.action}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link
                        to={routes.TENANT.routes.growthStudent.getPath(
                          student.studentId,
                        )}
                      >
                        Review and act <ArrowRight className="ml-2 h-4 w-4" />
                      </Link>
                    </Button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-emerald-600" />
              <h3 className="mt-3 font-semibold">No immediate priorities</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Continue regular observations to keep the Growth picture
                current.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default TeacherGrowthInsightsOverview;
