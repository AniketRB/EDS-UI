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
  DialogTrigger,
} from "@/components/ui/dialog";
import { AlertCircle, ClockAlert, Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useScanTenantEchoOverdue } from "../hooks/useTenantEcho";
import {
  getTenantEchoErrorMessage,
  getTenantEchoScanNotice,
} from "../utils/tenantEcho.utils";

const TenantEchoOverdueScanDialog = ({ onCompleted }) => {
  const [open, setOpen] = useState(false);
  const mutation = useScanTenantEchoOverdue();

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) mutation.reset();
  };

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync();
      onCompleted(getTenantEchoScanNotice(result));
      changeOpen(false);
    } catch {
      // Keep the retry-safe scan confirmation and error visible.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="gap-2">
          <ClockAlert className="h-4 w-4" /> Scan overdue moderation
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Run the school overdue scan?</DialogTitle>
          <DialogDescription>
            This is available only to a Principal or School Admin with Echo
            oversight. It checks pending items older than 48 hours.
          </DialogDescription>
        </DialogHeader>
        <Alert className="bg-muted/30">
          <ShieldCheck className="h-4 w-4" />
          <AlertTitle>Student reflections stay private</AlertTitle>
          <AlertDescription>
            Administrators only see which class has an overdue review, not the
            student’s reflection. Running the check again will not create
            duplicate alerts.
          </AlertDescription>
        </Alert>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Overdue scan did not complete</AlertTitle>
            <AlertDescription>
              {getTenantEchoErrorMessage(mutation.error)} Confirm again to
              retry.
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
            className="gap-2"
            disabled={mutation.isPending}
            onClick={confirm}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ClockAlert className="h-4 w-4" />
            )}
            {mutation.isPending ? "Scanning..." : "Confirm overdue scan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantEchoOverdueScanDialog;
