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
import { AlertCircle, Archive, BellRing, Loader2 } from "lucide-react";
import {
  useArchiveTenantResource,
  useSendTenantResourceReminder,
} from "../hooks/useTenantResources";
import {
  getTenantReminderNotice,
  getTenantResourcesErrorMessage,
} from "../utils/tenantResources.utils";

const copyFor = (action, resource) =>
  action === "ARCHIVE"
    ? {
        title: `Archive “${resource?.title || "learning activity"}”?`,
        description:
          "Archiving is permanent in this workflow. The activity and its response history remain available, but no delete or restore action exists.",
        confirm: "Archive activity",
      }
    : {
        title: `Remind pending students about “${resource?.title || "learning activity"}”?`,
        description:
          "The backend will notify only unread or unsubmitted audience members if the configured waiting window and completion threshold allow it. Only one reminder is created.",
        confirm: "Send reminder",
      };

const TenantResourceActionDialog = ({
  resource,
  action,
  onOpenChange,
  onCompleted,
}) => {
  const archiveMutation = useArchiveTenantResource();
  const reminderMutation = useSendTenantResourceReminder();
  const mutation = action === "ARCHIVE" ? archiveMutation : reminderMutation;
  const copy = copyFor(action, resource);

  const changeOpen = (open) => {
    if (mutation.isPending) return;
    if (!open) {
      archiveMutation.reset();
      reminderMutation.reset();
    }
    onOpenChange(open);
  };

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync(resource.id);
      onCompleted(
        action === "ARCHIVE"
          ? {
              title: "Learning activity archived",
              message:
                "The record remains available in archived history and cannot be deleted from this workflow.",
            }
          : getTenantReminderNotice(result),
      );
      changeOpen(false);
    } catch {
      // Keep the confirmation open with the backend eligibility error for retry.
    }
  };

  return (
    <Dialog open={Boolean(resource && action)} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>
              {action === "ARCHIVE"
                ? "Learning activity was not archived"
                : "Reminder was not sent"}
            </AlertTitle>
            <AlertDescription>
              {getTenantResourcesErrorMessage(mutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => changeOpen(false)}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={action === "ARCHIVE" ? "destructive" : "default"}
            className="gap-2"
            onClick={confirm}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : action === "ARCHIVE" ? (
              <Archive className="h-4 w-4" />
            ) : (
              <BellRing className="h-4 w-4" />
            )}
            {mutation.isPending ? "Working..." : copy.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantResourceActionDialog;
