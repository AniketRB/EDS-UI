/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertCircle, Archive, BellRing, Loader2, Send } from "lucide-react";
import { useTenantQuizAction } from "../hooks/useTenantQuizzes";
import {
  getTenantQuizActionNotice,
  getTenantQuizErrorMessage,
} from "../utils/tenantQuizzes.utils";

const copyFor = (action, quiz) => {
  if (action === "PUBLISH") {
    const scheduled =
      quiz?.availableFrom && new Date(quiz.availableFrom) > new Date();
    return {
      title: `${scheduled ? "Schedule" : "Publish"} “${
        quiz?.title || "quiz"
      }”?`,
      description: scheduled
        ? `The question set will be locked now and remain hidden from students until ${new Intl.DateTimeFormat(
            undefined,
            {
              dateStyle: "medium",
              timeStyle: "short",
            },
          ).format(new Date(quiz.availableFrom))}.`
        : "Publishing exposes the locked question set to current students in this mapped class. This workflow does not offer answer-key editing after publication.",
      confirm: scheduled ? "Schedule quiz" : "Publish quiz",
    };
  }
  if (action === "ARCHIVE") {
    return {
      title: `Archive “${quiz?.title || "quiz"}”?`,
      description:
        "Archiving removes the quiz from student lifecycle views. Attempts and analytics remain in permanent history; no hard-delete or restore action is offered.",
      confirm: "Archive quiz",
    };
  }
  return {
    title: `Remind non-attempters about “${quiz?.title || "quiz"}”?`,
    description:
      "The server selects only current students who have not submitted. The reminder is retry-safe and can be created only once for this quiz.",
    confirm: "Send reminder",
  };
};

const TenantQuizActionDialog = ({
  quiz,
  action,
  onOpenChange,
  onCompleted,
}) => {
  const mutation = useTenantQuizAction();
  const copy = copyFor(action, quiz);

  const changeOpen = (open) => {
    if (mutation.isPending) return;
    if (!open) mutation.reset();
    onOpenChange(open);
  };

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync({ quizId: quiz.id, action });
      onCompleted(getTenantQuizActionNotice(action, result));
      changeOpen(false);
    } catch {
      // Keep the confirmation and exact backend eligibility error for retry.
    }
  };

  return (
    <Dialog open={Boolean(quiz && action)} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Quiz action could not be completed</AlertTitle>
            <AlertDescription>
              {getTenantQuizErrorMessage(mutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => changeOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={action === "ARCHIVE" ? "destructive" : "default"}
            className="gap-2"
            disabled={mutation.isPending}
            onClick={confirm}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : action === "ARCHIVE" ? (
              <Archive className="h-4 w-4" />
            ) : action === "REMIND" ? (
              <BellRing className="h-4 w-4" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {mutation.isPending ? "Working..." : copy.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantQuizActionDialog;
