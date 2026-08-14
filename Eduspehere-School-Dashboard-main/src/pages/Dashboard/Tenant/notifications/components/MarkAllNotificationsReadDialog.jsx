/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AlertCircle, CheckCheck, Loader2 } from "lucide-react";
import { useState } from "react";
import { getTenantNotificationErrorMessage } from "../utils/tenantNotifications.utils";

const MarkAllNotificationsReadDialog = ({ onConfirm, isPending, error, onReset, disabled }) => {
  const [open, setOpen] = useState(false);
  const changeOpen = (nextOpen) => {
    if (isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) onReset();
  };
  const confirm = async () => {
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      // Keep the confirmation and safe backend error visible.
    }
  };
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="gap-2" disabled={disabled}>
          <CheckCheck className="h-4 w-4" /> Mark all read
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mark every notification as read?</DialogTitle>
          <DialogDescription>
            This updates only your recipient-owned inbox. It does not acknowledge or
            delete any notification.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Notifications were not updated</AlertTitle>
            <AlertDescription>{getTenantNotificationErrorMessage(error)}</AlertDescription>
          </Alert>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => changeOpen(false)} disabled={isPending}>Cancel</Button>
          <Button type="button" className="gap-2" onClick={confirm} disabled={isPending}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
            {isPending ? "Updating..." : "Confirm read all"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default MarkAllNotificationsReadDialog;
