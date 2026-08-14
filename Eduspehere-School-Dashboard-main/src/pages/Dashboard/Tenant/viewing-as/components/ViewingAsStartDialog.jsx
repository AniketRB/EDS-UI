/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { environmentVariables, routes } from "@/utils/app.constants";
import { ExternalLink, Loader2, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { tenantViewingAsReasonSchema } from "../schemas/tenantViewingAs.schemas";
import { useStartTenantViewingAsSession } from "../hooks/useTenantViewingAs";
import {
  buildStudentViewingAsUrl,
  buildTeacherViewingAsPath,
  clearManagedViewingAsSession,
  getBrowserSessionStorage,
  getViewingAsErrorMessage,
  getViewingAsTargetContextSummary,
  getViewingAsTargetProfileSummary,
  writeManagedViewingAsSession,
  writeViewingAsSession,
} from "../utils/tenantViewingAs.utils";

const ViewingAsStartDialog = ({
  target,
  open,
  onOpenChange,
  onStudentSessionStarted,
}) => {
  const [confirming, setConfirming] = useState(false);
  const [handoffError, setHandoffError] = useState(null);
  const mutation = useStartTenantViewingAsSession();
  const form = useForm({
    resolver: zodResolver(tenantViewingAsReasonSchema),
    defaultValues: { reason: "" },
  });
  const reason = form.watch("reason");
  const resetMutation = mutation.reset;
  const studentPortalReady = Boolean(
    buildStudentViewingAsUrl(
      environmentVariables.STUDENT_PORTAL_URL,
      "11111111-1111-4111-8111-111111111111",
    ),
  );

  useEffect(() => {
    if (open) return;
    form.reset({ reason: "" });
    setConfirming(false);
    setHandoffError(null);
    resetMutation();
  }, [form, open, resetMutation]);

  if (!target) return null;

  const closeDialog = () => {
    if (!mutation.isPending) onOpenChange(false);
  };

  const startSession = async () => {
    setHandoffError(null);
    try {
      const values = tenantViewingAsReasonSchema.parse(form.getValues());
      const session = await mutation.mutateAsync({
        targetUserId: target.id,
        reason: values.reason,
      });
      const storage = getBrowserSessionStorage();
      const sessionWithReturn = {
        ...session,
        returnPath: routes.TENANT.routes.viewingAs.path,
      };
      clearManagedViewingAsSession(storage);

      if (target.kind === "TEACHER") {
        const stored = writeViewingAsSession(storage, sessionWithReturn);
        const destination = buildTeacherViewingAsPath(
          routes.TENANT.routes.overview.path,
          stored?.id,
        );
        if (!destination) {
          throw new Error("Teacher preview navigation is unavailable.");
        }
        window.location.assign(destination);
        return;
      }

      const managedSession = writeManagedViewingAsSession(
        storage,
        sessionWithReturn,
      );
      const studentUrl = buildStudentViewingAsUrl(
        environmentVariables.STUDENT_PORTAL_URL,
        managedSession?.id,
      );
      if (!studentUrl) {
        throw new Error("The configured student portal URL is unavailable.");
      }
      const opened = window.open("about:blank", "_blank");
      if (opened) {
        opened.opener = null;
        opened.location.replace(studentUrl);
      }
      onStudentSessionStarted(managedSession, opened ? null : studentUrl);
      onOpenChange(false);
    } catch (error) {
      setHandoffError(error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={closeDialog}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {confirming ? "Confirm read-only preview" : "Prepare Viewing As"}
          </DialogTitle>
          <DialogDescription>
            This action creates a 30-minute, administrator-bound support session.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border bg-muted/30 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{target.fullName}</p>
            <Badge variant="outline">
              {target.kind === "TEACHER" ? "Teacher" : "Student"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {getViewingAsTargetProfileSummary(target)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {getViewingAsTargetContextSummary(target)}
          </p>
        </div>

        {target.kind === "STUDENT" && !studentPortalReady ? (
          <Alert variant="destructive">
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle>Student portal is not configured</AlertTitle>
            <AlertDescription>
              Set the school dashboard&apos;s student portal URL before creating a
              student preview session.
            </AlertDescription>
          </Alert>
        ) : null}

        {!confirming ? (
          <Form {...form}>
            <form
              id="viewing-as-reason-form"
              onSubmit={form.handleSubmit(() => setConfirming(true))}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Support reason</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={5}
                        maxLength={500}
                        placeholder="Describe the issue being reproduced and why this target view is required."
                      />
                    </FormControl>
                    <FormDescription>
                      Required for accountability. Stored with the session; the target
                      does not receive this text. {reason.trim().length}/500
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        ) : (
          <Alert className="border-amber-300 bg-amber-50 text-amber-950">
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle>Final safety check</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                You remain signed in as yourself. You can see what this person
                sees, but you cannot make changes as them.
              </p>
              <p>
                Starting this session ends any other active Viewing As session for this
                administrator.
              </p>
              {target.kind === "STUDENT" ? (
                <p className="inline-flex items-center gap-1 font-medium">
                  <ExternalLink className="h-3.5 w-3.5" /> The configured student app
                  opens in a separate tab.
                </p>
              ) : null}
            </AlertDescription>
          </Alert>
        )}

        {mutation.isError || handoffError ? (
          <Alert variant="destructive">
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle>Preview could not be started</AlertTitle>
            <AlertDescription>
              {getViewingAsErrorMessage(handoffError || mutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={confirming ? () => setConfirming(false) : closeDialog}
            disabled={mutation.isPending}
          >
            {confirming ? "Back" : "Cancel"}
          </Button>
          {confirming ? (
            <Button
              type="button"
              onClick={startSession}
              disabled={
                mutation.isPending ||
                (target.kind === "STUDENT" && !studentPortalReady)
              }
            >
              {mutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Start read-only preview
            </Button>
          ) : (
            <Button
              type="submit"
              form="viewing-as-reason-form"
              disabled={target.kind === "STUDENT" && !studentPortalReady}
            >
              Review confirmation
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ViewingAsStartDialog;
