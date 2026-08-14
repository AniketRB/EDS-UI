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
import { AlertCircle, Archive, Loader2 } from "lucide-react";
import { useArchiveTenantTimetablePeriod } from "../hooks/useTenantTimetable";
import {
  getTenantTimetableArchivedNotice,
  getTenantTimetableErrorMessage,
  tenantTimetableWeekdayLabels,
} from "../utils/tenantTimetable.utils";

const TenantTimetableArchiveDialog = ({ period, onOpenChange, onArchived }) => {
  const mutation = useArchiveTenantTimetablePeriod();

  const changeOpen = (open) => {
    if (mutation.isPending) return;
    if (!open) mutation.reset();
    onOpenChange(open);
  };

  const archive = async () => {
    try {
      const result = await mutation.mutateAsync(period.id);
      onArchived(getTenantTimetableArchivedNotice(result));
      changeOpen(false);
    } catch {
      // Keep the confirmation open for an explicit retry.
    }
  };

  return (
    <Dialog open={Boolean(period)} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Archive this regular period?</DialogTitle>
          <DialogDescription>
            It will disappear from the teacher&apos;s live timetable. The
            period, mapping references, and audit history remain stored.
          </DialogDescription>
        </DialogHeader>
        {period ? (
          <div className="rounded-lg border bg-muted/30 p-4 text-sm">
            <p className="font-semibold">
              {period.classSubject.subject.name} ·{" "}
              {period.classSection.displayName}
            </p>
            <p className="mt-1 text-muted-foreground">
              {tenantTimetableWeekdayLabels[period.weekday]} ·{" "}
              {period.startTime}–{period.endTime} · {period.teacher.fullName}
            </p>
          </div>
        ) : null}
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Period was not archived</AlertTitle>
            <AlertDescription>
              {getTenantTimetableErrorMessage(mutation.error)} Try the confirmed
              archive again.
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
            Keep active
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="gap-2"
            disabled={mutation.isPending}
            onClick={archive}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Archive className="h-4 w-4" />
            )}
            {mutation.isPending ? "Archiving..." : "Archive period"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantTimetableArchiveDialog;
