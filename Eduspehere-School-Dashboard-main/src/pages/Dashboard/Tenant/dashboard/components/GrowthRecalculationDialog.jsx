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
  DialogTrigger,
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
import { AlertCircle, ArrowLeft, Calculator, Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { tenantGrowthRecalculationSchema } from "../../growth/schemas/tenantGrowth.schemas";
import { getTenantGrowthErrorMessage } from "../../growth/utils/tenantGrowth.utils";
import { useRecalculateTenantGrowthCycle } from "../hooks/useTenantDashboard";

const defaults = { reason: "" };

const GrowthRecalculationDialog = ({ cycle, disabled, onCompleted }) => {
  const [open, setOpen] = useState(false);
  const [pendingValues, setPendingValues] = useState(null);
  const mutation = useRecalculateTenantGrowthCycle();
  const form = useForm({
    resolver: zodResolver(tenantGrowthRecalculationSchema),
    defaultValues: defaults,
  });

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      form.reset(defaults);
      setPendingValues(null);
      mutation.reset();
    }
  };

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync({
        cycleId: cycle.id,
        values: pendingValues,
      });
      onCompleted({
        title: "Growth recalculation complete",
        message: `${Number(result?.studentsCalculated ?? 0)} student score versions were appended; ${Number(result?.anomaliesFlagged ?? 0)} anomalies were flagged for Principal review.`,
      });
      changeOpen(false);
    } catch {
      // The confirmation remains open with the safe server error.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" className="gap-2" disabled={disabled}>
          <Calculator className="h-4 w-4" /> Recalculate Growth
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Manual Growth recalculation</DialogTitle>
          <DialogDescription>
            This appends a new score version for every eligible student in cycle{" "}
            {cycle.cycleNumber}. It never silently edits or deletes prior
            versions.
          </DialogDescription>
        </DialogHeader>

        {pendingValues ? (
          <section
            role="alertdialog"
            aria-labelledby="growth-recalc-confirmation"
            className="space-y-4"
          >
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
              <h3 id="growth-recalc-confirmation" className="font-semibold">
                Confirm append-only recalculation
              </h3>
              <p className="mt-1 text-sm">
                The backend will recompute the complete cycle, preserve history,
                and audit this reason: “{pendingValues.reason}”
              </p>
            </div>
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Growth was not recalculated</AlertTitle>
                <AlertDescription>
                  {getTenantGrowthErrorMessage(mutation.error)}
                </AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPendingValues(null);
                  mutation.reset();
                }}
                disabled={mutation.isPending}
              >
                <ArrowLeft className="mr-2 h-4 w-4" /> Review reason
              </Button>
              <Button
                type="button"
                onClick={confirm}
                disabled={mutation.isPending}
              >
                {mutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Calculator className="mr-2 h-4 w-4" />
                )}
                {mutation.isPending
                  ? "Recalculating..."
                  : "Confirm recalculation"}
              </Button>
            </DialogFooter>
          </section>
        ) : (
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(setPendingValues)}
              className="space-y-4"
              noValidate
            >
              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Audit reason</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={4}
                        maxLength={500}
                        placeholder="Explain why a manual cycle recalculation is required."
                      />
                    </FormControl>
                    <FormDescription>
                      Stored with the immutable recalculation audit.{" "}
                      {field.value.length}/500
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => changeOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Continue to confirmation</Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default GrowthRecalculationDialog;
