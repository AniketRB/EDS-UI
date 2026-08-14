/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Form, FormField, FormItem, FormMessage } from "@/components/ui/form";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Star,
  StepForward,
} from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useModerateTenantSparkResponse } from "../hooks/useTenantSpark";
import { tenantSparkModerationSchema } from "../schemas/tenantSpark.schemas";
import {
  buildTenantSparkModerationPayload,
  getTenantSparkErrorMessage,
  getTenantSparkModerationNotice,
  tenantSparkActionLabels,
} from "../utils/tenantSpark.utils";

const defaultsFor = (action) => ({ action: action || "NOMINATE" });

const TenantSparkModerationDialog = ({
  response,
  action,
  onOpenChange,
  onCompleted,
}) => {
  const mutation = useModerateTenantSparkResponse();
  const resetMutation = mutation.reset;
  const form = useForm({
    resolver: zodResolver(tenantSparkModerationSchema),
    defaultValues: defaultsFor(action),
  });

  useEffect(() => {
    form.reset(defaultsFor(action));
    resetMutation();
  }, [action, form, resetMutation, response?.id]);

  const changeOpen = (open) => {
    if (mutation.isPending) return;
    if (!open) {
      mutation.reset();
      onOpenChange(false);
    }
  };

  const submit = async (values) => {
    try {
      const result = await mutation.mutateAsync({
        responseId: response.id,
        payload: buildTenantSparkModerationPayload(values),
      });
      onCompleted(getTenantSparkModerationNotice(values.action, result));
      changeOpen(false);
    } catch {
      // Retain the exact bounded action for a safe retry.
    }
  };

  const title =
    action === "NOMINATE"
      ? "Nominate this response?"
      : action === "APPROVE"
        ? "Include this response for weekly selection?"
        : "Hold this response from weekly selection?";

  return (
    <Dialog open={Boolean(response && action)} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {action === "NOMINATE"
              ? "A Subject Teacher nomination forwards the unchanged response for Class Teacher consideration."
              : "Only the bounded moderation state changes. The response text remains unchanged and retained."}
          </DialogDescription>
        </DialogHeader>
        {response ? (
          <div className="space-y-3 rounded-lg border bg-muted/30 p-4 text-sm">
            <p className="text-xs text-muted-foreground">
              {response.student.fullName} · {response.classSection?.displayName}
            </p>
            <p className="whitespace-pre-wrap">{response.text}</p>
            <p className="text-xs text-muted-foreground">
              Prompt: {response.prompt.text}
            </p>
          </div>
        ) : null}
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Spark action was not saved</AlertTitle>
            <AlertDescription>
              {getTenantSparkErrorMessage(mutation.error)} Confirm again to
              retry the same action.
            </AlertDescription>
          </Alert>
        ) : null}
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(submit)}>
            <FormField
              control={form.control}
              name="action"
              render={({ field }) => (
                <FormItem>
                  <input {...field} type="hidden" />
                  <FormMessage />
                </FormItem>
              )}
            />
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
                type="submit"
                variant={action === "SKIP" ? "outline" : "default"}
                className="gap-2"
                disabled={mutation.isPending}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : action === "NOMINATE" ? (
                  <Star className="h-4 w-4" />
                ) : action === "APPROVE" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <StepForward className="h-4 w-4" />
                )}
                {mutation.isPending
                  ? "Saving..."
                  : `Confirm ${tenantSparkActionLabels[action] || "action"}`}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default TenantSparkModerationDialog;
