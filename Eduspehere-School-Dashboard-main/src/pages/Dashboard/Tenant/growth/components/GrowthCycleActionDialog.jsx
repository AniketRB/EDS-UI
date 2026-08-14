/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import {
  Calculator,
  LockKeyhole,
  Loader2,
  Play,
  Snowflake,
} from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useTenantGrowthCycleAction } from "../hooks/useTenantGrowth";
import { tenantGrowthCycleReasonSchema } from "../schemas/tenantGrowth.schemas";
import { getTenantGrowthErrorMessage } from "../utils/tenantGrowth.utils";

const actionContent = Object.freeze({
  OPEN: {
    title: "Open this Growth cycle?",
    description:
      "Teachers can begin recording observations during the active cycle window.",
    button: "Open cycle",
    pending: "Opening...",
    icon: Play,
  },
  FREEZE: {
    title: "Freeze this Growth cycle?",
    description:
      "The observation window has ended. Freezing prepares its collected evidence for calculation.",
    button: "Freeze cycle",
    pending: "Freezing...",
    icon: Snowflake,
  },
  RECALCULATE: {
    title: "Calculate Growth scores?",
    description:
      "A new append-only score version will be created for every enrolled student. Earlier versions remain preserved.",
    button: "Calculate scores",
    pending: "Calculating...",
    icon: Calculator,
  },
  LOCK: {
    title: "Permanently lock this cycle?",
    description:
      "Locked cycles and their evidence cannot be changed or recalculated. This action cannot be undone.",
    button: "Lock permanently",
    pending: "Locking...",
    icon: LockKeyhole,
  },
});

const GrowthCycleActionDialog = ({
  cycle,
  action,
  open,
  onOpenChange,
  onCompleted,
}) => {
  const mutation = useTenantGrowthCycleAction();
  const form = useForm({
    resolver: zodResolver(tenantGrowthCycleReasonSchema),
    defaultValues: { reason: "" },
  });
  const content = actionContent[action] ?? actionContent.RECALCULATE;
  const Icon = content.icon;

  useEffect(() => {
    if (!open) {
      form.reset({ reason: "" });
      mutation.reset();
    }
  }, [form, mutation, open]);

  const submit = async (values) => {
    try {
      const result = await mutation.mutateAsync({
        cycleId: cycle.id,
        action,
        values,
      });
      onCompleted?.({ action, result });
      onOpenChange(false);
    } catch {
      // Keep the reason so the user can correct or retry it.
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <DialogTitle>{content.title}</DialogTitle>
          <DialogDescription>{content.description}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason for the audit log</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      maxLength={500}
                      disabled={mutation.isPending}
                      placeholder="Explain why this lifecycle action is appropriate now..."
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>Required · 8–500 characters</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertDescription>
                  {getTenantGrowthErrorMessage(mutation.error)}
                </AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={action === "LOCK" ? "destructive" : "default"}
                disabled={mutation.isPending}
                className="gap-2"
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
                {mutation.isPending ? content.pending : content.button}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default GrowthCycleActionDialog;
