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
} from "@/components/ui/dialog";
import { AlertCircle, Loader2, PauseCircle, PlayCircle } from "lucide-react";
import { useState } from "react";
import { useUpdateSchoolStatus } from "../../hooks/useSystemAdminSchools";
import { getApiErrorMessage } from "../../utils/school.utils";

const SchoolStatusAction = ({ school, schoolId }) => {
  const [open, setOpen] = useState(false);
  const mutation = useUpdateSchoolStatus(schoolId);
  const isSuspended = school.status === "SUSPENDED";
  const targetStatus = isSuspended ? "ACTIVE" : "SUSPENDED";
  const actionLabel = isSuspended ? "Reactivate" : "Suspend";

  const handleOpenChange = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) mutation.reset();
  };

  const confirmStatusChange = () => {
    mutation.mutate(targetStatus, {
      onSuccess: () => setOpen(false),
    });
  };

  return (
    <>
      <Button
        type="button"
        variant={isSuspended ? "default" : "destructive"}
        className="gap-2"
        onClick={() => setOpen(true)}
      >
        {isSuspended ? (
          <PlayCircle className="h-4 w-4" />
        ) : (
          <PauseCircle className="h-4 w-4" />
        )}
        {actionLabel}
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{actionLabel} {school.name}?</DialogTitle>
            <DialogDescription>
              {isSuspended
                ? "Reactivation restores the school tenant to active status. Access still follows each user and membership status."
                : "Suspending the school marks the tenant as unavailable. Existing records remain preserved for later reactivation."}
            </DialogDescription>
          </DialogHeader>

          {mutation.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Status was not changed</AlertTitle>
              <AlertDescription>{getApiErrorMessage(mutation.error)}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={isSuspended ? "default" : "destructive"}
              onClick={confirmStatusChange}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {mutation.isPending ? "Updating..." : `Confirm ${actionLabel.toLowerCase()}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default SchoolStatusAction;
