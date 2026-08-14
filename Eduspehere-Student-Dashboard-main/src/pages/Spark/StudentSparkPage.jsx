import { getTodaySpark, submitSparkResponse } from "@/api/spark.api";
import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import ResponseExperienceFeedback from "@/components/feedback/ResponseExperienceFeedback";
import ReadOnlyPreviewNotice from "@/components/common/ReadOnlyPreviewNotice";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { useViewingAs } from "@/hooks/useViewingAs";
import { sparkResponseSchema } from "@/schemas/spark.schemas";
import { QUERY_KEYS } from "@/utils/api.constants";
import { isSparkSubmissionOpen } from "@/utils/spark";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Flame,
  Medal,
  RefreshCw,
  Send,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import PropTypes from "prop-types";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const dateOnlyFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

const availabilityCopy = {
  UPCOMING: "Upcoming",
  LIVE: "Live",
  CLOSED: "Closed",
};

const availabilityVariant = {
  UPCOMING: "secondary",
  LIVE: "success",
  CLOSED: "outline",
};

const responseStatusCopy = {
  SUBMITTED: "Submitted",
  FEATURED: "Featured",
};

const safeSubmissionError = (error) => {
  const message = error?.message || error?.errors?.[0]?.message || "";
  if (/not open yet/i.test(message)) {
    return "Today’s Spark response window has not opened yet.";
  }
  if (/deadline has passed/i.test(message)) {
    return "Today’s Spark response window is closed.";
  }
  if (/already submitted/i.test(message)) {
    return "A response is already stored for this Spark. Refresh to view it.";
  }
  if (/current active enrollment/i.test(message)) {
    return "A current active class enrollment is required for Spark.";
  }
  if (/permission/i.test(message)) {
    return "Spark participation is not available to this student account.";
  }
  return "Your response could not be confirmed. Retry the same response or check its stored status.";
};

const MetricCard = ({ icon: Icon, label, value, detail }) => (
  <Card className="h-full overflow-hidden">
    <CardContent className="grid min-h-28 grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-4 !p-5 sm:!p-6">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 ring-1 ring-amber-200/70">
        <Icon className="size-[1.15rem]" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[0.6875rem] font-semibold uppercase leading-4 tracking-[0.08em] text-muted-foreground">
          {label}
        </p>
        <p className="mt-0.5 text-2xl font-semibold leading-tight tracking-tight text-foreground">
          {value}
        </p>
        <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
          {detail}
        </p>
      </div>
    </CardContent>
  </Card>
);

MetricCard.propTypes = {
  icon: PropTypes.elementType.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.node.isRequired,
  detail: PropTypes.string.isRequired,
};

const OwnResponse = ({ response, idempotentReplay }) => (
  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="flex items-center gap-2 font-semibold text-emerald-950">
        <CheckCircle2 className="size-4" aria-hidden="true" /> Your response
      </p>
      <div className="flex flex-wrap gap-2">
        {response.autoTag ? (
          <Badge variant="outline">{response.autoTag}</Badge>
        ) : null}
        <Badge variant="success">
          {responseStatusCopy[response.displayStatus]}
        </Badge>
      </div>
    </div>
    <p className="mt-3 whitespace-pre-line text-sm leading-6 text-emerald-950">
      {response.text}
    </p>
    <p className="mt-3 text-xs text-emerald-800">
      Submitted {dateFormatter.format(new Date(response.submittedAt))}
      {idempotentReplay ? " · recovered from your original retry" : ""}
    </p>
  </div>
);

OwnResponse.propTypes = {
  response: PropTypes.shape({
    text: PropTypes.string.isRequired,
    autoTag: PropTypes.string,
    displayStatus: PropTypes.oneOf(["SUBMITTED", "FEATURED"]).isRequired,
    submittedAt: PropTypes.string.isRequired,
    selectedOptionId: PropTypes.string,
  }).isRequired,
  idempotentReplay: PropTypes.bool,
};

const calendarDateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "long",
  timeZone: "UTC",
});

const buildCalendarDays = ({ to, dates }, month) => {
  const activeDates = new Set(dates);
  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const last = new Date(Date.UTC(year, monthNumber, 0));
  const days = Array.from({ length: first.getUTCDay() }, () => null);
  for (const cursor = new Date(first); cursor <= last; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const date = cursor.toISOString().slice(0, 10);
    days.push({
      date,
      day: cursor.getUTCDate(),
      active: activeDates.has(date),
      future: date > to,
      label: calendarDateFormatter.format(cursor),
    });
  }
  return days;
};

const SparkStreakCalendar = ({ open, onClose, streak, calendar }) => {
  const closeButtonRef = useRef(null);
  const [month, setMonth] = useState(calendar.to.slice(0, 7));
  const days = buildCalendarDays(calendar, month);
  const monthTotal = days.filter((day) => day?.active).length;
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00.000Z`));
  const shiftMonth = (delta) => {
    const cursor = new Date(`${month}-01T00:00:00.000Z`);
    cursor.setUTCMonth(cursor.getUTCMonth() + delta);
    setMonth(cursor.toISOString().slice(0, 7));
  };
  const firstAvailableMonth = calendar.from.slice(0, 7);
  const currentMonth = calendar.to.slice(0, 7);

  useEffect(() => {
    if (!open) return undefined;
    setMonth(calendar.to.slice(0, 7));
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [calendar.to, onClose, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="spark-streak-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <Card className="max-h-[90vh] w-full max-w-4xl overflow-y-auto shadow-2xl">
        <CardHeader className="border-b">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle>
                <h2 id="spark-streak-title" className="flex items-center gap-2">
                  <Flame className="size-5 text-amber-600" aria-hidden="true" />
                  Your Spark streak
                </h2>
              </CardTitle>
              <CardDescription className="mt-1">
                A monthly Problem-of-the-Day style view of your Spark
                participation.
              </CardDescription>
            </div>
            <Button
              ref={closeButtonRef}
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Close streak calendar"
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                Current streak
              </p>
              <p className="mt-1 text-2xl font-semibold text-amber-950">
                {streak.currentStreak} days
              </p>
            </div>
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Personal best
              </p>
              <p className="mt-1 text-2xl font-semibold">
                {streak.bestStreak} days
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                Active days
              </p>
              <p className="mt-1 text-2xl font-semibold text-emerald-950">
                {calendar.dates.length}
              </p>
            </div>
          </div>

          <div className="rounded-xl border p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <Button
                type="button"
                size="icon"
                variant="outline"
                disabled={month <= firstAvailableMonth}
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft />
              </Button>
              <div className="text-center">
                <p className="font-semibold">{monthLabel}</p>
                <p className="text-xs text-muted-foreground">
                  {monthTotal} Spark{monthTotal === 1 ? "" : "s"} completed
                </p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="outline"
                disabled={month >= currentMonth}
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight />
              </Button>
            </div>
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-muted-foreground">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-7 gap-2">
              {days.map((day, index) =>
                day ? (
                  <div
                    key={day.date}
                    title={`${day.label}: ${day.active ? "completed" : day.future ? "upcoming" : "not completed"}`}
                    className={`flex aspect-square min-h-10 items-center justify-center rounded-lg border text-sm font-semibold ${
                      day.active
                        ? "border-amber-500 bg-amber-500 text-slate-950"
                        : day.future
                          ? "border-dashed bg-muted/20 text-muted-foreground/50"
                          : "bg-slate-50 text-slate-600"
                    }`}
                  >
                    {day.day}
                  </div>
                ) : (
                  <span key={`blank-${index}`} aria-hidden="true" />
                ),
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-2">
                <span className="size-3 rounded bg-amber-500" /> Completed
              </span>
              <span className="flex items-center gap-2">
                <span className="size-3 rounded border bg-slate-50" /> Not
                completed
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

SparkStreakCalendar.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  streak: PropTypes.shape({
    currentStreak: PropTypes.number.isRequired,
    bestStreak: PropTypes.number.isRequired,
  }).isRequired,
  calendar: PropTypes.shape({
    from: PropTypes.string.isRequired,
    to: PropTypes.string.isRequired,
    dates: PropTypes.arrayOf(PropTypes.string).isRequired,
  }).isRequired,
};

const StudentSparkPage = () => {
  const { context, capability } = useSchoolContext();
  const { isReadOnly } = useViewingAs();
  const sparkCapability = capability("spark");
  const queryClient = useQueryClient();
  const attemptedResponse = useRef(null);
  const [now, setNow] = useState(() => Date.now());
  const [streakCalendarOpen, setStreakCalendarOpen] = useState(false);
  const form = useForm({
    resolver: zodResolver(sparkResponseSchema),
    defaultValues: { text: "", selectedOptionId: "" },
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const todayQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.SPARK, "today"],
    queryFn: getTodaySpark,
    enabled: sparkCapability.available,
    retry: false,
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    form.reset({ text: "", selectedOptionId: "" });
    attemptedResponse.current = null;
  }, [todayQuery.data?.prompt?.id, form]);

  const submissionMutation = useMutation({
    mutationFn: (values) => {
      const promptId = todayQuery.data?.prompt?.id;
      if (!promptId) throw new Error("Today’s Spark prompt is unavailable");
      const parsed = sparkResponseSchema.parse(values);
      if (attemptedResponse.current?.promptId !== promptId) {
        attemptedResponse.current = {
          promptId,
          text: parsed.text,
          selectedOptionId: parsed.selectedOptionId,
        };
      }
      return submitSparkResponse({
        promptId,
        values: {
          text: attemptedResponse.current.text,
          selectedOptionId: attemptedResponse.current.selectedOptionId,
        },
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.SPARK, "today"],
      });
    },
  });

  if (!sparkCapability.available) {
    return <FeatureUnavailable capabilityKey="spark" title="Spark" />;
  }

  if (todayQuery.isLoading) {
    return (
      <main
        className="flex min-h-72 items-center justify-center gap-3 p-6"
        role="status"
      >
        <LoadingSpinner /> Loading today&apos;s Spark...
      </main>
    );
  }

  if (todayQuery.isError && !todayQuery.data) {
    return (
      <main className="p-4 sm:p-6">
        <Card className="mx-auto max-w-xl">
          <CardContent className="p-10 text-center">
            <CircleAlert
              className="mx-auto size-9 text-red-600"
              aria-hidden="true"
            />
            <h1 className="mt-4 text-xl font-semibold">Spark unavailable</h1>
            <p className="mt-2 text-sm text-muted-foreground" role="alert">
              Today&apos;s Spark challenge could not be loaded.
            </p>
            <Button
              type="button"
              className="mt-5"
              onClick={() => todayQuery.refetch()}
            >
              <RefreshCw aria-hidden="true" /> Retry
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const data = todayQuery.data;
  const prompt = data.prompt;
  const ownResponse = submissionMutation.data?.response || data.ownResponse;
  const streak = submissionMutation.data?.streak || data.streak;
  const attemptedForCurrentPrompt =
    attemptedResponse.current?.promptId === prompt?.id;
  const locallyOpen = isSparkSubmissionOpen(prompt, new Date(now));
  const effectiveAvailability = !prompt
    ? null
    : prompt.availability !== "LIVE"
      ? prompt.availability
      : now < new Date(prompt.launchAt).getTime()
        ? "UPCOMING"
        : now >= new Date(prompt.deadlineAt).getTime()
          ? "CLOSED"
          : "LIVE";

  return (
    <main className="space-y-6 p-4 pb-24 sm:p-6 sm:pb-24 md:pb-6">
      <section className="student-hero student-hero--spark p-5 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-amber-100">
              {context.school.name}
            </p>
            <h1 className="mt-2 text-3xl font-semibold">Spark Challenge</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-amber-50">
              A short daily reflection for your current class. No wrong
              answer—participation is the metric.
            </p>
          </div>
          <div className="flex max-w-sm items-start gap-3 rounded-xl border border-white/30 bg-white/15 p-4 text-sm leading-6 backdrop-blur">
            <Clock3
              className="mt-0.5 size-5 shrink-0 text-amber-100"
              aria-hidden="true"
            />
            <p>
              The school response window runs from 08:00 to midnight. The
              server&apos;s window state controls submission.
            </p>
          </div>
        </div>
      </section>

      <section
        className="grid items-stretch gap-4 sm:grid-cols-2 sm:[&>*:last-child]:col-span-2 lg:grid-cols-3 lg:[&>*:last-child]:col-span-1"
        aria-label="Spark progress"
      >
        <MetricCard
          icon={UsersRound}
          label="Class participation"
          value={`${data.classResponseRate.percentage}%`}
          detail={`${data.classResponseRate.responded} of ${data.classResponseRate.total} students responded`}
        />
        <MetricCard
          icon={Flame}
          label="Current streak"
          value={`${streak.currentStreak} day${streak.currentStreak === 1 ? "" : "s"}`}
          detail={`Personal best: ${streak.bestStreak} day${streak.bestStreak === 1 ? "" : "s"}`}
        />
        <MetricCard
          icon={Medal}
          label="Gold badge"
          value={streak.goldBadgeEarned ? "Earned" : "In progress"}
          detail={
            streak.lastParticipationDate
              ? `Last participation: ${dateOnlyFormatter.format(
                  new Date(streak.lastParticipationDate),
                )}`
              : "Participate on live Spark days to begin a streak"
          }
        />
      </section>

      <Card>
        <CardHeader>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Sparkles className="size-5" aria-hidden="true" />
              </span>
              <div>
                <CardTitle>
                  <h2>Today&apos;s Spark</h2>
                </CardTitle>
                <CardDescription className="mt-1">
                  {data.classSection.displayName}
                </CardDescription>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => todayQuery.refetch()}
              disabled={todayQuery.isFetching}
            >
              <RefreshCw aria-hidden="true" />
              {todayQuery.isFetching ? "Refreshing..." : "Refresh"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!prompt ? (
            <div className="rounded-xl border border-dashed bg-slate-50 p-8 text-center">
              <Sparkles
                className="mx-auto size-9 text-muted-foreground"
                aria-hidden="true"
              />
              <h3 className="mt-3 font-semibold">No Spark scheduled today</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Your current streak remains visible above. Check again on the
                next school day.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-2xl border bg-slate-50 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Badge variant={availabilityVariant[effectiveAvailability]}>
                    {availabilityCopy[effectiveAvailability]}
                  </Badge>
                  <p className="text-xs text-muted-foreground">
                    {data.classSection.displayName}
                  </p>
                </div>
                <p className="mt-5 text-lg font-semibold leading-8 text-slate-950">
                  {prompt.promptText}
                </p>
                {prompt.imageUrl ? (
                  <img
                    src={prompt.imageUrl}
                    alt=""
                    className="mt-4 max-h-96 w-full rounded-xl border object-contain"
                  />
                ) : null}
                <div className="mt-4 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                  <p>Opens {dateFormatter.format(new Date(prompt.launchAt))}</p>
                  <p>
                    Closes {dateFormatter.format(new Date(prompt.deadlineAt))}
                  </p>
                </div>
              </div>

              {ownResponse ? (
                <>
                  <OwnResponse
                    response={ownResponse}
                    idempotentReplay={submissionMutation.data?.idempotentReplay}
                  />
                  <ResponseExperienceFeedback
                    targetType="SPARK_RESPONSE"
                    targetId={ownResponse.id}
                  />
                  {submissionMutation.data?.goldBadgeEarnedNow ? (
                    <div
                      className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
                      role="status"
                    >
                      <Award className="size-5 shrink-0" aria-hidden="true" />
                      <p className="text-sm leading-6">
                        Your participation streak earned the permanent Spark
                        Gold badge.
                      </p>
                    </div>
                  ) : null}
                </>
              ) : isReadOnly ? (
                <ReadOnlyPreviewNotice
                  title="Spark response is disabled"
                  message="The live prompt and participation state are visible, but a support preview cannot respond for the student."
                />
              ) : locallyOpen ? (
                <Form {...form}>
                  <form
                    className="space-y-4 rounded-xl border bg-white p-4 sm:p-5"
                    onSubmit={form.handleSubmit((values) =>
                      submissionMutation.mutate(values),
                    )}
                  >
                    {prompt.options.length ? (
                      <FormField
                        control={form.control}
                        name="selectedOptionId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Select one option</FormLabel>
                            <div className="grid gap-3 sm:grid-cols-2">
                              {prompt.options.map((option) => (
                                <label
                                  key={option.id}
                                  className={`cursor-pointer rounded-xl border p-3 ${
                                    field.value === option.id
                                      ? "border-amber-500 bg-amber-50"
                                      : "bg-white"
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    className="sr-only"
                                    name={field.name}
                                    value={option.id}
                                    checked={field.value === option.id}
                                    disabled={
                                      submissionMutation.isPending ||
                                      attemptedForCurrentPrompt
                                    }
                                    onChange={() => field.onChange(option.id)}
                                  />
                                  {option.imageUrl ? (
                                    <img
                                      src={option.imageUrl}
                                      alt=""
                                      className="mb-2 h-36 w-full rounded-lg object-contain"
                                    />
                                  ) : null}
                                  <span className="text-sm font-medium">
                                    {option.text || "Select image"}
                                  </span>
                                </label>
                              ))}
                            </div>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ) : (
                      <FormField
                        control={form.control}
                        name="text"
                        render={({ field }) => (
                          <FormItem>
                            <div className="flex items-center justify-between gap-3">
                              <FormLabel>Your response</FormLabel>
                              <span className="text-xs text-muted-foreground">
                                {field.value.length}/2000
                              </span>
                            </div>
                            <FormControl>
                              <textarea
                                {...field}
                                rows={6}
                                maxLength={2000}
                                disabled={
                                  submissionMutation.isPending ||
                                  attemptedForCurrentPrompt
                                }
                                className="w-full resize-y rounded-md border border-input bg-white px-3 py-2 text-sm leading-6 disabled:bg-slate-100 disabled:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                placeholder="Share your reflection..."
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}
                    <p className="text-xs leading-5 text-muted-foreground">
                      One response is stored for this prompt. If confirmation is
                      interrupted, retrying sends this exact same response.
                    </p>
                    {submissionMutation.isError ? (
                      <div
                        className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                        role="alert"
                      >
                        <p>{safeSubmissionError(submissionMutation.error)}</p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-3"
                          onClick={() => todayQuery.refetch()}
                        >
                          <RefreshCw aria-hidden="true" /> Check stored status
                        </Button>
                      </div>
                    ) : null}
                    <Button
                      type="submit"
                      disabled={submissionMutation.isPending}
                    >
                      {submissionMutation.isPending ? (
                        <LoadingSpinner spinnerColor="text-white" />
                      ) : (
                        <Send aria-hidden="true" />
                      )}
                      {submissionMutation.isPending
                        ? "Submitting..."
                        : submissionMutation.isError
                          ? "Retry same response"
                          : "Submit response"}
                    </Button>
                  </form>
                </Form>
              ) : effectiveAvailability === "UPCOMING" ? (
                <div className="rounded-xl border bg-blue-50 p-5 text-blue-950">
                  <h3 className="font-semibold">Response window is upcoming</h3>
                  <p className="mt-2 text-sm leading-6">
                    Return after{" "}
                    {dateFormatter.format(new Date(prompt.launchAt))}.
                    Submission stays disabled until the server marks this Spark
                    live.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border bg-slate-50 p-5 text-slate-700">
                  <h3 className="font-semibold">Response window is closed</h3>
                  <p className="mt-2 text-sm leading-6">
                    This Spark closed at{" "}
                    {dateFormatter.format(new Date(prompt.deadlineAt))}. No new
                    response can be submitted.
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="mt-6">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-medium">Class response rate</span>
              <span className="text-muted-foreground">
                {data.classResponseRate.percentage}%
              </span>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label="Class response rate"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={data.classResponseRate.percentage}
            >
              <div
                className="h-full rounded-full bg-amber-500"
                style={{ width: `${data.classResponseRate.percentage}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>
      <Button
        type="button"
        className="fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] right-4 z-40 size-14 rounded-full border-4 border-white bg-amber-500 p-0 text-slate-950 shadow-xl hover:bg-amber-400 md:bottom-8 md:right-8 md:size-16"
        aria-label={`Open Spark streak calendar. Current streak ${streak.currentStreak} days`}
        onClick={() => setStreakCalendarOpen(true)}
      >
        <span className="flex flex-col items-center leading-none">
          <CalendarDays className="size-5" aria-hidden="true" />
          <span className="mt-0.5 text-sm font-bold">
            {streak.currentStreak}
          </span>
        </span>
      </Button>
      <SparkStreakCalendar
        open={streakCalendarOpen}
        onClose={() => setStreakCalendarOpen(false)}
        streak={streak}
        calendar={data.participationCalendar}
      />
    </main>
  );
};

export default StudentSparkPage;
