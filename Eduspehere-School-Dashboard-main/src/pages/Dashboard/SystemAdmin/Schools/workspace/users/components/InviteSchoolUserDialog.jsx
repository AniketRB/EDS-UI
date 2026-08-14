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
import { AlertCircle, UserPlus } from "lucide-react";
import { useState } from "react";
import { getApiErrorMessage } from "../../../utils/school.utils";
import { useInviteSchoolUser } from "../hooks/useSchoolUsers";
import InviteSchoolUserForm from "./InviteSchoolUserForm";

const InviteSchoolUserDialog = ({ schoolId, schoolName, onInvited }) => {
  const [open, setOpen] = useState(false);
  const mutation = useInviteSchoolUser(schoolId);

  const handleOpenChange = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) mutation.reset();
  };

  const inviteUser = async (payload) => {
    const response = await mutation.mutateAsync(payload);
    setOpen(false);
    onInvited(response?.data ?? response);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <UserPlus className="h-4 w-4" />
          Invite school leader
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a school leader</DialogTitle>
          <DialogDescription>
            Add a Principal or School Admin to {schoolName}. EduSphere handles
            credential generation and delivery securely.
          </DialogDescription>
        </DialogHeader>

        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>User could not be invited</AlertTitle>
            <AlertDescription>
              {getApiErrorMessage(
                mutation.error,
                "Check the details and try again.",
              )}
            </AlertDescription>
          </Alert>
        ) : null}

        <InviteSchoolUserForm
          onInvite={inviteUser}
          isSubmitting={mutation.isPending}
        />
      </DialogContent>
    </Dialog>
  );
};

export default InviteSchoolUserDialog;
