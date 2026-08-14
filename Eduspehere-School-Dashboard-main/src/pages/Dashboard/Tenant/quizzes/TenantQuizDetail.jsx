/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import { routes } from "@/utils/app.constants";
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  BarChart3,
  BellRing,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileQuestion,
  Loader2,
  Pencil,
  Search,
  Send,
  Settings2,
  UserRoundCheck,
  UsersRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import TenantQuizActionDialog from "./components/TenantQuizActionDialog";
import { QuizRichText } from "./components/QuizRichText";
import {
  useDuplicateTenantQuiz,
  useTenantQuizAnalytics,
} from "./hooks/useTenantQuizzes";
import {
  canAccessTenantQuizzes,
  formatTenantQuizDate,
  getTenantQuizErrorMessage,
  tenantQuizLifecycleLabels,
} from "./utils/tenantQuizzes.utils";

const PARTICIPANT_PAGE_SIZE = 20;
const allowedTabs = new Set([
  "overview",
  "participants",
  "questions",
  "settings",
]);

const Metric = ({ label, value, helper, icon: Icon }) => (
  <Card className="min-w-0 shadow-none">
    <CardContent className="flex min-h-28 items-start gap-3 p-5">
      <span className="rounded-lg border border-[#e6d3c6] bg-[#f6ece5] p-2 text-[#8b513b]">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        <p className="text-sm font-medium">{label}</p>
        <p className="mt-1 text-xs text-muted-foreground">{helper}</p>
      </div>
    </CardContent>
  </Card>
);

const Detail = ({ label, children }) => (
  <div>
    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {label}
    </dt>
    <dd className="mt-1 break-words text-sm font-medium">{children || "—"}</dd>
  </div>
);

const participantStatus = {
  SUBMITTED: { label: "Submitted", variant: "success" },
  IN_PROGRESS: { label: "In progress", variant: "secondary" },
  NOT_STARTED: { label: "Not started", variant: "outline" },
};

const ParticipantBadge = ({ status }) => {
  const config = participantStatus[status] ?? participantStatus.NOT_STARTED;
  return <Badge variant={config.variant}>{config.label}</Badge>;
};

const QuizDetailSkeleton = () => (
  <div className="space-y-5" aria-label="Loading quiz details">
    <div className="h-40 animate-pulse rounded-2xl bg-muted" />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="h-28 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
    <div className="h-12 animate-pulse rounded-xl bg-muted" />
    <div className="h-80 animate-pulse rounded-xl bg-muted" />
  </div>
);

const TenantQuizDetail = () => {
  const { quizId } = useParams();
  const { tenantContext } = useOutletContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [pendingAction, setPendingAction] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice ?? null);
  const [participantSearch, setParticipantSearch] = useState("");
  const [participantFilter, setParticipantFilter] = useState("ALL");
  const [participantPage, setParticipantPage] = useState(1);
  const authorized = canAccessTenantQuizzes(tenantContext);
  const query = useTenantQuizAnalytics(quizId, authorized);
  const duplicateMutation = useDuplicateTenantQuiz();
  const data = query.data;
  const quiz = data?.quiz;
  const requestedTab = searchParams.get("tab");
  const activeTab = allowedTabs.has(requestedTab) ? requestedTab : "overview";

  const participants = useMemo(() => {
    const search = participantSearch.trim().toLowerCase();
    return (data?.participantTable ?? []).filter((student) => {
      const matchesStatus =
        participantFilter === "ALL" || student.status === participantFilter;
      const matchesSearch =
        !search ||
        student.fullName?.toLowerCase().includes(search) ||
        student.rollNo?.toLowerCase().includes(search);
      return matchesStatus && matchesSearch;
    });
  }, [data?.participantTable, participantFilter, participantSearch]);

  const participantPages = Math.max(
    1,
    Math.ceil(participants.length / PARTICIPANT_PAGE_SIZE),
  );
  const visibleParticipants = participants.slice(
    (participantPage - 1) * PARTICIPANT_PAGE_SIZE,
    participantPage * PARTICIPANT_PAGE_SIZE,
  );

  useEffect(() => {
    setParticipantPage(1);
  }, [participantFilter, participantSearch]);

  useEffect(() => {
    if (participantPage > participantPages) {
      setParticipantPage(participantPages);
    }
  }, [participantPage, participantPages]);

  useEffect(() => {
    if (!location.state?.notice) return;
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: null,
    });
  }, [location.pathname, location.search, location.state, navigate]);

  if (!authorized) return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  if (query.isLoading) return <QuizDetailSkeleton />;
  if (query.isError) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" className="-ml-3 w-fit">
          <Link to={routes.TENANT.routes.quizzes.path}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to quizzes
          </Link>
        </Button>
        <TenantErrorState
          error={query.error}
          onRetry={query.refetch}
          title="Quiz details are unavailable"
        />
      </div>
    );
  }
  if (!quiz) {
    return <Navigate to={routes.TENANT.routes.quizzes.path} replace />;
  }

  const lifecycleLabel =
    tenantQuizLifecycleLabels[quiz.lifecycleState] || quiz.lifecycleState;

  const changeTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === "overview") next.delete("tab");
    else next.set("tab", tab);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="min-w-0 space-y-5 pb-8">
      <Button asChild variant="ghost" className="-ml-3 w-fit">
        <Link to={routes.TENANT.routes.quizzes.path}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to quizzes
        </Link>
      </Button>

      <section className="overflow-hidden rounded-2xl border border-[#d9c2b2] bg-card shadow-sm">
        <div className="bg-[linear-gradient(118deg,#6b4034_0%,#a6533d_62%,#b9763b_125%)] p-5 text-white sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Badge className="border-white/25 bg-white/15 text-white hover:bg-white/15">
                  {lifecycleLabel}
                </Badge>
                <span className="text-sm text-white/80">
                  {quiz.classSection?.displayName}
                  {quiz.subject?.name ? ` · ${quiz.subject.name}` : ""}
                </span>
              </div>
              <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">
                {quiz.title}
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-white/80">
                {quiz.description || "No quiz description was added."}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {quiz.editPolicy?.canEdit ? (
                <Button
                  asChild
                  type="button"
                  variant="secondary"
                  className="gap-2"
                >
                  <Link to={routes.TENANT.routes.quizEditor.getPath(quiz.id)}>
                    <Pencil className="h-4 w-4" />
                    {quiz.editPolicy.canEditAssessment
                      ? "Edit quiz"
                      : "Edit configuration"}
                  </Link>
                </Button>
              ) : null}
              {quiz.editPolicy?.canDuplicate ? (
                <Button
                  type="button"
                  className="gap-2 border border-white/30 bg-transparent text-white hover:bg-white/10"
                  disabled={duplicateMutation.isPending}
                  onClick={async () => {
                    try {
                      const duplicated = await duplicateMutation.mutateAsync({
                        quizId: quiz.id,
                        expectedUpdatedAt: quiz.updatedAt,
                      });
                      navigate(
                        routes.TENANT.routes.quizEditor.getPath(duplicated.id),
                      );
                    } catch {
                      // The inline error keeps the source page intact for retry.
                    }
                  }}
                >
                  {duplicateMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  Duplicate
                </Button>
              ) : null}
              {quiz.lifecycleState === "DRAFT" ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="gap-2"
                  onClick={() => setPendingAction("PUBLISH")}
                >
                  <Send className="h-4 w-4" />{" "}
                  {quiz.availableFrom &&
                  new Date(quiz.availableFrom) > new Date()
                    ? "Schedule"
                    : "Publish"}
                </Button>
              ) : null}
              {quiz.lifecycleState === "ACTIVE" ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="gap-2"
                  onClick={() => setPendingAction("REMIND")}
                >
                  <BellRing className="h-4 w-4" /> Remind pending
                </Button>
              ) : null}
              {quiz.lifecycleState !== "ARCHIVED" ? (
                <Button
                  type="button"
                  className="gap-2 border border-white/30 bg-transparent text-white hover:bg-white/10"
                  onClick={() => setPendingAction("ARCHIVE")}
                >
                  <Archive className="h-4 w-4" /> Archive
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}
      {duplicateMutation.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>The quiz could not be duplicated</AlertTitle>
          <AlertDescription>
            {getTenantQuizErrorMessage(duplicateMutation.error)}
          </AlertDescription>
        </Alert>
      ) : null}

      <section
        className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Quiz summary"
      >
        <Metric
          icon={UsersRound}
          label="Eligible students"
          value={data.totalStudents}
          helper="Current class enrollment"
        />
        <Metric
          icon={UserRoundCheck}
          label="Submitted"
          value={data.attemptedCount}
          helper={`${data.attemptRate}% response rate`}
        />
        <Metric
          icon={Loader2}
          label="In progress"
          value={data.inProgressCount ?? 0}
          helper={`${data.notStartedCount ?? 0} not started`}
        />
        <Metric
          icon={BarChart3}
          label="Class average"
          value={`${data.averageScorePercentage}%`}
          helper="Completed submissions"
        />
      </section>

      <Tabs value={activeTab} onValueChange={changeTab}>
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="overview" icon={<BarChart3 />}>
            Overview
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="participants" icon={<UsersRound />}>
            Participants
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="questions" icon={<FileQuestion />}>
            Questions
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="settings" icon={<Settings2 />}>
            Settings
          </WorkspaceTabsTrigger>
        </WorkspaceTabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid min-w-0 gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>Participation</CardTitle>
                <CardDescription>
                  Completed submissions against current enrollment.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span>{data.attemptedCount} submitted</span>
                    <strong>{data.attemptRate}%</strong>
                  </div>
                  <Progress value={data.attemptRate} />
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Detail label="Submitted">{data.attemptedCount}</Detail>
                  <Detail label="In progress">
                    {data.inProgressCount ?? 0}
                  </Detail>
                  <Detail label="Not started">
                    {data.notStartedCount ?? 0}
                  </Detail>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => changeTab("participants")}
                >
                  View participant list
                </Button>
              </CardContent>
            </Card>

            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>Score distribution</CardTitle>
                <CardDescription>
                  Based only on submitted attempts.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {(data.scoreDistribution ?? []).map((bucket) => (
                  <div key={bucket.label}>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span>{bucket.label}%</span>
                      <strong>{bucket.count}</strong>
                    </div>
                    <Progress
                      value={
                        data.attemptedCount
                          ? (bucket.count / data.attemptedCount) * 100
                          : 0
                      }
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>At a glance</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <Detail label="Questions">{quiz.questionCount}</Detail>
                <Detail label="Total marks">{quiz.totalMarks}</Detail>
                <Detail label="Deadline">
                  {formatTenantQuizDate(quiz.deadline)}
                </Detail>
                <Detail label="Answer reveal">
                  {formatTenantQuizDate(quiz.answerKeyUnlockAt)}
                </Detail>
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="participants" className="mt-4">
          <Card className="min-w-0 shadow-none">
            <CardHeader>
              <CardTitle>Participant activity</CardTitle>
              <CardDescription>
                Search the current class roster and distinguish submitted,
                in-progress, and not-started students.
              </CardDescription>
            </CardHeader>
            <CardContent className="min-w-0 space-y-4">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
                <div className="relative min-w-0">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={participantSearch}
                    onChange={(event) =>
                      setParticipantSearch(event.target.value)
                    }
                    className="pl-9"
                    placeholder="Search name or roll number"
                    aria-label="Search quiz participants"
                  />
                </div>
                <Select
                  value={participantFilter}
                  onValueChange={setParticipantFilter}
                >
                  <SelectTrigger aria-label="Filter participant status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All statuses</SelectItem>
                    <SelectItem value="SUBMITTED">Submitted</SelectItem>
                    <SelectItem value="IN_PROGRESS">In progress</SelectItem>
                    <SelectItem value="NOT_STARTED">Not started</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3 md:hidden">
                {visibleParticipants.map((student) => (
                  <div
                    key={student.studentId}
                    className="rounded-xl border p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          className="font-medium hover:underline"
                          to={routes.TENANT.routes.studentProfile.getPath(
                            student.studentUserId,
                          )}
                        >
                          {student.fullName}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          Roll no. {student.rollNo || "not recorded"}
                        </p>
                      </div>
                      <ParticipantBadge status={student.status} />
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {student.status === "SUBMITTED"
                        ? `${student.score} / ${student.maxScore} · ${student.percentage}%`
                        : student.status === "IN_PROGRESS"
                          ? `Started ${formatTenantQuizDate(student.startedAt)}`
                          : "No attempt started"}
                    </p>
                  </div>
                ))}
              </div>

              <div className="hidden max-w-full overflow-x-auto rounded-xl border md:block">
                <Table className="min-w-[760px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Roll no.</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Score</TableHead>
                      <TableHead>Activity</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleParticipants.map((student) => (
                      <TableRow key={student.studentId}>
                        <TableCell className="font-medium">
                          <Link
                            className="hover:underline"
                            to={routes.TENANT.routes.studentProfile.getPath(
                              student.studentUserId,
                            )}
                          >
                            {student.fullName}
                          </Link>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {student.rollNo || "—"}
                        </TableCell>
                        <TableCell>
                          <ParticipantBadge status={student.status} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {student.status === "SUBMITTED"
                            ? `${student.score} / ${student.maxScore} (${student.percentage}%)`
                            : "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {student.status === "SUBMITTED"
                            ? formatTenantQuizDate(student.submittedAt)
                            : student.status === "IN_PROGRESS"
                              ? formatTenantQuizDate(student.startedAt)
                              : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {!visibleParticipants.length ? (
                <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  No participants match this search and status.
                </div>
              ) : null}

              <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  {participants.length} participant
                  {participants.length === 1 ? "" : "s"} · Page{" "}
                  {participantPage} of {participantPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={participantPage === 1}
                    onClick={() =>
                      setParticipantPage((page) => Math.max(1, page - 1))
                    }
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={participantPage === participantPages}
                    onClick={() =>
                      setParticipantPage((page) =>
                        Math.min(participantPages, page + 1),
                      )
                    }
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="questions" className="mt-4 space-y-4">
          {(data.questionAnalytics ?? []).map((question, index) => (
            <Card key={question.questionId} className="min-w-0 shadow-none">
              <CardHeader>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <CardTitle className="flex min-w-0 items-start gap-1 text-base">
                      <span className="shrink-0">{index + 1}.</span>
                      <QuizRichText html={question.text} className="min-w-0 font-semibold" />
                    </CardTitle>
                    <CardDescription>
                      {question.points} point
                      {question.points === 1 ? "" : "s"} ·{" "}
                      {question.answerCount} submitted answers
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      question.errorRate >= 50 ? "destructive" : "secondary"
                    }
                  >
                    {question.errorRate}% error rate
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {question.imageAsset ? (
                  <img
                    src={question.imageAsset.url}
                    alt={`Question ${index + 1}`}
                    className="max-h-72 w-full rounded-xl border object-contain"
                  />
                ) : null}
                <div className="grid min-w-0 gap-3 md:grid-cols-2">
                  {(question.options ?? []).map((option) => (
                    <div
                      key={option.id}
                      className={`min-w-0 rounded-xl border p-3 ${
                        option.isCorrect
                          ? "border-emerald-300 bg-emerald-50/70"
                          : ""
                      }`}
                    >
                      {option.imageAsset ? (
                        <img
                          src={option.imageAsset.url}
                          alt={option.text || "Answer option"}
                          className="mb-3 max-h-40 w-full rounded-lg border object-contain"
                        />
                      ) : null}
                      <div className="flex items-start justify-between gap-3">
                        <span className="min-w-0 break-words text-sm font-medium">
                          {option.text || "Image option"}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {option.selectionCount} · {option.selectionRate}%
                        </span>
                      </div>
                      {option.isCorrect ? (
                        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                          answer
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
                {question.explanation ? (
                  <div className="rounded-lg bg-muted/40 p-3 text-sm">
                    <span className="font-medium">Explanation:</span>{" "}
                    {question.explanation}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="settings" className="mt-4">
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4" /> Schedule and access
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-5 sm:grid-cols-2">
                  <Detail label="Class">
                    {quiz.classSection?.displayName}
                  </Detail>
                  <Detail label="Subject">
                    {quiz.subject?.name || "General"}
                  </Detail>
                  <Detail label="Submission deadline">
                    {formatTenantQuizDate(quiz.deadline)}
                  </Detail>
                  <Detail label="Available from">
                    {quiz.availableFrom
                      ? formatTenantQuizDate(quiz.availableFrom)
                      : "Immediately after publishing"}
                  </Detail>
                  <Detail label="Answer key reveal">
                    {formatTenantQuizDate(quiz.answerKeyUnlockAt)}
                  </Detail>
                </dl>
              </CardContent>
            </Card>
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpenCheck className="h-4 w-4" /> Instructions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                  {quiz.instructions || "No instructions were added."}
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4" /> Quiz record
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-5 sm:grid-cols-2">
                  <Detail label="Created">
                    {formatTenantQuizDate(quiz.createdAt)}
                  </Detail>
                  <Detail label="Last updated">
                    {formatTenantQuizDate(quiz.updatedAt)}
                  </Detail>
                  <Detail label="Questions">{quiz.questionCount}</Detail>
                  <Detail label="Total marks">{quiz.totalMarks}</Detail>
                </dl>
              </CardContent>
            </Card>
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>Answer visibility</CardTitle>
                <CardDescription>
                  Correct answers stay protected until the configured reveal
                  time.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Badge variant={quiz.answerKeyUnlocked ? "success" : "outline"}>
                  {quiz.answerKeyUnlocked ? "Answer key visible" : "Locked"}
                </Badge>
                <p className="text-sm leading-6 text-muted-foreground">
                  {quiz.answerKeyUnlocked
                    ? "The configured reveal time has passed. Submitted students may now see the answer key."
                    : `The answer key unlocks ${formatTenantQuizDate(
                        quiz.answerKeyUnlockAt,
                      )}.`}
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <TenantQuizActionDialog
        quiz={quiz}
        action={pendingAction}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        onCompleted={(nextNotice) => {
          const completedAction = pendingAction;
          setNotice(nextNotice);
          setPendingAction(null);
          query.refetch();
          if (completedAction === "ARCHIVE") {
            navigate(routes.TENANT.routes.quizzes.path, {
              state: { notice: nextNotice },
            });
          }
        }}
      />
    </div>
  );
};

export default TenantQuizDetail;
