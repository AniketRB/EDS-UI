/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, ArrowLeft, Check, Loader2, LockKeyhole } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { createTenantDropTransitionSchema } from "../schemas/tenantDrop.schemas";
import {
  buildTenantDropUpdatePayload,
  getTenantDropConfirmation,
  getTenantDropErrorMessage,
  getTenantDropTransitions,
  tenantDropStatusLabels,
} from "../utils/tenantDrop.utils";

const DropTransitionForm = ({ submission, onConfirm, onResetError, isPending, error }) => {
  const transitions = getTenantDropTransitions(submission.status);
  const schema = useMemo(
    () => createTenantDropTransitionSchema(submission.status, submission.text),
    [submission.status, submission.text]
  );
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      status: transitions[0],
      internalNotes: submission.internalNotes ?? "",
    },
    shouldUnregister: true,
  });
  const selectedStatus = useWatch({ control: form.control, name: "status" });
  const publicNote = useWatch({
    control: form.control,
    name: "addressedPublicNote",
  });
  const internalNotes = useWatch({ control: form.control, name: "internalNotes" });
  const [pendingValues, setPendingValues] = useState(null);

  const changeStatus = (status) => {
    const currentInternalNotes = form.getValues("internalNotes") ?? "";
    form.reset({
      status,
      internalNotes: currentInternalNotes,
      ...(status === "ADDRESSED" ? { addressedPublicNote: "" } : {}),
    });
    setPendingValues(null);
    onResetError();
  };

  const confirmTransition = async () => {
    try {
      await onConfirm(buildTenantDropUpdatePayload(pendingValues));
    } catch {
      // The authorized dialog keeps the form and a safe backend error visible.
    }
  };

  if (pendingValues) {
    const confirmation = getTenantDropConfirmation(pendingValues.status);
    return (
      <section
        role="alertdialog"
        aria-labelledby="drop-transition-confirmation-title"
        className="space-y-4 rounded-lg border bg-muted/25 p-4"
      >
        <div>
          <h3 id="drop-transition-confirmation-title" className="font-semibold">
            {confirmation.title}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {confirmation.description}
          </p>
        </div>
        {error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Transition could not be saved</AlertTitle>
            <AlertDescription>{getTenantDropErrorMessage(error)}</AlertDescription>
          </Alert>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            onClick={() => {
              setPendingValues(null);
              onResetError();
            }}
            disabled={isPending}
          >
            <ArrowLeft className="h-4 w-4" /> Back to review
          </Button>
          <Button
            type="button"
            variant={confirmation.destructive ? "destructive" : "default"}
            className="gap-2"
            onClick={confirmTransition}
            disabled={isPending}
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {isPending ? "Saving..." : confirmation.confirmLabel}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(setPendingValues)}
        className="space-y-4 rounded-lg border p-4"
        noValidate
      >
        <div>
          <h3 className="font-semibold">Record an audited transition</h3>
          <p className="text-sm text-muted-foreground">
            Choose only the outcome that has actually occurred.
          </p>
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Transition could not be saved</AlertTitle>
            <AlertDescription>{getTenantDropErrorMessage(error)}</AlertDescription>
          </Alert>
        ) : null}

        <FormField
          control={form.control}
          name="status"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Next status</FormLabel>
              <Select
                value={field.value}
                onValueChange={changeStatus}
                disabled={isPending}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose the next status" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {transitions.map((status) => (
                    <SelectItem key={status} value={status}>
                      {tenantDropStatusLabels[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="internalNotes"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <LockKeyhole className="h-4 w-4" /> Internal notes (private)
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  value={field.value ?? ""}
                  rows={4}
                  maxLength={4000}
                  disabled={isPending}
                  placeholder="Record restricted operational follow-up without copying the source."
                />
              </FormControl>
              <FormDescription>
                Visible only on the authorized school administration endpoint. Never
                published on anonymous receipts. {(internalNotes || "").length}/4000
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {selectedStatus === "ADDRESSED" ? (
          <FormField
            control={form.control}
            name="addressedPublicNote"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Public accountability note</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    value={field.value ?? ""}
                    rows={4}
                    minLength={5}
                    maxLength={500}
                    disabled={isPending}
                    placeholder="Example: The school reviewed this category and completed the appropriate follow-up."
                  />
                </FormControl>
                <FormDescription className="text-amber-800">
                  Public on the anonymous receipt. Use a general accountability update;
                  do not copy, quote, or repeat the anonymous source or identifying
                  details. {(publicNote || "").length}/500
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        ) : null}

        <div className="flex justify-end border-t pt-4">
          <Button type="submit" className="gap-2" disabled={isPending}>
            Continue to confirmation
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default DropTransitionForm;
