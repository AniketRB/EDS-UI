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
import { AlertCircle, Plus } from "lucide-react";
import { useState } from "react";
import { useCreateSchoolTenant } from "../hooks/useSystemAdminSchools";
import { getApiErrorMessage } from "../utils/school.utils";
import SchoolForm from "./SchoolForm";

const CreateSchoolDialog = ({ onCreated }) => {
  const [open, setOpen] = useState(false);
  const mutation = useCreateSchoolTenant();

  const handleOpenChange = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) mutation.reset();
  };

  const handleCreate = async (payload) => {
    const response = await mutation.mutateAsync(payload);
    setOpen(false);
    onCreated(response?.data ?? response);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Register school
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Register a school</DialogTitle>
          <DialogDescription>
            Start with the school name. You can complete its profile, users,
            academics, and configuration from the school workspace.
          </DialogDescription>
        </DialogHeader>

        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>School could not be created</AlertTitle>
            <AlertDescription>
              {getApiErrorMessage(mutation.error, "Check the school name and try again.")}
            </AlertDescription>
          </Alert>
        ) : null}

        <SchoolForm
          onCreate={handleCreate}
          isSubmitting={mutation.isPending}
        />
      </DialogContent>
    </Dialog>
  );
};

export default CreateSchoolDialog;
