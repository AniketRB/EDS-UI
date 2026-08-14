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
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useResolveTenantAnomaly } from "../hooks/useTenantAnomalies";
import { tenantAnomalyResolutionSchema } from "../schemas/tenantAnomalies.schemas";
import { getTenantAnomalyErrorMessage } from "../utils/tenantAnomalies.utils";

const ResolveAnomalyDialog = ({ anomaly, onCompleted }) => {
  const [open, setOpen] = useState(false);
  const [pendingValues, setPendingValues] = useState(null);
  const mutation = useResolveTenantAnomaly();
  const form = useForm({
    resolver: zodResolver(tenantAnomalyResolutionSchema),
    defaultValues: { reason: "" },
  });

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      form.reset({ reason: "" });
      setPendingValues(null);
      mutation.reset();
    }
  };

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync({
        anomalyId: anomaly.id,
        values: pendingValues,
      });
      onCompleted({
        anomaly: result.anomaly,
        notice: {
          title: result.replay
            ? "Resolution already recorded"
            : "Anomaly resolved",
          message: result.replay
            ? "The original immutable resolver and reason were retained."
            : "The Principal resolution is now part of the immutable anomaly history.",
        },
      });
      changeOpen(false);
    } catch {
      // Keep the confirmation open with the safe server error.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" disabled={anomaly.state !== "OPEN"}>
          <CheckCircle2 className="mr-2 h-4 w-4" /> Resolve anomaly
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Resolve {anomaly.label}</DialogTitle>
          <DialogDescription>
            Resolution is Principal-only, tenant-scoped, audited, and
            idempotent. It does not erase the anomaly or its evidence.
          </DialogDescription>
        </DialogHeader>

        {pendingValues ? (
          <section
            role="alertdialog"
            aria-labelledby="resolve-anomaly-confirm"
            className="space-y-4"
          >
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
              <h3 id="resolve-anomaly-confirm" className="font-semibold">
                Confirm immutable resolution
              </h3>
              <p className="mt-1 text-sm">
                The anomaly will remain reconstructible with this reason: “
                {pendingValues.reason}”
              </p>
            </div>
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Anomaly was not resolved</AlertTitle>
                <AlertDescription>
                  {getTenantAnomalyErrorMessage(mutation.error)}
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
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                )}
                {mutation.isPending ? "Resolving..." : "Confirm resolution"}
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
                    <FormLabel>Resolution reason</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={5}
                        maxLength={500}
                        placeholder="Record the verified review and action that resolves this anomaly."
                      />
                    </FormControl>
                    <FormDescription>
                      Stored in immutable Principal resolver history.{" "}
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

export default ResolveAnomalyDialog;
