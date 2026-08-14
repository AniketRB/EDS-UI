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
import { AlertCircle, ArrowLeft, BellRing, Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useAlertTenantClassTeacher } from "../hooks/useTenantGrowth";
import { tenantGrowthAlertSchema } from "../schemas/tenantGrowth.schemas";
import { getTenantGrowthErrorMessage } from "../utils/tenantGrowth.utils";

const AlertClassTeacherDialog = ({ student, disabled, onCompleted }) => {
  const [open, setOpen] = useState(false);
  const [pendingValues, setPendingValues] = useState(null);
  const mutation = useAlertTenantClassTeacher();
  const form = useForm({
    resolver: zodResolver(tenantGrowthAlertSchema),
    defaultValues: { reason: "" },
  });

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      mutation.reset();
      form.reset({ reason: "" });
      setPendingValues(null);
    }
  };

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync({
        studentId: student.studentId,
        values: pendingValues,
      });
      onCompleted({
        title: result?.idempotentReplay
          ? "Class Teacher was already alerted"
          : "Class Teacher alerted",
        message: `${Number(result?.recipientCount ?? 0)} current Class Teacher ${Number(result?.recipientCount ?? 0) === 1 ? "recipient" : "recipients"} received a generic, content-safe Growth review request.`,
      });
      changeOpen(false);
    } catch {
      // Keep the deliberate confirmation open with the safe server error.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" disabled={disabled}>
          <BellRing className="mr-2 h-4 w-4" /> Alert Class Teacher
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Request a Class Teacher review</DialogTitle>
          <DialogDescription>
            The current Class Teacher and latest Growth snapshot are resolved
            server-side. The reason is audited but never copied into the
            notification.
          </DialogDescription>
        </DialogHeader>

        {pendingValues ? (
          <section
            role="alertdialog"
            aria-labelledby="alert-class-teacher-confirm"
            className="space-y-4"
          >
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
              <h3 id="alert-class-teacher-confirm" className="font-semibold">
                Confirm deliberate alert for {student.fullName}
              </h3>
              <p className="mt-1 text-sm">
                This creates at most one generic alert for the latest snapshot.
                Repeated submits safely return the original delivery.
              </p>
            </div>
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>The Class Teacher was not alerted</AlertTitle>
                <AlertDescription>
                  {getTenantGrowthErrorMessage(mutation.error)}
                </AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => {
                  setPendingValues(null);
                  mutation.reset();
                }}
              >
                <ArrowLeft className="mr-2 h-4 w-4" /> Review reason
              </Button>
              <Button
                type="button"
                disabled={mutation.isPending}
                onClick={confirm}
              >
                {mutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <BellRing className="mr-2 h-4 w-4" />
                )}
                {mutation.isPending ? "Alerting..." : "Confirm alert"}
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
                        maxLength={300}
                        placeholder="Explain why a Class Teacher review is appropriate."
                      />
                    </FormControl>
                    <FormDescription>
                      Restricted audit context; not notification content.{" "}
                      {field.value.length}/300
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

export default AlertClassTeacherDialog;
