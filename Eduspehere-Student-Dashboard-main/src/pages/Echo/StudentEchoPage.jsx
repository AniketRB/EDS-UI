import {
  getClassEchoFeed,
  getOwnEchoes,
  getSchoolEchoFeed,
  submitStudentEcho,
} from "@/api/echo.api";
import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import ReadOnlyPreviewNotice from "@/components/common/ReadOnlyPreviewNotice";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import {
  echoCategories,
  echoCategoryLabels,
  echoSubmissionSchema,
} from "@/schemas/echo.schemas";
import { QUERY_KEYS } from "@/utils/api.constants";
import {
  createEchoIdempotencyKey,
  getEchoSubmissionErrorMessage,
  getEchoViewCopy,
} from "@/utils/echo";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  MessageCircleHeart,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import PropTypes from "prop-types";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const statusCopy = {
  UNDER_REVIEW: "Under review",
  NOT_FEATURED: "Not featured",
  ACKNOWLEDGED: "Acknowledged",
  PUBLISHED: "Published",
};

const statusVariant = {
  UNDER_REVIEW: "warning",
  NOT_FEATURED: "secondary",
  ACKNOWLEDGED: "success",
  PUBLISHED: "success",
};
const categoryLabels = echoCategoryLabels;

const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

const TeacherRemark = ({ remark, conductBonus }) => {
  if (!remark && conductBonus === 0) return null;
  return (
    <aside className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-emerald-950">
          {remark ? "Teacher remark" : "Echo points"}
        </p>
        <Badge variant="success">+{conductBonus} points</Badge>
      </div>
      {remark ? (
        <>
          <p className="mt-2 text-sm leading-6 text-emerald-900">
            {remark.text}
          </p>
          <p className="mt-2 text-xs text-emerald-800">
            {remark.teacherName} ·{" "}
            {dateFormatter.format(new Date(remark.createdAt))}
          </p>
        </>
      ) : null}
    </aside>
  );
};

TeacherRemark.propTypes = {
  remark: PropTypes.shape({
    text: PropTypes.string.isRequired,
    teacherName: PropTypes.string.isRequired,
    createdAt: PropTypes.string.isRequired,
  }),
  conductBonus: PropTypes.number.isRequired,
};

const EchoPagination = ({ pagination, onPageChange }) => {
  if (
    pagination.totalPages <= 1 &&
    !pagination.hasPrevious &&
    !pagination.hasNext
  ) {
    return null;
  }
  return (
    <nav
      aria-label="Echo pages"
      className="mt-5 flex items-center justify-between gap-3 border-t pt-4"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!pagination.hasPrevious}
        onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
      >
        <ChevronLeft aria-hidden="true" /> Previous
      </Button>
      <p className="text-xs text-muted-foreground">
        Page {pagination.page} of {pagination.totalPages}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!pagination.hasNext}
        onClick={() => onPageChange(pagination.page + 1)}
      >
        Next <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  );
};

EchoPagination.propTypes = {
  pagination: PropTypes.shape({
    page: PropTypes.number.isRequired,
    totalPages: PropTypes.number.isRequired,
    hasPrevious: PropTypes.bool.isRequired,
    hasNext: PropTypes.bool.isRequired,
  }).isRequired,
  onPageChange: PropTypes.func.isRequired,
};

const OwnEchoCard = ({ echo }) => (
  <article className="rounded-xl border bg-slate-50 p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-muted-foreground">
          {echo.classSection.displayName} ·{" "}
          {dateFormatter.format(new Date(echo.createdAt))}
        </p>
      </div>
      <Badge variant={statusVariant[echo.displayStatus]}>
        {statusCopy[echo.displayStatus]}
      </Badge>
      <Badge variant="outline">{categoryLabels[echo.category]}</Badge>
    </div>
    <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-800">
      {echo.text}
    </p>
    {echo.displayStatus === "UNDER_REVIEW" ? (
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        Your class teacher is reviewing this named reflection.
      </p>
    ) : null}
    {echo.displayStatus === "NOT_FEATURED" ? (
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        This reflection is not included in the school feed.
      </p>
    ) : null}
    {echo.displayStatus === "ACKNOWLEDGED" ? (
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        Your Class Teacher acknowledged this reflection. It remains private and
        is not included on either wall.
      </p>
    ) : null}
    <TeacherRemark remark={echo.remark} conductBonus={echo.conductBonus} />
  </article>
);

OwnEchoCard.propTypes = {
  echo: PropTypes.shape({
    text: PropTypes.string.isRequired,
    category: PropTypes.oneOf(echoCategories).isRequired,
    displayStatus: PropTypes.oneOf([
      "UNDER_REVIEW",
      "NOT_FEATURED",
      "ACKNOWLEDGED",
      "PUBLISHED",
    ]).isRequired,
    conductBonus: PropTypes.number.isRequired,
    createdAt: PropTypes.string.isRequired,
    classSection: PropTypes.shape({ displayName: PropTypes.string.isRequired })
      .isRequired,
    remark: PropTypes.object,
  }).isRequired,
};

const FeedEchoCard = ({ echo }) => (
  <article className="rounded-xl border bg-white p-4 shadow-sm sm:p-5">
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar className="size-10 border bg-slate-100">
          {echo.avatarUrl ? (
            <AvatarImage
              src={echo.avatarUrl}
              alt=""
              referrerPolicy="no-referrer"
            />
          ) : null}
          <AvatarFallback>{initials(echo.studentName)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{echo.studentName}</h3>
          <p className="truncate text-xs text-muted-foreground">
            {echo.classSection.displayName} ·{" "}
            {dateFormatter.format(new Date(echo.moderatedAt))}
          </p>
        </div>
      </div>
      <Badge variant="success">Published</Badge>
    </div>
    <Badge variant="outline" className="mt-3">
      {categoryLabels[echo.category]}
    </Badge>
    <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-800">
      {echo.text}
    </p>
    <TeacherRemark remark={echo.remark} conductBonus={echo.conductBonus} />
  </article>
);

FeedEchoCard.propTypes = {
  echo: PropTypes.shape({
    text: PropTypes.string.isRequired,
    category: PropTypes.oneOf(echoCategories).isRequired,
    studentName: PropTypes.string.isRequired,
    avatarUrl: PropTypes.string,
    moderatedAt: PropTypes.string.isRequired,
    conductBonus: PropTypes.number.isRequired,
    classSection: PropTypes.shape({ displayName: PropTypes.string.isRequired })
      .isRequired,
    remark: PropTypes.object,
  }).isRequired,
};

const EchoListState = ({ query, view, onRetry, onPageChange }) => {
  const viewCopy = getEchoViewCopy(view);

  if (query.isLoading) {
    return (
      <div
        className="flex min-h-52 items-center justify-center gap-3"
        role="status"
      >
        <LoadingSpinner /> {viewCopy.loading}
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="p-8 text-center">
        <CircleAlert
          className="mx-auto size-9 text-red-600"
          aria-hidden="true"
        />
        <h3 className="mt-3 font-semibold">Echoes unavailable</h3>
        <p className="mt-2 text-sm text-muted-foreground" role="alert">
          {viewCopy.error}
        </p>
        <Button type="button" className="mt-4" onClick={onRetry}>
          <RefreshCw aria-hidden="true" /> Retry
        </Button>
      </div>
    );
  }

  const { items, pagination } = query.data;
  return (
    <>
      {items.length ? (
        <div
          className={
            view === "mine" ? "space-y-4" : "grid gap-4 lg:grid-cols-2"
          }
        >
          {items.map((echo) =>
            view === "mine" ? (
              <OwnEchoCard key={echo.id} echo={echo} />
            ) : (
              <FeedEchoCard key={echo.id} echo={echo} />
            ),
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed bg-slate-50 p-8 text-center">
          <MessageCircleHeart
            className="mx-auto size-9 text-muted-foreground"
            aria-hidden="true"
          />
          <h3 className="mt-3 font-semibold">{viewCopy.emptyTitle}</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {viewCopy.emptyDescription}
          </p>
        </div>
      )}
      <EchoPagination pagination={pagination} onPageChange={onPageChange} />
    </>
  );
};

EchoListState.propTypes = {
  query: PropTypes.shape({
    isLoading: PropTypes.bool.isRequired,
    isError: PropTypes.bool.isRequired,
    data: PropTypes.shape({
      items: PropTypes.array.isRequired,
      pagination: PropTypes.object.isRequired,
    }),
  }).isRequired,
  view: PropTypes.oneOf(["mine", "class", "school"]).isRequired,
  onRetry: PropTypes.func.isRequired,
  onPageChange: PropTypes.func.isRequired,
};

const StudentEchoPage = () => {
  const { context, capability } = useSchoolContext();
  const { isReadOnly } = useViewingAs();
  const echoCapability = capability("echo");
  const queryClient = useQueryClient();
  const pendingSubmission = useRef(null);
  const [view, setView] = useState("mine");
  const viewCopy = getEchoViewCopy(view);
  const [ownPage, setOwnPage] = useState(1);
  const [classPage, setClassPage] = useState(1);
  const [feedPage, setFeedPage] = useState(1);
  const form = useForm({
    resolver: zodResolver(echoSubmissionSchema),
    defaultValues: { category: "REFLECTION", text: "" },
  });

  const ownQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.ECHO, "mine", ownPage],
    queryFn: () => getOwnEchoes(ownPage),
    enabled: echoCapability.available && view === "mine",
    retry: false,
  });
  const feedQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.ECHO, "feed", feedPage],
    queryFn: () => getSchoolEchoFeed(feedPage),
    enabled: echoCapability.available && view === "school",
    retry: false,
  });
  const classFeedQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.ECHO, "class-feed", classPage],
    queryFn: () => getClassEchoFeed(classPage),
    enabled: echoCapability.available && view === "class",
    retry: false,
  });
  const submissionMutation = useMutation({
    mutationFn: (values) => {
      const parsed = echoSubmissionSchema.parse(values);
      if (
        pendingSubmission.current?.text !== parsed.text ||
        pendingSubmission.current?.category !== parsed.category
      ) {
        pendingSubmission.current = {
          text: parsed.text,
          category: parsed.category,
          idempotencyKey: createEchoIdempotencyKey(),
        };
      }
      return submitStudentEcho({
        values: parsed,
        idempotencyKey: pendingSubmission.current.idempotencyKey,
      });
    },
    onSuccess: () => {
      pendingSubmission.current = null;
      form.reset({ category: "REFLECTION", text: "" });
      void queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.ECHO, "mine"],
      });
      void queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.GROWTH],
      });
      void queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.STUDENT_PROFILE],
      });
    },
    onError: (error) => {
      if (/already used for another Echo/i.test(error?.message || "")) {
        pendingSubmission.current = null;
      }
    },
  });

  if (!echoCapability.available) {
    return <FeatureUnavailable capabilityKey="echo" title="Echo" />;
  }

  const activeQuery =
    view === "mine" ? ownQuery : view === "class" ? classFeedQuery : feedQuery;
  const setActivePage =
    view === "mine"
      ? setOwnPage
      : view === "class"
        ? setClassPage
        : setFeedPage;

  return (
    <main className="space-y-6 p-4 sm:p-6">
      <section className="student-hero student-hero--echo p-5 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-violet-200">
              {context.school.name}
            </p>
            <h1 className="mt-2 text-3xl font-semibold">Echo</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-violet-100">
              A named reflection space for students in grades enabled by your
              school. Your current student and class identity are attached by
              the school.
            </p>
          </div>
          <div className="flex max-w-sm items-start gap-3 rounded-xl border border-white/20 bg-white/10 p-4 text-sm leading-6 backdrop-blur">
            <ShieldCheck
              className="mt-0.5 size-5 shrink-0 text-violet-200"
              aria-hidden="true"
            />
            <p>
              A class teacher reviews each Echo before it can appear in the
              authenticated school feed.
            </p>
          </div>
        </div>
      </section>

      {isReadOnly ? (
        <ReadOnlyPreviewNotice
          title="Echo submission is disabled"
          message="Existing student Echoes and the moderated school feed remain available in this read-only support preview."
        />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                <Sparkles className="size-5" aria-hidden="true" />
              </span>
              <div>
                <CardTitle>
                  <h2>Share a named reflection</h2>
                </CardTitle>
                <CardDescription className="mt-1 leading-5">
                  Submitted as {context.user.fullName || "your student account"}
                  . A retry safely returns the first stored Echo without
                  creating a duplicate.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form
                className="space-y-4"
                onSubmit={form.handleSubmit((values) =>
                  submissionMutation.mutate(values),
                )}
              >
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Echo category</FormLabel>
                      <FormControl>
                        <select
                          {...field}
                          disabled={submissionMutation.isPending}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {echoCategories.map((category) => (
                            <option key={category} value={category}>
                              {categoryLabels[category]}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="text"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between gap-3">
                        <FormLabel>Your Echo</FormLabel>
                        <span className="text-xs text-muted-foreground">
                          {field.value.length}/3000
                        </span>
                      </div>
                      <FormControl>
                        <textarea
                          {...field}
                          rows={6}
                          maxLength={3000}
                          className="w-full resize-y rounded-md border border-input bg-white px-3 py-2 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          placeholder="What did you learn, notice, try, or contribute?"
                          onChange={(event) => {
                            field.onChange(event);
                            if (
                              submissionMutation.isError ||
                              submissionMutation.isSuccess
                            ) {
                              submissionMutation.reset();
                            }
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {submissionMutation.isError ? (
                  <p
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                    role="alert"
                  >
                    {getEchoSubmissionErrorMessage(submissionMutation.error)}
                  </p>
                ) : null}
                {submissionMutation.isSuccess ? (
                  <div
                    className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
                    role="status"
                  >
                    <p className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                      Echo stored · Under review
                    </p>
                    <p className="mt-1 leading-5">
                      {submissionMutation.data.idempotentReplay
                        ? "Your original Echo was already stored; no duplicate was created."
                        : `Your Echo is now under review and received +${submissionMutation.data.echo.conductBonus} points.`}
                    </p>
                  </div>
                ) : null}

                <Button type="submit" disabled={submissionMutation.isPending}>
                  {submissionMutation.isPending ? (
                    <LoadingSpinner spinnerColor="text-white" />
                  ) : (
                    <Send aria-hidden="true" />
                  )}
                  {submissionMutation.isPending
                    ? "Submitting..."
                    : submissionMutation.isError
                      ? "Try again safely"
                      : "Submit Echo"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <CardTitle>
                <h2>{viewCopy.title}</h2>
              </CardTitle>
              <CardDescription className="mt-1 leading-5">
                {viewCopy.subtitle}
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => activeQuery.refetch()}
              disabled={activeQuery.isFetching}
            >
              <RefreshCw aria-hidden="true" />
              {activeQuery.isFetching ? "Refreshing..." : "Refresh"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <WorkspaceTabsList aria-label="Echo views" className="mb-5">
            <WorkspaceTabsTrigger
              id="mine-echoes-tab"
              active={view === "mine"}
              aria-controls="echoes-panel"
              onClick={() => setView("mine")}
            >
              My Echoes
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger
              id="class-echoes-tab"
              active={view === "class"}
              aria-controls="echoes-panel"
              onClick={() => setView("class")}
            >
              Class Echoes
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger
              id="school-echoes-tab"
              active={view === "school"}
              aria-controls="echoes-panel"
              onClick={() => setView("school")}
            >
              School Echoes
            </WorkspaceTabsTrigger>
          </WorkspaceTabsList>
          <div
            id="echoes-panel"
            role="tabpanel"
            aria-labelledby={`${view}-echoes-tab`}
          >
            <EchoListState
              query={activeQuery}
              view={view}
              onRetry={() => activeQuery.refetch()}
              onPageChange={setActivePage}
            />
          </div>
        </CardContent>
      </Card>
    </main>
  );
};

export default StudentEchoPage;
