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
import { useInviteTenantUser } from "../hooks/useTenantUsers";
import {
  getTenantUsersErrorMessage,
  tenantUserKindLabels,
} from "../utils/tenantUsers.utils";
import InviteTenantUserForm from "./InviteTenantUserForm";

const InviteTenantUserDialog = ({ schoolName, allowedKinds, onInvited }) => {
  const [open, setOpen] = useState(false);
  const mutation = useInviteTenantUser();

  const handleOpenChange = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) mutation.reset();
  };

  const invite = async (payload) => {
    const response = await mutation.mutateAsync(payload);
    setOpen(false);
    onInvited(response?.data ?? response);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <UserPlus className="h-4 w-4" /> Invite user
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Invite a school user</DialogTitle>
          <DialogDescription>
            Add {allowedKinds.map((kind) => tenantUserKindLabels[kind]).join(", ")} to {schoolName} within your tenant permissions.
          </DialogDescription>
        </DialogHeader>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>User could not be invited</AlertTitle>
            <AlertDescription>{getTenantUsersErrorMessage(mutation.error)}</AlertDescription>
          </Alert>
        ) : null}
        <InviteTenantUserForm
          allowedKinds={allowedKinds}
          onInvite={invite}
          isSubmitting={mutation.isPending}
        />
      </DialogContent>
    </Dialog>
  );
};

export default InviteTenantUserDialog;
