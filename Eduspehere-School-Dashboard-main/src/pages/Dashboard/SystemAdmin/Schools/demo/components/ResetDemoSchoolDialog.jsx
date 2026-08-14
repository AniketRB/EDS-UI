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
import { AlertCircle, Loader2, RotateCcw } from "lucide-react";
import { useState } from "react";
import { getApiErrorMessage } from "../../utils/school.utils";
import { useResetDemoSchool } from "../hooks/useDemoSchools";
import { isDemoSchool } from "../utils/demoSchool.utils";

const ResetDemoSchoolDialog = ({ school, onReset }) => {
  const [open, setOpen] = useState(false);
  const mutation = useResetDemoSchool(school?.id);

  if (!isDemoSchool(school)) return null;

  const handleOpenChange = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) mutation.reset();
  };

  const resetDemoSchool = async () => {
    try {
      const result = await mutation.mutateAsync();
      setOpen(false);
      onReset?.(result);
    } catch {
      return;
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        className="gap-2"
        onClick={() => setOpen(true)}
      >
        <RotateCcw className="h-4 w-4" />
        Reset demo data
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset demo data for {school.name}?</DialogTitle>
            <DialogDescription>
              This replaces all data inside this managed demo tenant with the
              current two-week sample dataset. The school identifier is preserved.
            </DialogDescription>
          </DialogHeader>

          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>All changes in this demo tenant will be removed</AlertTitle>
            <AlertDescription>
              Real schools and the SystemAdmin account are never part of this reset.
              A new Principal credential email is sent after the reset; no password
              appears here.
            </AlertDescription>
          </Alert>

          {mutation.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Demo school was not reset</AlertTitle>
              <AlertDescription>
                {getApiErrorMessage(
                  mutation.error,
                  "No data was changed. The request is safe to retry."
                )}
              </AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={mutation.isPending}
            >
              Keep current demo data
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={resetDemoSchool}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="mr-2 h-4 w-4" />
              )}
              {mutation.isPending
                ? "Resetting demo data..."
                : mutation.isError
                  ? "Try reset again"
                  : "Confirm demo reset"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ResetDemoSchoolDialog;
