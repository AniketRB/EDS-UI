/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/utils/app.constants";
import {
  ArrowLeft,
  Award,
  BarChart3,
  CheckCircle2,
  Clock3,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import { useTenantTeacherGrowthStudentDetail } from "../hooks/useTenantGrowth";
import {
  formatTenantGrowthDate,
  formatTenantGrowthScore,
  tenantGrowthDirectionLabels,
  tenantGrowthScoreBands,
} from "../utils/tenantGrowth.utils";
import GrowthObservationDialog from "./GrowthObservationDialog";
import TenantGrowthError from "./TenantGrowthError";
import TenantGrowthSkeleton from "./TenantGrowthSkeleton";

const TeacherGrowthStudentDetail = ({ studentId, viewingAsReadOnly }) => {
  const query = useTenantTeacherGrowthStudentDetail(studentId, true);
  const [notice, setNotice] = useState(null);

  if (query.isPending) return <TenantGrowthSkeleton />;
  if (query.isError) {
    return (
      <TenantGrowthError
        error={query.error}
        onRetry={() => query.refetch()}
        title="Mapped student Growth detail is unavailable"
      />
    );
  }

  const data = query.data;
  const band = tenantGrowthScoreBands[data.student.scoreBand];
  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" className="-ml-3 w-fit">
        <Link to={`${routes.TENANT.routes.growth.path}?class=${data.class.id}`}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to class insights
        </Link>
      </Button>

      <section className="rounded-xl border bg-background p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <UserRound className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-semibold">
                  <ActorIdentityLink
                    actor={{
                      userId: data.student.studentUserId,
                      kind: "STUDENT",
                      fullName: data.student.fullName,
                    }}
                    tenantScoped
                    relationshipScoped
                  />
                </h1>
                {data.positiveMomentum ? (
                  <Badge className="gap-1 bg-emerald-600">
                    <Sparkles className="h-3 w-3" /> Positive momentum
                  </Badge>
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">
                {data.class.displayName} · Roll{" "}
                {data.student.rollNo || "not set"} · Admission{" "}
                {data.student.admissionNo || "not set"}
              </p>
            </div>
          </div>
          <div className="rounded-lg bg-muted/40 px-4 py-3 sm:text-right">
            <p className="text-xs text-muted-foreground">Current Growth</p>
            <p className="mt-1 text-xl font-semibold">
              {formatTenantGrowthScore(data.student.score)}
            </p>
            <p className="mt-1 flex items-center gap-2 text-xs sm:justify-end">
              <span className={`h-2.5 w-2.5 rounded-full ${band.className}`} />
              {band.label} ·{" "}
              {tenantGrowthDirectionLabels[data.student.direction]}
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
          {data.student.studentUserId ? (
            <Button asChild variant="outline">
              <Link
                to={routes.TENANT.routes.studentProfile.getPath(
                  data.student.studentUserId,
                )}
              >
                <UserRound className="mr-2 h-4 w-4" /> Complete profile
              </Link>
            </Button>
          ) : null}
          {data.allowedActions.addObservation ? (
            <GrowthObservationDialog
              student={data.student}
              disabled={viewingAsReadOnly}
              onCompleted={setNotice}
            />
          ) : null}
          {data.allowedActions.logAchievement ? (
            <Button asChild variant="outline">
              <Link to={routes.TENANT.routes.achievements.path}>
                <Award className="mr-2 h-4 w-4" /> Log achievement
              </Link>
            </Button>
          ) : null}
          {data.allowedActions.viewQuizAnalytics ? (
            <Button asChild variant="outline">
              <Link to={routes.TENANT.routes.quizzes.path}>
                <BarChart3 className="mr-2 h-4 w-4" /> Quiz analytics
              </Link>
            </Button>
          ) : null}
        </div>
        <div className="mt-4 grid gap-2 rounded-lg bg-muted/40 p-3 text-sm sm:grid-cols-3">
          <p>
            <span className="font-medium">1. Understand</span>
            <span className="block text-xs text-muted-foreground">
              Review dimensions and recent activity.
            </span>
          </p>
          <p>
            <span className="font-medium">2. Add context</span>
            <span className="block text-xs text-muted-foreground">
              Record an objective classroom observation.
            </span>
          </p>
          <p>
            <span className="font-medium">3. Revisit</span>
            <span className="block text-xs text-muted-foreground">
              Return to class insights to see updated coverage and priorities.
            </span>
          </p>
        </div>
      </section>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
        <section className="rounded-xl border bg-background p-4">
          <h2 className="font-semibold">Growth dimensions</h2>
          <p className="text-sm text-muted-foreground">
            See what is contributing to the current Growth picture and the
            suggested next step for each area.
          </p>
          {data.dimensions.length ? (
            <div className="mt-5 space-y-5">
              {data.dimensions.map((dimension) => {
                const percent =
                  dimension.value === null ? 0 : (dimension.value / 5) * 100;
                return (
                  <div key={dimension.code}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">{dimension.name}</span>
                      <span>{formatTenantGrowthScore(dimension.value)}</span>
                    </div>
                    <Progress className="mt-2" value={percent} />
                    {dimension.insight ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {dimension.insight}
                      </p>
                    ) : null}
                    {dimension.actionableTip ? (
                      <p className="mt-1 text-xs font-medium text-primary">
                        Next step: {dimension.actionableTip}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Dimension scores will appear after the first Growth calculation.
            </p>
          )}
        </section>

        <section className="rounded-xl border bg-background">
          <div className="border-b p-4">
            <h2 className="font-semibold">Recent activity</h2>
            <p className="text-sm text-muted-foreground">
              Recent learning events that help explain this student&apos;s
              progress.
            </p>
          </div>
          {data.recentActivity.length ? (
            <div className="divide-y">
              {data.recentActivity.map((activity, index) => (
                <div
                  key={`${activity.type}-${activity.createdAt}-${index}`}
                  className="flex gap-3 p-4"
                >
                  <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">{activity.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatTenantGrowthDate(activity.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="p-6 text-sm text-muted-foreground">
              No recent Growth activity is available.
            </p>
          )}
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border bg-background p-4">
          <h2 className="font-semibold">Subject performance</h2>
          <p className="text-sm text-muted-foreground">
            Only subjects within your current mapping are returned.
          </p>
          {data.subjectPerformance.length ? (
            <div className="mt-5 space-y-4">
              {data.subjectPerformance.map((subject) => (
                <div key={subject.classSubjectId || subject.subject.name}>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="font-medium">{subject.subject.name}</span>
                    <span>
                      {subject.averagePercent === null
                        ? "No scored attempts"
                        : `${subject.averagePercent.toFixed(1)}%`}
                    </span>
                  </div>
                  <Progress
                    className="mt-2"
                    value={subject.averagePercent ?? 0}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {subject.attempts} scored{" "}
                    {subject.attempts === 1 ? "attempt" : "attempts"}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              No scored quiz attempt exists in the subjects you can view.
            </p>
          )}
        </section>

        <section className="rounded-xl border bg-background">
          <div className="border-b p-4">
            <h2 className="font-semibold">My observations</h2>
            <p className="text-sm text-muted-foreground">
              Only observations authored by you are visible here.
            </p>
          </div>
          {data.ownObservations.length ? (
            <div className="divide-y">
              {data.ownObservations.map((observation) => (
                <div key={observation.id} className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {observation.tags.map((tag) => (
                      <Badge
                        key={tag.slug}
                        variant={
                          tag.type === "CONCERN" ? "destructive" : "secondary"
                        }
                      >
                        {tag.label}
                      </Badge>
                    ))}
                    {observation.rating !== null ? (
                      <Badge variant="outline">
                        Rating {observation.rating}/10
                      </Badge>
                    ) : null}
                    <Badge variant="outline">
                      {observation.weighted
                        ? "Included in Growth"
                        : "Saved for context"}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatTenantGrowthDate(observation.createdAt)}
                    </span>
                  </div>
                  {observation.note ? (
                    <p className="mt-2 text-sm">{observation.note}</p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="p-6 text-sm text-muted-foreground">
              You have not recorded an observation for this student yet.
            </p>
          )}
        </section>
      </div>
    </div>
  );
};

export default TeacherGrowthStudentDetail;
