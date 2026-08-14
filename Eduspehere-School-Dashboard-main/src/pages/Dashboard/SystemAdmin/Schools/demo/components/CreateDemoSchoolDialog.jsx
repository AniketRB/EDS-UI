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
import {
  AlertCircle,
  BellRing,
  BookOpenCheck,
  GraduationCap,
  Loader2,
  Mail,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { getApiErrorMessage } from "../../utils/school.utils";
import { useCreateDemoSchool } from "../hooks/useDemoSchools";

const summaryItems = [
  { icon: GraduationCap, label: "1 Principal account" },
  { icon: UsersRound, label: "4 teachers · 80 students" },
  { icon: BookOpenCheck, label: "4 current classes · 8 quizzes" },
  { icon: BellRing, label: "8 notices across 2 weeks" },
];

const CreateDemoSchoolDialog = ({ onCreated }) => {
  const [open, setOpen] = useState(false);
  const mutation = useCreateDemoSchool();

  const handleOpenChange = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) mutation.reset();
  };

  const createDemoSchool = async () => {
    try {
      const result = await mutation.mutateAsync();
      setOpen(false);
      onCreated?.(result);
    } catch {
      return;
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="gap-2">
          <Sparkles className="h-4 w-4" />
          Create demo school
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create a managed demo school?</DialogTitle>
          <DialogDescription>
            EduSphere creates a separate tenant with synthetic data for guided
            evaluation. It never adds demo records to a real school.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 sm:grid-cols-2">
          {summaryItems.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex items-center gap-2 rounded-lg border bg-muted/30 p-3 text-sm"
            >
              <Icon className="h-4 w-4 shrink-0 text-primary" />
              <span>{label}</span>
            </div>
          ))}
        </div>

        <Alert className="border-blue-200 bg-blue-50 text-blue-950">
          <Mail className="h-4 w-4" />
          <AlertTitle>Credentials stay private</AlertTitle>
          <AlertDescription>
            The demo Principal&apos;s sign-in credentials are emailed to your
            SystemAdmin address. Passwords are never displayed in this dashboard.
          </AlertDescription>
        </Alert>

        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Demo school could not be created</AlertTitle>
            <AlertDescription>
              {getApiErrorMessage(
                mutation.error,
                "The request is safe to retry with the button below."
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
            Cancel
          </Button>
          <Button
            type="button"
            onClick={createDemoSchool}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            {mutation.isPending
              ? "Creating demo school..."
              : mutation.isError
                ? "Try again"
                : "Create separate demo tenant"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreateDemoSchoolDialog;
