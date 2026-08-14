/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  Pencil,
  Trophy,
} from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import { useTenantMediaVault } from "../../media-vault/hooks/useTenantMediaVault";
import {
  getTenantTeachingClassLabel,
  getTenantTeachingClassSubjects,
} from "../../teacher/utils/tenantTeachingContext.utils";
import { formatTenantQuizDate } from "../utils/tenantQuizzes.utils";
import { QuizRichText } from "./QuizRichText";

const ReviewSection = ({ title, step, onEdit, children }) => (
  <section className="rounded-2xl border bg-background p-5 sm:p-6">
    <div className="mb-5 flex items-center justify-between gap-3">
      <h3 className="font-semibold">{title}</h3>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="gap-2"
        onClick={() => onEdit(step)}
      >
        <Pencil className="h-4 w-4" /> Edit
      </Button>
    </div>
    {children}
  </section>
);

const TenantQuizReviewStep = ({ classes, editMode, onEdit }) => {
  const form = useFormContext();
  const mediaQuery = useTenantMediaVault(true, "IMAGE");
  const values = useWatch({ control: form.control });
  const mediaById = Object.fromEntries(
    (mediaQuery.data?.items ?? []).map((item) => [item.id, item]),
  );
  const mappedClass = classes.find((item) => item.id === values.classSectionId);
  const subject = getTenantTeachingClassSubjects(
    classes,
    values.classSectionId,
  ).find((item) => item.id === values.classSubjectId);
  const totalPoints = (values.questions ?? []).reduce(
    (sum, question) => sum + (Number(question?.points) || 0),
    0,
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div>
            <h3 className="font-semibold">Ready for a final check</h3>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {editMode === "ACTIVE_CONFIGURATION"
                ? "Only the student-facing description, instructions, extended deadline, and postponed answer reveal will change."
                : editMode === "FULL"
                  ? "Saving updates the complete quiz because it has not opened to students."
                  : values.availabilityMode === "SCHEDULED"
                    ? "Scheduling publishes it now but keeps it hidden until the selected opening time."
                    : "Publishing makes it available to students in the selected class."}
            </p>
          </div>
        </div>
      </div>

      <ReviewSection title="Quiz details" step={0} onEdit={onEdit}>
        <h2 className="text-xl font-semibold">
          {values.title || "Untitled quiz"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {mappedClass
            ? getTenantTeachingClassLabel(mappedClass)
            : "Class not selected"}
          {" · "}
          {subject?.subject?.name ?? "Subject not selected"}
        </p>
        {values.description ? (
          <p className="mt-4 whitespace-pre-wrap text-sm leading-6">
            {values.description}
          </p>
        ) : null}
        {values.instructions ? (
          <div className="mt-4 rounded-xl bg-muted/50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Student instructions
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm">
              {values.instructions}
            </p>
          </div>
        ) : null}
      </ReviewSection>

      <ReviewSection title="Schedule & settings" step={1} onEdit={onEdit}>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex gap-3">
            <CalendarClock className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Available from</p>
              <p className="text-sm text-muted-foreground">
                {editMode === "ACTIVE_CONFIGURATION"
                  ? "Already available"
                  : values.availabilityMode === "SCHEDULED"
                    ? formatTenantQuizDate(values.availableFrom)
                    : "Immediately after publishing"}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Clock3 className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Submission deadline</p>
              <p className="text-sm text-muted-foreground">
                {formatTenantQuizDate(values.deadline)}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Answers revealed</p>
              <p className="text-sm text-muted-foreground">
                {formatTenantQuizDate(values.answerKeyUnlockAt)}
              </p>
            </div>
          </div>
        </div>
      </ReviewSection>

      <ReviewSection title="Questions" step={2} onEdit={onEdit}>
        <div className="mb-4 flex flex-wrap gap-2">
          <Badge variant="secondary">
            {values.questions?.length ?? 0} questions
          </Badge>
          <Badge variant="secondary" className="gap-1">
            <Trophy className="h-3 w-3" /> {totalPoints} points
          </Badge>
        </div>
        <ol className="divide-y rounded-xl border">
          {(values.questions ?? []).map((question, index) => (
            <li
              key={`${index}-${question.text}`}
              className="flex items-start gap-3 p-4"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                {question.imageAssetId && mediaById[question.imageAssetId] ? (
                  <img
                    src={mediaById[question.imageAssetId].url}
                    alt=""
                    className="mb-3 max-h-52 w-full rounded-lg bg-muted object-contain"
                  />
                ) : null}
                {question.text ? (
                  <QuizRichText html={question.text} className="text-sm font-medium" />
                ) : (
                  <p className="text-sm font-medium">Question text missing</p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  {question.type === "TRUE_FALSE"
                    ? "True or false"
                    : "Multiple choice"}
                  {" · "}
                  {question.points || 0} point
                  {Number(question.points) === 1 ? "" : "s"}
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {question.options.map((option, optionIndex) => (
                    <div
                      key={optionIndex}
                      className="flex items-center gap-2 rounded-lg border p-2 text-xs"
                    >
                      {option.imageAssetId && mediaById[option.imageAssetId] ? (
                        <img
                          src={mediaById[option.imageAssetId].url}
                          alt=""
                          className="h-10 w-12 rounded object-cover"
                        />
                      ) : null}
                      <span>
                        {option.text || `Image option ${optionIndex + 1}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </ReviewSection>
    </div>
  );
};

export default TenantQuizReviewStep;
