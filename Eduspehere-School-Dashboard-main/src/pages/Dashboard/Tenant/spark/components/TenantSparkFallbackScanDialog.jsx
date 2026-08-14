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
import { AlertCircle, ClockAlert, Loader2, ScanSearch } from "lucide-react";
import { useState } from "react";
import { useTenantSparkFallbackScan } from "../hooks/useTenantSpark";
import {
  getTenantSparkErrorMessage,
  getTenantSparkFallbackNotice,
} from "../utils/tenantSpark.utils";

const TenantSparkFallbackScanDialog = ({ onCompleted }) => {
  const [open, setOpen] = useState(false);
  const mutation = useTenantSparkFallbackScan();

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) mutation.reset();
  };

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync();
      onCompleted(getTenantSparkFallbackNotice(result));
      setOpen(false);
    } catch {
      // Keep the confirmation open for an explicit retry.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="gap-2">
          <ScanSearch className="h-4 w-4" /> Run backup check
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Run backup check?</DialogTitle>
          <DialogDescription>
            This checks for class weeks that were not processed on time and
            completes the missing setup automatically.
          </DialogDescription>
        </DialogHeader>
        <Alert className="bg-muted/30">
          <ClockAlert className="h-4 w-4" />
          <AlertTitle>For administrators</AlertTitle>
          <AlertDescription>
            This is a backup tool. It won&apos;t change student responses,
            scores, or access.
          </AlertDescription>
        </Alert>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Backup check could not be completed</AlertTitle>
            <AlertDescription>
              {getTenantSparkErrorMessage(mutation.error)} Run the check again
              to retry.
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
              <ScanSearch className="h-4 w-4" />
            )}
            {mutation.isPending ? "Checking..." : "Run check"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantSparkFallbackScanDialog;
