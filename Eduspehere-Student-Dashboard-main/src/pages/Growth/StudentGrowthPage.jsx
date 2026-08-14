import {
  getOwnGrowth,
  getOwnObservations,
  getOwnPointHistory,
} from "@/api/growth.api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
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
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/workspace-tabs";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { QUERY_KEYS } from "@/utils/api.constants";
import { directionLabel } from "@/utils/growth";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarRange,
  CircleAlert,
  Coins,
  History,
  Lightbulb,
  MessageSquareText,
  Minus,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Undo2,
} from "lucide-react";
import PropTypes from "prop-types";
import { useSearchParams } from "react-router-dom";

const POINTS_PAGE_SIZE = 20;
const OBSERVATIONS_PAGE_SIZE = 20;

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});
const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const directionIcon = {
  UP: TrendingUp,
  STEADY: Minus,
  NEEDS_ATTENTION: TrendingDown,
};

const directionClass = {
  UP: "text-emerald-700",
  STEADY: "text-blue-700",
  NEEDS_ATTENTION: "text-amber-700",
};

const demoGrowthData = {
  privacy: "Demo preview using sample data visible only in this local school.",
  profile: { accumulatedPoints: 240, currentState: "Growing", personalBestScore: 4.32 },
  current: {
    score: 4.08,
    direction: "UP",
    state: { label: "Growing strong" },
    summary: "Your curiosity and participation are building steadily. Communication is the next place to stretch.",
    cycle: { cycleNumber: 3, startsOn: "2026-07-01T00:00:00.000Z", endsOn: "2026-08-31T00:00:00.000Z" },
    dimensions: [
      { code: "ACADEMIC", name: "Learning", value: 86, weight: .3, insight: "You connect ideas quickly and apply feedback well.", actionableTip: "Explain one solution in your own words today." },
      { code: "PARTICIPATION", name: "Participation", value: 78, weight: .25, insight: "Your regular Spark and quiz activity is building momentum.", actionableTip: "Complete one short activity before the day ends." },
      { code: "REFLECTION", name: "Reflection", value: 72, weight: .2, insight: "Your reflections are becoming more specific.", actionableTip: "Add one example to your next Echo." },
      { code: "COMMUNITY", name: "Community", value: 91, weight: .25, insight: "You contribute positively and help classmates feel included.", actionableTip: "Recognise one helpful action by a peer." },
    ],
  },
  timeline: [],
  history: [],
};

const GrowthRadar = ({ dimensions }) => {
  const center = 110;
  const radius = 78;
  const points = dimensions.map((dimension, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / dimensions.length;
    const valueRadius = radius * (dimension.value / 100);
    return `${center + Math.cos(angle) * valueRadius},${center + Math.sin(angle) * valueRadius}`;
  }).join(" ");
  const outer = dimensions.map((_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / dimensions.length;
    return `${center + Math.cos(angle) * radius},${center + Math.sin(angle) * radius}`;
  }).join(" ");
  return (
    <div className="growth-radar" role="img" aria-label="Growth across four dimensions">
      <svg viewBox="0 0 220 220" aria-hidden="true">
        <polygon points={outer} className="growth-radar__grid" />
        <polygon points={points} className="growth-radar__shape" />
        {points.split(" ").map((point) => { const [cx, cy] = point.split(","); return <circle key={point} cx={cx} cy={cy} r="4" />; })}
      </svg>
      <div className="growth-radar__labels">
        {dimensions.map((dimension) => <span key={dimension.code}><b>{Math.round(dimension.value)}</b>{dimension.name}</span>)}
      </div>
    </div>
  );
};

GrowthRadar.propTypes = { dimensions: PropTypes.arrayOf(PropTypes.object).isRequired };

const errorMessage = (error) =>
  error?.message ||
  error?.errors?.[0]?.message ||
  "Your Growth information could not be loaded";

const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

const DimensionCard = ({ dimension }) => (
  <Card>
    <CardHeader className="pb-3">
      <div className="flex items-center justify-between gap-3">
        <CardTitle className="text-base">{dimension.name}</CardTitle>
        <Badge variant="outline">{Math.round(dimension.weight * 100)}%</Badge>
      </div>
      <CardDescription>{dimension.value.toFixed(1)} out of 100</CardDescription>
    </CardHeader>
    <CardContent>
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label={`${dimension.name} signal`}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={dimension.value}
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${dimension.value}%` }}
        />
      </div>
      {dimension.insight ? (
        <p className="mt-4 text-sm leading-6 text-slate-700">
          {dimension.insight}
        </p>
      ) : null}
      {dimension.actionableTip ? (
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-sm leading-5 text-blue-950">
          <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{dimension.actionableTip}</span>
        </div>
      ) : null}
    </CardContent>
  </Card>
);

DimensionCard.propTypes = {
  dimension: PropTypes.shape({
    name: PropTypes.string.isRequired,
    value: PropTypes.number.isRequired,
    weight: PropTypes.number.isRequired,
    insight: PropTypes.string,
    actionableTip: PropTypes.string,
  }).isRequired,
};

const EmptyGrowth = () => (
  <Card>
    <CardContent className="p-10 text-center">
      <CalendarRange
        className="mx-auto size-9 text-muted-foreground"
        aria-hidden="true"
      />
      <h2 className="mt-4 text-lg font-semibold">
        Your first cycle is still in progress
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
        A finalized Growth score appears after an authorised cycle calculation.
        Your accumulated points above continue updating while the cycle is in
        progress.
      </p>
    </CardContent>
  </Card>
);

const LivePointsCard = ({ points }) => (
  <Card className="border-amber-200 bg-amber-50/50">
    <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-amber-100 p-2.5 text-amber-700">
          <Sparkles className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-amber-950">
            Accumulated points
          </p>
          <p className="mt-1 text-sm text-amber-900/70">
            Updates immediately when eligible activity points are awarded or
            reversed.
          </p>
        </div>
      </div>
      <p className="text-4xl font-semibold tabular-nums text-amber-950">
        {points.toLocaleString()}
      </p>
    </CardContent>
  </Card>
);

LivePointsCard.propTypes = {
  points: PropTypes.number.isRequired,
};

const pointSummary = [
  {
    key: "balance",
    label: "Current balance",
    icon: Coins,
    className: "bg-amber-50 text-amber-700",
  },
  {
    key: "earned",
    label: "Points earned",
    icon: BadgeCheck,
    className: "bg-emerald-50 text-emerald-700",
  },
  {
    key: "reversed",
    label: "Points reversed",
    icon: Undo2,
    className: "bg-rose-50 text-rose-700",
  },
  {
    key: "entries",
    label: "Ledger entries",
    icon: History,
    className: "bg-violet-50 text-violet-700",
  },
];

const PointsHistory = ({ query, onPageChange }) => {
  if (query.isLoading) {
    return (
      <div
        className="flex min-h-72 items-center justify-center gap-3"
        role="status"
      >
        <LoadingSpinner /> Loading your points history...
      </div>
    );
  }

  if (query.isError) {
    return (
      <Card>
        <CardContent className="p-8 text-center sm:p-10">
          <CircleAlert
            className="mx-auto size-9 text-red-600"
            aria-hidden="true"
          />
          <h2 className="mt-4 text-lg font-semibold">
            Points history unavailable
          </h2>
          <p className="mt-2 text-sm text-muted-foreground" role="alert">
            {errorMessage(query.error)}
          </p>
          <Button
            type="button"
            className="mt-5"
            onClick={() => query.refetch()}
          >
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { summary, items, pagination } = query.data;
  return (
    <div className="space-y-5">
      <section
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        aria-label="Points summary"
      >
        {pointSummary.map(({ key, label, icon: Icon, className }) => (
          <Card key={key} className="min-w-0 shadow-none">
            <CardContent className="flex min-w-0 items-center gap-3 p-4 sm:p-5">
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${className}`}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xl font-semibold tabular-nums sm:text-2xl">
                  {summary[key].toLocaleString()}
                </p>
                <p className="truncate text-xs text-muted-foreground sm:text-sm">
                  {label}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card className="overflow-hidden">
        <CardHeader className="border-b bg-muted/30">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <CardTitle>How your points changed</CardTitle>
              <CardDescription className="mt-1 leading-5">
                Every award and reversal is shown from the same ledger used for
                your total.
              </CardDescription>
            </div>
            <span className="text-xs text-muted-foreground">
              {summary.entries} entr{summary.entries === 1 ? "y" : "ies"}
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {items.length ? (
            <ol className="divide-y">
              {items.map((item) => {
                const positive = item.points > 0;
                return (
                  <li key={item.id} className="p-4 sm:p-5">
                    <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                      <span
                        className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full ${
                          positive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {positive ? (
                          <TrendingUp className="size-5" aria-hidden="true" />
                        ) : (
                          <Undo2 className="size-5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-950">
                              {item.label}
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {item.scope}
                            </p>
                          </div>
                          <p
                            className={`shrink-0 text-lg font-semibold tabular-nums ${
                              positive ? "text-emerald-700" : "text-rose-700"
                            }`}
                          >
                            {positive ? "+" : ""}
                            {item.points.toLocaleString()}
                          </p>
                        </div>
                        {item.scoring ? (
                          <div className="mt-3 grid gap-2 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground sm:grid-cols-3">
                            <span>
                              Awarded{" "}
                              <strong className="text-foreground">
                                {item.points}
                              </strong>{" "}
                              of {item.scoring.maximumPoints} points
                            </span>
                            <span>
                              Growth weight{" "}
                              <strong className="text-foreground">
                                {item.scoring.growthWeight}
                              </strong>
                            </span>
                            <span>
                              Growth contribution{" "}
                              <strong className="text-foreground">
                                {item.scoring.growthContribution}
                              </strong>
                            </span>
                          </div>
                        ) : null}
                        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span>{item.source}</span>
                          {item.cycle ? (
                            <span>Cycle {item.cycle.cycleNumber}</span>
                          ) : (
                            <span>Outside a cycle</span>
                          )}
                          <time dateTime={item.occurredAt}>
                            {dateTimeFormatter.format(
                              new Date(item.occurredAt),
                            )}
                          </time>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="p-8 text-center sm:p-12">
              <Coins
                className="mx-auto size-9 text-muted-foreground"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-semibold">
                No point entries yet
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                When an eligible activity awards or reverses points, its source
                and date will appear here—even before your first Growth cycle is
                complete.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {pagination.hasPrevious || pagination.hasNext ? (
        <nav
          className="flex items-center justify-between gap-3"
          aria-label="Points history pages"
        >
          <Button
            type="button"
            variant="outline"
            disabled={!pagination.hasPrevious || query.isFetching}
            onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
          >
            <ArrowLeft aria-hidden="true" /> Previous
          </Button>
          <span className="text-xs font-medium text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={!pagination.hasNext || query.isFetching}
            onClick={() => onPageChange(pagination.page + 1)}
          >
            Next <ArrowRight aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </div>
  );
};

PointsHistory.propTypes = {
  query: PropTypes.shape({
    isLoading: PropTypes.bool,
    isError: PropTypes.bool,
    isFetching: PropTypes.bool,
    error: PropTypes.object,
    data: PropTypes.object,
    refetch: PropTypes.func.isRequired,
  }).isRequired,
  onPageChange: PropTypes.func.isRequired,
};

const observationPointCopy = {
  NON_SCORING_CONCERN: "Support note · no points deducted",
  NO_POINTS: "Recorded · no points added",
  LIMIT_REACHED: "Recorded · cycle point limit reached",
};

const ObservationHistory = ({ query, onPageChange }) => {
  if (query.isLoading) {
    return (
      <div
        className="flex min-h-72 items-center justify-center gap-3"
        role="status"
      >
        <LoadingSpinner /> Loading your observations...
      </div>
    );
  }

  if (query.isError) {
    return (
      <Card>
        <CardContent className="p-8 text-center sm:p-10">
          <CircleAlert
            className="mx-auto size-9 text-red-600"
            aria-hidden="true"
          />
          <h2 className="mt-4 text-lg font-semibold">
            Observations unavailable
          </h2>
          <p className="mt-2 text-sm text-muted-foreground" role="alert">
            {errorMessage(query.error)}
          </p>
          <Button
            type="button"
            className="mt-5"
            onClick={() => query.refetch()}
          >
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { items, pagination, privacy } = query.data;
  return (
    <div className="min-w-0 space-y-5">
      <section className="rounded-2xl border bg-card p-4 sm:p-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold">Your teacher feedback</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {privacy} Strength observations may add points. Concern
              observations are support notes and never deduct points directly.
            </p>
          </div>
        </div>
      </section>

      {items.length ? (
        <ol className="space-y-4" aria-label="Your teacher observations">
          {items.map((item) => {
            const strength = item.type === "PRAISE";
            return (
              <li key={item.id}>
                <Card className="min-w-0 overflow-hidden">
                  <CardHeader
                    className={
                      strength
                        ? "border-b bg-emerald-50/60"
                        : "border-b bg-amber-50/60"
                    }
                  >
                    <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar className="size-10 shrink-0 border bg-white">
                          {item.teacher.avatarUrl ? (
                            <AvatarImage
                              src={item.teacher.avatarUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                            />
                          ) : null}
                          <AvatarFallback className="text-xs font-semibold">
                            {initials(item.teacher.fullName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="break-words font-semibold [overflow-wrap:anywhere]">
                            {item.teacher.fullName}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Cycle {item.cycle.cycleNumber} ·{" "}
                            <time dateTime={item.createdAt}>
                              {dateTimeFormatter.format(
                                new Date(item.createdAt),
                              )}
                            </time>
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <Badge variant={strength ? "success" : "warning"}>
                          {strength ? "Strength" : "Support note"}
                        </Badge>
                        <Badge
                          variant={
                            item.awardedPoints > 0 ? "success" : "outline"
                          }
                        >
                          {item.awardedPoints > 0
                            ? `+${item.awardedPoints} points`
                            : observationPointCopy[item.pointStatus]}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="min-w-0 space-y-5 pt-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Feedback
                      </p>
                      <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-slate-800 [overflow-wrap:anywhere]">
                        {item.feedback}
                      </p>
                    </div>

                    <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="font-medium">
                            Observation rating
                          </span>
                          <strong className="tabular-nums">
                            {item.rating}/10
                          </strong>
                        </div>
                        <div
                          className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
                          role="progressbar"
                          aria-label={`Observation rating ${item.rating} out of 10`}
                          aria-valuemin="0"
                          aria-valuemax="10"
                          aria-valuenow={item.rating}
                        >
                          <div
                            className={
                              strength
                                ? "h-full rounded-full bg-emerald-500"
                                : "h-full rounded-full bg-amber-500"
                            }
                            style={{ width: `${item.rating * 10}%` }}
                          />
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground sm:text-right">
                        {dateFormatter.format(new Date(item.cycle.startsOn))} –{" "}
                        {dateFormatter.format(new Date(item.cycle.endsOn))}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Categories
                      </p>
                      <div className="mt-2 flex min-w-0 flex-wrap gap-2">
                        {item.categories.map((category) => (
                          <span
                            key={`${item.id}-${category.label}`}
                            className="max-w-full rounded-lg border bg-slate-50 px-3 py-2 text-xs"
                          >
                            <span className="break-words font-semibold [overflow-wrap:anywhere]">
                              {category.label}
                            </span>
                            {strength ? (
                              <span className="ml-1 text-muted-foreground">
                                · {category.awardedPoints} awarded from{" "}
                                {category.minPoints}–{category.maxPoints}
                              </span>
                            ) : null}
                          </span>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ol>
      ) : (
        <Card>
          <CardContent className="p-8 text-center sm:p-12">
            <MessageSquareText
              className="mx-auto size-9 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-lg font-semibold">No observations yet</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
              Feedback recorded by your teachers will appear here, including
              observations that do not award points.
            </p>
          </CardContent>
        </Card>
      )}

      {pagination.hasPrevious || pagination.hasNext ? (
        <nav
          className="flex min-w-0 items-center justify-between gap-2 sm:gap-3"
          aria-label="Observation history pages"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!pagination.hasPrevious || query.isFetching}
            onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
          >
            <ArrowLeft aria-hidden="true" /> Previous
          </Button>
          <span className="shrink-0 text-xs font-medium text-muted-foreground">
            {pagination.page} / {pagination.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!pagination.hasNext || query.isFetching}
            onClick={() => onPageChange(pagination.page + 1)}
          >
            Next <ArrowRight aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </div>
  );
};

ObservationHistory.propTypes = {
  query: PropTypes.shape({
    isLoading: PropTypes.bool,
    isError: PropTypes.bool,
    isFetching: PropTypes.bool,
    error: PropTypes.object,
    data: PropTypes.object,
    refetch: PropTypes.func.isRequired,
  }).isRequired,
  onPageChange: PropTypes.func.isRequired,
};

const TimelineCard = ({ items }) => (
  <Card>
    <CardHeader>
      <div className="flex items-center gap-2">
        <Activity className="size-5 text-primary" aria-hidden="true" />
        <CardTitle>Timeline</CardTitle>
      </div>
      <CardDescription>
        Cycle snapshots and neutral wellbeing notices.
      </CardDescription>
    </CardHeader>
    <CardContent>
      {items.length ? (
        <ol className="space-y-4">
          {items.map((item) => (
            <li
              key={item.id}
              className="relative border-l-2 border-blue-100 pl-5"
            >
              <span className="absolute -left-[5px] top-1 size-2 rounded-full bg-primary" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  {item.message}
                </p>
                {item.type === "CYCLE_SCORE" ? (
                  <Badge variant="outline">{item.score.toFixed(2)}</Badge>
                ) : null}
              </div>
              <time
                className="mt-1 block text-xs text-muted-foreground"
                dateTime={item.occurredAt}
              >
                {dateTimeFormatter.format(new Date(item.occurredAt))}
              </time>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">No timeline events yet.</p>
      )}
    </CardContent>
  </Card>
);

TimelineCard.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      type: PropTypes.oneOf(["CYCLE_SCORE", "CONCERN_NOTE"]).isRequired,
      occurredAt: PropTypes.string.isRequired,
      message: PropTypes.string.isRequired,
      score: PropTypes.number,
    }),
  ).isRequired,
};

const StudentGrowthPage = () => {
  const { context, capability } = useSchoolContext();
  const growthCapability = capability("growth");
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = ["points", "observations"].includes(requestedTab)
    ? requestedTab
    : "overview";
  const requestedPointPage = Number(searchParams.get("page"));
  const pointPage =
    Number.isSafeInteger(requestedPointPage) && requestedPointPage > 0
      ? requestedPointPage
      : 1;
  const requestedObservationPage = Number(searchParams.get("page"));
  const observationPage =
    Number.isSafeInteger(requestedObservationPage) &&
    requestedObservationPage > 0
      ? requestedObservationPage
      : 1;
  const growthQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.GROWTH, "me"],
    queryFn: () => getOwnGrowth(20),
    enabled: growthCapability.available,
    retry: false,
  });
  const pointsQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.GROWTH, "me", "points", pointPage],
    queryFn: () => getOwnPointHistory(pointPage, POINTS_PAGE_SIZE),
    enabled: growthCapability.available && activeTab === "points",
    retry: false,
  });
  const observationsQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.GROWTH, "me", "observations", observationPage],
    queryFn: () => getOwnObservations(observationPage, OBSERVATIONS_PAGE_SIZE),
    enabled: growthCapability.available && activeTab === "observations",
    retry: false,
  });

  if (!growthCapability.available) {
    return <FeatureUnavailable capabilityKey="growth" title="Growth" />;
  }

  const isDemoPreview = context.school.slug === "ballarpur-public-school" && !growthQuery.data?.current;
  const data = isDemoPreview ? demoGrowthData : growthQuery.data;
  const current = data?.current;
  const DirectionIcon = current ? directionIcon[current.direction] : Minus;

  return (
    <main className="min-w-0 max-w-full space-y-6 overflow-x-clip p-4 sm:p-6">
      <section className="student-hero student-hero--growth p-5 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-100">
              {context.school.name}
            </p>
            {isDemoPreview ? <span className="demo-pill demo-pill--light">Sample Growth preview</span> : null}
            <h1 className="mt-2 text-3xl font-semibold">My Growth</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-50">
              A private, cycle-based view of your progress across four balanced
              dimensions.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/20 bg-white/10 p-4 text-sm backdrop-blur">
            <ShieldCheck
              className="size-5 shrink-0 text-amber-200"
              aria-hidden="true"
            />
            <span>
              {data?.privacy ||
                "This view contains only your own Growth information."}
            </span>
          </div>
        </div>
      </section>

      <WorkspaceTabsList aria-label="Growth views">
        <WorkspaceTabsTrigger
          id="growth-overview-tab"
          active={activeTab === "overview"}
          icon={<Target />}
          aria-controls="growth-view-panel"
          onClick={() => setSearchParams({})}
        >
          Overview
        </WorkspaceTabsTrigger>
        <WorkspaceTabsTrigger
          id="growth-points-tab"
          active={activeTab === "points"}
          icon={<History />}
          aria-controls="growth-view-panel"
          onClick={() => setSearchParams({ tab: "points" })}
        >
          Points history
        </WorkspaceTabsTrigger>
        <WorkspaceTabsTrigger
          id="growth-observations-tab"
          active={activeTab === "observations"}
          icon={<MessageSquareText />}
          aria-controls="growth-view-panel"
          onClick={() => setSearchParams({ tab: "observations" })}
        >
          Observations
        </WorkspaceTabsTrigger>
      </WorkspaceTabsList>

      <div
        id="growth-view-panel"
        role="tabpanel"
        aria-labelledby={`growth-${activeTab}-tab`}
      >
        {activeTab === "points" ? (
          <PointsHistory
            query={pointsQuery}
            onPageChange={(nextPage) =>
              setSearchParams({ tab: "points", page: String(nextPage) })
            }
          />
        ) : activeTab === "observations" ? (
          <ObservationHistory
            query={observationsQuery}
            onPageChange={(nextPage) =>
              setSearchParams({
                tab: "observations",
                page: String(nextPage),
              })
            }
          />
        ) : (
          <div className="space-y-6">
            {growthQuery.isLoading ? (
              <div
                className="flex min-h-72 items-center justify-center gap-3"
                role="status"
              >
                <LoadingSpinner /> Loading your Growth timeline...
              </div>
            ) : growthQuery.isError ? (
              <Card>
                <CardContent className="p-10 text-center">
                  <CircleAlert
                    className="mx-auto size-9 text-red-600"
                    aria-hidden="true"
                  />
                  <h2 className="mt-4 text-lg font-semibold">
                    Growth view unavailable
                  </h2>
                  <p
                    className="mt-2 text-sm text-muted-foreground"
                    role="alert"
                  >
                    {errorMessage(growthQuery.error)}
                  </p>
                  <Button
                    type="button"
                    className="mt-5"
                    onClick={() => growthQuery.refetch()}
                  >
                    Retry
                  </Button>
                </CardContent>
              </Card>
            ) : !current ? (
              <>
                <LivePointsCard points={data.profile.accumulatedPoints} />
                <EmptyGrowth />
                {data.timeline.length ? (
                  <TimelineCard items={data.timeline} />
                ) : null}
              </>
            ) : (
              <>
                <LivePointsCard points={data.profile.accumulatedPoints} />
                <section className="growth-visual-stage">
                  <div><p className="student-kicker">Your shape of growth</p><h2>Four signals. One evolving you.</h2><p>This view is private and designed to help you decide what to try next—not to compare you with anyone else.</p></div>
                  <GrowthRadar dimensions={current.dimensions} />
                </section>
                <section
                  className="grid gap-4 lg:grid-cols-[1.1fr_1.9fr]"
                  aria-label="Current Growth snapshot"
                >
                  <Card className="overflow-hidden">
                    <CardHeader className="bg-slate-50">
                      <CardDescription>
                        Cycle {current.cycle.cycleNumber}
                      </CardDescription>
                      <CardTitle className="flex items-end gap-2 text-5xl">
                        {current.score.toFixed(2)}
                        <span className="pb-1 text-base font-medium text-muted-foreground">
                          / 5.00
                        </span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <div className="flex flex-wrap items-center gap-3">
                        <Badge variant="secondary">
                          {current.state?.label || data.profile.currentState}
                        </Badge>
                        <span
                          className={`inline-flex items-center gap-2 text-sm font-semibold ${directionClass[current.direction]}`}
                        >
                          <DirectionIcon
                            className="size-4"
                            aria-hidden="true"
                          />
                          {directionLabel(current.direction)}
                        </span>
                      </div>
                      <div className="mt-5 flex items-start gap-2 text-sm leading-6 text-muted-foreground">
                        <CalendarRange
                          className="mt-1 size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {dateFormatter.format(
                            new Date(current.cycle.startsOn),
                          )}{" "}
                          –{" "}
                          {dateFormatter.format(new Date(current.cycle.endsOn))}
                        </span>
                      </div>
                      {data.profile.personalBestScore ? (
                        <div className="mt-4 flex items-center gap-2 text-sm text-slate-700">
                          <Sparkles
                            className="size-4 text-amber-500"
                            aria-hidden="true"
                          />
                          Personal best{" "}
                          {data.profile.personalBestScore.toFixed(2)}
                        </div>
                      ) : null}
                      <p className="mt-5 text-sm leading-6 text-slate-700">
                        {current.summary ||
                          "Your latest completed Growth snapshot."}
                      </p>
                    </CardContent>
                  </Card>

                  <section
                    className="grid gap-4 sm:grid-cols-2"
                    aria-label="Growth dimensions"
                  >
                    {current.dimensions.map((dimension) => (
                      <DimensionCard
                        key={dimension.code}
                        dimension={dimension}
                      />
                    ))}
                  </section>
                </section>

                <section className="grid gap-4 lg:grid-cols-2">
                  <TimelineCard items={data.timeline} />

                  <Card>
                    <CardHeader>
                      <div className="flex items-center gap-2">
                        <Target
                          className="size-5 text-primary"
                          aria-hidden="true"
                        />
                        <CardTitle>Cycle history</CardTitle>
                      </div>
                      <CardDescription>
                        One current version is shown for each calculated cycle.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ol className="space-y-3">
                        {data.history.map((snapshot) => {
                          const SnapshotDirection =
                            directionIcon[snapshot.direction];
                          return (
                            <li
                              key={snapshot.id}
                              className="flex items-center justify-between gap-4 rounded-xl border p-4"
                            >
                              <div>
                                <p className="font-semibold">
                                  Cycle {snapshot.cycle.cycleNumber}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  Ended{" "}
                                  {dateFormatter.format(
                                    new Date(snapshot.cycle.endsOn),
                                  )}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-xl font-semibold">
                                  {snapshot.score.toFixed(2)}
                                </p>
                                <p
                                  className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${directionClass[snapshot.direction]}`}
                                >
                                  <SnapshotDirection
                                    className="size-3"
                                    aria-hidden="true"
                                  />
                                  {directionLabel(snapshot.direction)}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </CardContent>
                  </Card>
                </section>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
};

export default StudentGrowthPage;
