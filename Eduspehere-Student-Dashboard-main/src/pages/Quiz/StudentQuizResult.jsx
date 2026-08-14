import { getStudentQuizResult } from "@/api/quiz.api";
import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import ResponseExperienceFeedback from "@/components/feedback/ResponseExperienceFeedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { cn } from "@/lib/utils";
import { QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/nav.constant";
import { htmlToPlainText } from "@/utils/safe-content";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  CircleAlert,
  LockKeyhole,
  RefreshCcw,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import QuizRichText from "./components/QuizRichText";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const errorMessage = (error) =>
  error?.message ||
  error?.errors?.[0]?.message ||
  "Your result could not be loaded";

const StudentQuizResult = () => {
  const { quizId = "" } = useParams();
  const { capability } = useSchoolContext();
  const quizCapability = capability("quizzes");
  const validQuizId = UUID_PATTERN.test(quizId);
  const resultQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.QUIZZES, "result", quizId],
    queryFn: () => getStudentQuizResult(quizId),
    enabled: quizCapability.available && validQuizId,
    retry: false,
    staleTime: 30_000,
  });

  if (!quizCapability.available) {
    return <FeatureUnavailable capabilityKey="quizzes" title="Quizzes" />;
  }

  if (!validQuizId || resultQuery.isError) {
    return (
      <Card className="m-6">
        <CardContent className="p-8 text-center">
          <CircleAlert
            className="mx-auto size-8 text-red-600"
            aria-hidden="true"
          />
          <h1 className="mt-3 font-semibold">Result unavailable</h1>
          <p className="mt-2 text-sm text-muted-foreground" role="alert">
            {validQuizId
              ? errorMessage(resultQuery.error)
              : "The quiz link is invalid."}
          </p>
          <div className="mt-4 flex justify-center gap-3">
            {validQuizId ? (
              <Button type="button" onClick={() => resultQuery.refetch()}>
                Retry
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link to={routes.FEATURES.QUIZZES.path}>Back to quizzes</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (resultQuery.isLoading) {
    return (
      <div
        className="flex min-h-64 items-center justify-center gap-3"
        role="status"
      >
        <LoadingSpinner /> Loading your result...
      </div>
    );
  }

  const result = resultQuery.data;
  if (!result) return null;
  const percentage = result.maxScore
    ? Math.round((result.score / result.maxScore) * 100)
    : 0;

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <Button asChild variant="ghost" size="sm">
        <Link to={routes.FEATURES.QUIZZES.path}>
          <ArrowLeft aria-hidden="true" /> Back to quizzes
        </Link>
      </Button>

      <section className="rounded-2xl border bg-white p-5 shadow-sm sm:p-7">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">
          My private result
        </p>
        <h1 className="mt-1 text-3xl font-semibold text-gray-950">
          {result.quiz.title}
        </h1>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-primary/10 p-4">
            <p className="text-xs font-medium uppercase text-primary">Score</p>
            <p className="mt-1 text-3xl font-bold text-primary">
              {result.score}/{result.maxScore}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase text-muted-foreground">
              Percentage
            </p>
            <p className="mt-1 text-3xl font-bold">{percentage}%</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase text-muted-foreground">
              Submitted
            </p>
            <p className="mt-2 text-sm font-semibold">
              {dateFormatter.format(new Date(result.submittedAt))}
            </p>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          This is your score only. EduSphere does not show peer scores or rank
          students here.
        </p>
      </section>

      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BrainCircuit className="size-5 text-primary" aria-hidden="true" />
            Overall feedback
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-6 text-slate-800">
            {result.overallFeedback.summary}
          </p>
          {result.answerKey.unlocked &&
          result.overallFeedback.strengths.length ? (
            <div>
              <h2 className="text-sm font-semibold">Strengths</h2>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {result.overallFeedback.strengths.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {result.answerKey.unlocked &&
          result.overallFeedback.areasForImprovement.length ? (
            <div>
              <h2 className="text-sm font-semibold">Focus next</h2>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {result.overallFeedback.areasForImprovement.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="rounded-lg bg-white p-3 text-sm text-slate-700">
            {result.overallFeedback.suggestions[0]}
          </p>
        </CardContent>
      </Card>

      {result.answerKey.unlocked ? (
        <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-950">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-5" aria-hidden="true" /> Answer key
            unlocked
          </div>
          <p className="mt-1">
            You can now review correctness and teacher explanations.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-center gap-2 font-semibold">
            <LockKeyhole className="size-5" aria-hidden="true" /> Answer key
            locked
          </div>
          <p className="mt-1">
            Correct answers and per-question correctness remain hidden until{" "}
            {dateFormatter.format(new Date(result.answerKey.unlockAt))}.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={resultQuery.isFetching}
            onClick={() => resultQuery.refetch()}
          >
            <RefreshCcw aria-hidden="true" />
            {resultQuery.isFetching ? "Checking..." : "Check unlock status"}
          </Button>
        </div>
      )}

      <section aria-labelledby="answer-review-title" className="space-y-4">
        <h2 id="answer-review-title" className="text-2xl font-semibold">
          My answers
        </h2>
        {result.quiz.questions.map((question, index) => (
          <Card key={question.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex min-w-0 items-start gap-1 text-base">
                  <span className="shrink-0">{index + 1}.</span>
                  <QuizRichText html={question.text} className="min-w-0 font-semibold" />
                </CardTitle>
                {result.answerKey.unlocked ? (
                  <Badge
                    variant={question.isCorrect ? "success" : "destructive"}
                  >
                    {question.isCorrect ? "Correct" : "Incorrect"}
                  </Badge>
                ) : (
                  <Badge variant="outline">Review locked</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {question.imageAsset ? (
                <img
                  src={question.imageAsset.url}
                  alt={`Visual for question ${index + 1}: ${htmlToPlainText(question.text)}`}
                  className="mb-4 max-h-80 w-full rounded-xl bg-slate-50 object-contain"
                />
              ) : null}
              {question.options.map((option, optionIndex) => {
                const selected = option.id === question.selectedOptionId;
                const correct =
                  result.answerKey.unlocked &&
                  option.id === question.correctOptionId;
                return (
                  <div
                    key={option.id}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-lg border p-3 text-sm",
                      correct && "border-green-300 bg-green-50",
                      selected && !correct && "border-primary bg-primary/5",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      {option.imageAsset ? (
                        <img
                          src={option.imageAsset.url}
                          alt={
                            option.text ||
                            `Visual answer option ${optionIndex + 1}`
                          }
                          className="mb-2 max-h-48 w-full rounded-lg bg-slate-50 object-contain"
                        />
                      ) : null}
                      {option.text ? <span>{option.text}</span> : null}
                    </span>
                    <span className="flex items-center gap-2 text-xs font-medium">
                      {selected ? "Your answer" : ""}
                      {correct ? (
                        <CheckCircle2
                          className="size-4 text-green-700"
                          aria-label="Correct answer"
                        />
                      ) : null}
                      {selected &&
                      result.answerKey.unlocked &&
                      !question.isCorrect ? (
                        <XCircle
                          className="size-4 text-red-700"
                          aria-label="Incorrect selection"
                        />
                      ) : null}
                    </span>
                  </div>
                );
              })}
              {result.answerKey.unlocked && question.explanation ? (
                <QuizRichText
                  html={question.explanation}
                  className="mt-3 rounded-lg bg-slate-50 p-3 text-sm leading-6 text-gray-700"
                />
              ) : null}
              <ResponseExperienceFeedback
                targetType="QUIZ_QUESTION"
                targetId={question.id}
                compact
              />
            </CardContent>
          </Card>
        ))}
      </section>
    </main>
  );
};

export default StudentQuizResult;
