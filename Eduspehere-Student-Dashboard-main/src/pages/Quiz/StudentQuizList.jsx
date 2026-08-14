import { getStudentQuizzes } from "@/api/quiz.api";
import FeatureUnavailable from "@/components/common/FeatureUnavailable";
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
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { useViewingAs } from "@/hooks/useViewingAs";
import { QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/nav.constant";
import { QUIZ_STATES } from "@/utils/quiz";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  LockKeyhole,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const stateLabels = {
  PENDING: "Pending",
  ATTEMPTED: "Attempted",
  MISSED: "Missed",
};

const stateVariants = {
  PENDING: "warning",
  ATTEMPTED: "success",
  MISSED: "destructive",
};

const errorMessage = (error) =>
  error?.message ||
  error?.errors?.[0]?.message ||
  "Quizzes could not be loaded";

const StudentQuizList = () => {
  const { context, capability } = useSchoolContext();
  const { isReadOnly } = useViewingAs();
  const quizCapability = capability("quizzes");
  const [activeState, setActiveState] = useState("PENDING");
  const quizzesQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.QUIZZES, "ALL"],
    queryFn: () => getStudentQuizzes("ALL"),
    enabled: quizCapability.available,
    retry: false,
  });

  if (!quizCapability.available) {
    return <FeatureUnavailable capabilityKey="quizzes" title="Quizzes" />;
  }

  const data = quizzesQuery.data;
  const visibleQuizzes =
    data?.items.filter((quiz) => quiz.state === activeState) || [];
  const counts = data?.counts || { pending: 0, attempted: 0, missed: 0 };

  return (
    <main className="space-y-6 p-4 sm:p-6">
      <section className="feature-heading feature-heading--quiz">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-200 text-amber-800">
            <ClipboardList aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-amber-800">
              {context.school.name}
            </p>
            <h1 className="mt-1 text-3xl font-semibold text-gray-950">
              My quizzes
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Only quizzes for your current class appear here. Your score is
              private; this page never displays peer attempts or peer scores.
            </p>
          </div>
        </div>
      </section>

      {isReadOnly ? (
        <ReadOnlyPreviewNotice
          title="Quiz attempts are disabled"
          message="Assigned quizzes and stored results remain visible, but support preview cannot start or submit an attempt for the student."
        />
      ) : null}

      <nav aria-label="Quiz lifecycle" className="grid gap-2 sm:grid-cols-3">
        {QUIZ_STATES.map((state) => {
          const count = counts[state.toLowerCase()];
          return (
            <Button
              key={state}
              type="button"
              variant={activeState === state ? "default" : "outline"}
              aria-pressed={activeState === state}
              onClick={() => setActiveState(state)}
              className="justify-between"
            >
              {stateLabels[state]}
              <span aria-label={`${count} quizzes`}>{count}</span>
            </Button>
          );
        })}
      </nav>

      {quizzesQuery.isLoading ? (
        <div
          className="flex min-h-64 items-center justify-center gap-3"
          role="status"
        >
          <LoadingSpinner /> Loading your quizzes...
        </div>
      ) : quizzesQuery.isError ? (
        <Card>
          <CardContent className="p-8 text-center">
            <CircleAlert
              className="mx-auto size-8 text-red-600"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-semibold">Quiz list unavailable</h2>
            <p className="mt-2 text-sm text-muted-foreground" role="alert">
              {errorMessage(quizzesQuery.error)}
            </p>
            <Button
              type="button"
              className="mt-4"
              onClick={() => quizzesQuery.refetch()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : visibleQuizzes.length ? (
        <section
          aria-label={`${stateLabels[activeState]} quizzes`}
          className="grid gap-4 lg:grid-cols-2"
        >
          {visibleQuizzes.map((quiz) => (
            <Card key={quiz.id} className="flex flex-col">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={stateVariants[quiz.state]}>
                    {stateLabels[quiz.state]}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {quiz.totalMarks} marks
                  </span>
                </div>
                <CardTitle className="pt-2">{quiz.title}</CardTitle>
                <CardDescription>
                  {quiz.subject?.name || "School quiz"} ·{" "}
                  {quiz.classSection.displayName}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col">
                {quiz.description ? (
                  <p className="text-sm leading-6 text-gray-700">
                    {quiz.description}
                  </p>
                ) : null}
                <div className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
                  <CalendarClock
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Deadline {dateFormatter.format(new Date(quiz.deadline))}
                  </span>
                </div>
                {quiz.state === "ATTEMPTED" && quiz.attempt ? (
                  <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-950">
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                      Score {quiz.attempt.score}/{quiz.attempt.maxScore}
                    </div>
                    {!quiz.answerKeyUnlocked ? (
                      <p className="mt-1 flex items-center gap-2 text-xs">
                        <LockKeyhole className="size-3" aria-hidden="true" />
                        Answer key unlocks{" "}
                        {dateFormatter.format(new Date(quiz.answerKeyUnlockAt))}
                      </p>
                    ) : null}
                  </div>
                ) : null}
                <div className="mt-auto pt-5">
                  {quiz.state === "PENDING" && !isReadOnly ? (
                    <Button asChild className="w-full sm:w-auto">
                      <Link
                        to={routes.FEATURES.QUIZZES.getAttemptPath(quiz.id)}
                      >
                        Attempt now
                      </Link>
                    </Button>
                  ) : quiz.state === "PENDING" ? (
                    <p className="text-sm font-medium text-amber-800">
                      Attempt disabled in read-only preview.
                    </p>
                  ) : quiz.state === "ATTEMPTED" ? (
                    <Button
                      asChild
                      variant="outline"
                      className="w-full sm:w-auto"
                    >
                      <Link to={routes.FEATURES.QUIZZES.getResultPath(quiz.id)}>
                        View my result
                      </Link>
                    </Button>
                  ) : (
                    <p className="text-sm font-medium text-red-700">
                      The deadline passed without a submitted attempt.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <ClipboardList
              className="mx-auto size-8 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-semibold">
              No {stateLabels[activeState].toLowerCase()} quizzes
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {activeState === "PENDING"
                ? "You are caught up. New published quizzes for your class will appear here."
                : `You do not have any ${stateLabels[activeState].toLowerCase()} quizzes.`}
            </p>
          </CardContent>
        </Card>
      )}
    </main>
  );
};

export default StudentQuizList;
