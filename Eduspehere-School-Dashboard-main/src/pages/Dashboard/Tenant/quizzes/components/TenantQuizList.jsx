/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ArrowRight, ClipboardList, UsersRound } from "lucide-react";
import {
  formatTenantQuizDate,
  getTenantQuizLifecycleVariant,
  tenantQuizLifecycleLabels,
} from "../utils/tenantQuizzes.utils";

const TenantQuizList = ({ items, hasFilters, onOpen }) => {
  if (!items.length) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center">
        <ClipboardList className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
        <p className="font-medium">
          {hasFilters ? "No quizzes match these filters" : "No quiz drafts yet"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? "Change the class or lifecycle filter and try again."
            : "Create an auto-scoreable draft from one of your live teaching mappings."}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {items.map((quiz) => (
        <Card key={quiz.id} className="flex min-w-0 flex-col">
          <CardHeader className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <CardTitle className="break-words text-lg">
                  {quiz.title}
                </CardTitle>
                <CardDescription>
                  {quiz.classSection?.displayName || "Mapped class"}
                  {quiz.subject?.name ? ` · ${quiz.subject.name}` : ""}
                </CardDescription>
              </div>
              <Badge
                variant={getTenantQuizLifecycleVariant(quiz.lifecycleState)}
              >
                {tenantQuizLifecycleLabels[quiz.lifecycleState] ||
                  quiz.lifecycleState}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>
                {quiz.questionCount} question
                {quiz.questionCount === 1 ? "" : "s"}
              </span>
              <span>
                {quiz.totalMarks} total mark{quiz.totalMarks === 1 ? "" : "s"}
              </span>
              {quiz.lifecycleState === "SCHEDULED" ? (
                <span>
                  Opens {formatTenantQuizDate(quiz.availableFrom)}
                </span>
              ) : null}
              <span>Deadline {formatTenantQuizDate(quiz.deadline)}</span>
            </div>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-4">
            {quiz.description ? (
              <p className="line-clamp-3 whitespace-pre-wrap text-sm text-muted-foreground">
                {quiz.description}
              </p>
            ) : null}
            <div className="space-y-2 rounded-lg bg-muted/30 p-3">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <UsersRound className="h-4 w-4" /> {quiz.attemptedCount} of{" "}
                  {quiz.totalStudents} submitted
                </span>
                <strong>{quiz.attemptRate}%</strong>
              </div>
              <Progress
                value={quiz.attemptRate}
                aria-label={`${quiz.attemptRate}% quiz participation`}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Answer key{" "}
              {quiz.answerKeyUnlocked
                ? "is unlocked"
                : `unlocks ${formatTenantQuizDate(quiz.answerKeyUnlockAt)}`}
              .
            </p>
            <div className="mt-auto flex flex-wrap justify-end gap-2 border-t pt-4">
              <Button
                type="button"
                size="sm"
                className="gap-2"
                onClick={() => onOpen(quiz)}
              >
                View quiz <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default TenantQuizList;
