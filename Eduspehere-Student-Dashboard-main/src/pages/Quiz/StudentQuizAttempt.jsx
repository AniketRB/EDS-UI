import {
  saveStudentQuizAnswer,
  startStudentQuiz,
  submitStudentQuiz,
} from "@/api/quiz.api";
import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import ReadOnlyPreviewNotice from "@/components/common/ReadOnlyPreviewNotice";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { useViewingAs } from "@/hooks/useViewingAs";
import { QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/nav.constant";
import { htmlToPlainText } from "@/utils/safe-content";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Clock3,
  RefreshCw,
  Send,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import QuizRichText from "./components/QuizRichText";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const errorMessage = (error, fallback) =>
  error?.message || error?.errors?.[0]?.message || fallback;

const StudentQuizAttempt = () => {
  const { quizId = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { capability } = useSchoolContext();
  const { isReadOnly } = useViewingAs();
  const quizCapability = capability("quizzes");
  const validQuizId = UUID_PATTERN.test(quizId);
  const form = useForm({ defaultValues: { answers: {} } });
  const initializedAttemptId = useRef(null);
  const saveChains = useRef(new Map());
  const latestSelections = useRef(new Map());
  const [answerSaveStates, setAnswerSaveStates] = useState({});

  const attemptQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.QUIZZES, "attempt", quizId],
    queryFn: () => startStudentQuiz(quizId),
    enabled: quizCapability.available && validQuizId && !isReadOnly,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (attemptQuery.data?.state !== "ATTEMPTED") return;
    queryClient.setQueryData(
      [QUERY_KEYS.SCHOOL.QUIZZES, "result", quizId],
      attemptQuery.data.result,
    );
    navigate(routes.FEATURES.QUIZZES.getResultPath(quizId), { replace: true });
  }, [attemptQuery.data, navigate, queryClient, quizId]);

  useEffect(() => {
    const attemptData = attemptQuery.data;
    if (
      attemptData?.state !== "IN_PROGRESS" ||
      initializedAttemptId.current === attemptData.attempt.id
    ) {
      return;
    }
    const answers = Object.fromEntries(
      attemptData.savedAnswers.map((answer) => [
        answer.questionId,
        answer.selectedOptionId,
      ]),
    );
    initializedAttemptId.current = attemptData.attempt.id;
    latestSelections.current = new Map(Object.entries(answers));
    form.reset({ answers });
    setAnswerSaveStates(
      Object.fromEntries(
        attemptData.savedAnswers.map((answer) => [
          answer.questionId,
          { status: "saved", savedAt: answer.savedAt },
        ]),
      ),
    );
  }, [attemptQuery.data, form]);

  const queueAnswerSave = (question, selectedOptionId) => {
    latestSelections.current.set(question.id, selectedOptionId);
    setAnswerSaveStates((current) => ({
      ...current,
      [question.id]: { status: "saving" },
    }));
    const previous = saveChains.current.get(question.id) || Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(() =>
        saveStudentQuizAnswer({ quizId, question, selectedOptionId }),
      );
    saveChains.current.set(question.id, next);
    next
      .then((result) => {
        if (
          saveChains.current.get(question.id) === next &&
          latestSelections.current.get(question.id) === result.selectedOptionId
        ) {
          saveChains.current.delete(question.id);
          setAnswerSaveStates((current) => ({
            ...current,
            [question.id]: { status: "saved", savedAt: result.savedAt },
          }));
        }
      })
      .catch((error) => {
        if (
          saveChains.current.get(question.id) === next &&
          latestSelections.current.get(question.id) === selectedOptionId
        ) {
          saveChains.current.delete(question.id);
          setAnswerSaveStates((current) => ({
            ...current,
            [question.id]: { status: "error", error },
          }));
        }
      });
  };

  const submitMutation = useMutation({
    mutationFn: async (values) => {
      await Promise.allSettled([...saveChains.current.values()]);
      return submitStudentQuiz({
        quizId,
        questions: attemptQuery.data.quiz.questions,
        values: values.answers,
      });
    },
    onSuccess: (result) => {
      queryClient.setQueryData(
        [QUERY_KEYS.SCHOOL.QUIZZES, "result", quizId],
        result,
      );
      queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.QUIZZES, "ALL"],
      });
      navigate(routes.FEATURES.QUIZZES.getResultPath(quizId));
    },
  });

  if (!quizCapability.available) {
    return <FeatureUnavailable capabilityKey="quizzes" title="Quizzes" />;
  }

  if (!validQuizId) {
    return (
      <Card className="m-6">
        <CardContent className="p-8 text-center">
          <CircleAlert
            className="mx-auto size-8 text-red-600"
            aria-hidden="true"
          />
          <h1 className="mt-3 font-semibold">Invalid quiz link</h1>
          <Button asChild className="mt-4">
            <Link to={routes.FEATURES.QUIZZES.path}>Return to quizzes</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (isReadOnly) {
    return (
      <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
        <ReadOnlyPreviewNotice
          title="Quiz attempt is unavailable"
          message="Starting a quiz creates a student attempt, so this route is disabled during read-only support preview."
        />
        <Button asChild variant="outline">
          <Link to={routes.FEATURES.QUIZZES.path}>
            <ArrowLeft aria-hidden="true" /> Back to quizzes
          </Link>
        </Button>
      </main>
    );
  }

  if (attemptQuery.isLoading || attemptQuery.data?.state === "ATTEMPTED") {
    return (
      <div
        className="flex min-h-64 items-center justify-center gap-3"
        role="status"
      >
        <LoadingSpinner /> Preparing your private attempt...
      </div>
    );
  }

  if (attemptQuery.isError) {
    return (
      <Card className="m-6">
        <CardContent className="p-8 text-center">
          <CircleAlert
            className="mx-auto size-8 text-red-600"
            aria-hidden="true"
          />
          <h1 className="mt-3 font-semibold">Quiz could not be started</h1>
          <p className="mt-2 text-sm text-muted-foreground" role="alert">
            {errorMessage(attemptQuery.error, "This quiz is unavailable")}
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Button type="button" onClick={() => attemptQuery.refetch()}>
              Retry
            </Button>
            <Button asChild variant="outline">
              <Link to={routes.FEATURES.QUIZZES.path}>Back to quizzes</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const quiz = attemptQuery.data?.quiz;
  if (!quiz) return null;

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <Button asChild variant="ghost" size="sm">
        <Link to={routes.FEATURES.QUIZZES.path}>
          <ArrowLeft aria-hidden="true" /> Back to quizzes
        </Link>
      </Button>

      <section className="rounded-2xl border bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{quiz.subject?.name || "School quiz"}</Badge>
          <Badge variant="outline">{quiz.totalMarks} marks</Badge>
        </div>
        <h1 className="mt-3 text-3xl font-semibold text-gray-950">
          {quiz.title}
        </h1>
        {quiz.description ? (
          <p className="mt-2 text-sm leading-6 text-gray-700">
            {quiz.description}
          </p>
        ) : null}
        {quiz.instructions ? (
          <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm leading-6">
            {quiz.instructions}
          </p>
        ) : null}
        <p className="mt-4 flex items-center gap-2 text-sm font-medium text-amber-800">
          <Clock3 className="size-4" aria-hidden="true" /> Submit before{" "}
          {dateFormatter.format(new Date(quiz.deadline))}
        </p>
      </section>

      <form
        onSubmit={form.handleSubmit((values) => submitMutation.mutate(values))}
        className="space-y-5"
      >
        {quiz.questions.map((question, index) => {
          const registration = form.register(`answers.${question.id}`, {
            required: "Choose one answer",
          });
          const saveState = answerSaveStates[question.id];
          return (
            <fieldset
              key={question.id}
              className="rounded-xl border bg-white p-5 shadow-sm"
              disabled={submitMutation.isPending}
            >
              <legend className="max-w-full px-1 text-base font-semibold text-gray-950">
                <span className="flex min-w-0 items-start gap-1">
                  <span className="shrink-0">{index + 1}.</span>
                  <QuizRichText html={question.text} className="min-w-0" />
                </span>
              </legend>
              {question.imageAsset ? (
                <img
                  src={question.imageAsset.url}
                  alt={`Visual for question ${index + 1}: ${htmlToPlainText(question.text)}`}
                  className="mt-4 max-h-80 w-full rounded-xl bg-slate-50 object-contain"
                />
              ) : null}
              <p className="mt-1 text-xs text-muted-foreground">
                {question.points} {question.points === 1 ? "mark" : "marks"} ·
                Choose one
              </p>
              <div className="mt-4 space-y-2">
                {question.options.map((option, optionIndex) => (
                  <label
                    key={option.id}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm hover:bg-slate-50 focus-within:ring-2 focus-within:ring-primary"
                  >
                    <input
                      type="radio"
                      value={option.id}
                      className="mt-0.5 size-4 accent-primary"
                      {...registration}
                      onChange={(event) => {
                        registration.onChange(event);
                        queueAnswerSave(question, option.id);
                      }}
                    />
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
                  </label>
                ))}
              </div>
              {form.formState.errors.answers?.[question.id] ? (
                <p
                  className="mt-2 text-sm font-medium text-red-700"
                  role="alert"
                >
                  {form.formState.errors.answers[question.id].message}
                </p>
              ) : null}
              <div className="mt-3 min-h-5 text-xs" aria-live="polite">
                {saveState?.status === "saving" ? (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <RefreshCw
                      className="size-3 animate-spin"
                      aria-hidden="true"
                    />
                    Saving answer...
                  </span>
                ) : null}
                {saveState?.status === "saved" ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700">
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    Answer saved
                  </span>
                ) : null}
                {saveState?.status === "error" ? (
                  <span className="inline-flex flex-wrap items-center gap-2 text-red-700">
                    <CircleAlert className="size-3" aria-hidden="true" />
                    {errorMessage(saveState.error, "Answer was not saved")}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 px-2"
                      onClick={() =>
                        queueAnswerSave(
                          question,
                          form.getValues(`answers.${question.id}`),
                        )
                      }
                    >
                      <RefreshCw className="size-3" aria-hidden="true" /> Retry
                      save
                    </Button>
                  </span>
                ) : null}
              </div>
            </fieldset>
          );
        })}

        {submitMutation.isError ? (
          <p
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            role="alert"
          >
            {errorMessage(
              submitMutation.error,
              "Your quiz could not be submitted",
            )}
          </p>
        ) : null}

        <div className="sticky bottom-3 rounded-xl border bg-white/95 p-4 shadow-lg backdrop-blur">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <p className="text-sm text-muted-foreground">
              Selections save as you answer. Submission is final; your total
              score appears immediately while correctness stays locked until the
              deadline.
            </p>
            <Button
              type="submit"
              disabled={submitMutation.isPending}
              className="shrink-0"
            >
              {submitMutation.isPending ? (
                <LoadingSpinner spinnerColor="text-white" />
              ) : (
                <Send />
              )}
              {submitMutation.isPending ? "Submitting..." : "Submit quiz"}
            </Button>
          </div>
        </div>
      </form>
    </main>
  );
};

export default StudentQuizAttempt;
