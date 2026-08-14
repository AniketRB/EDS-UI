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
import { useTenantWallOverdueScan } from "../hooks/useTenantWall";
import {
  getTenantWallErrorMessage,
  getTenantWallOverdueNotice,
} from "../utils/tenantWall.utils";

const TenantWallOverdueScanDialog = ({ onCompleted }) => {
  const [open, setOpen] = useState(false);
  const mutation = useTenantWallOverdueScan();

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync();
      onCompleted(getTenantWallOverdueNotice(result));
      setOpen(false);
    } catch {
      // Keep the operational confirmation open for retry.
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (mutation.isPending) return;
        setOpen(nextOpen);
        if (!nextOpen) mutation.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="gap-2">
          <ScanSearch className="h-4 w-4" /> Run expiry scan
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Run the School Wall expiry scan?</DialogTitle>
          <DialogDescription>
            The backend checks overdue reviews, expired pins, and withdrawn or
            expired consent.
          </DialogDescription>
        </DialogHeader>
        <Alert className="bg-muted/30">
          <ClockAlert className="h-4 w-4" />
          <AlertTitle>What this check will do</AlertTitle>
          <AlertDescription>
            Expired posts will be archived and removed from the public Wall.
            Their history will still be available.
          </AlertDescription>
        </Alert>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Expiry scan could not complete</AlertTitle>
            <AlertDescription>
              {getTenantWallErrorMessage(mutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => setOpen(false)}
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
            {mutation.isPending ? "Scanning..." : "Confirm scan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantWallOverdueScanDialog;
