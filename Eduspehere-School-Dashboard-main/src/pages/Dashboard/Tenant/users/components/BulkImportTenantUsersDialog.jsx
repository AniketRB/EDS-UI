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
import { AlertCircle, FileUp } from "lucide-react";
import { useState } from "react";
import { useBulkInviteTenantUsers } from "../hooks/useTenantUsers.js";
import {
  getTenantUsersErrorMessage,
  tenantUserKindLabels,
} from "../utils/tenantUsers.utils.js";
import BulkImportTenantUsersForm from "./BulkImportTenantUsersForm.jsx";

const BulkImportTenantUsersDialog = ({
  schoolName,
  allowedKinds,
  onImported,
}) => {
  const [open, setOpen] = useState(false);
  const mutation = useBulkInviteTenantUsers();

  const handleOpenChange = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) mutation.reset();
  };

  const importUsers = async (payload) => {
    const response = await mutation.mutateAsync(payload);
    setOpen(false);
    onImported(response?.data ?? response);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <FileUp className="h-4 w-4" /> Bulk import
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Bulk import school users</DialogTitle>
          <DialogDescription>
            Add{" "}
            {allowedKinds
              .map((kind) => tenantUserKindLabels[kind])
              .join(" or ")}{" "}
            to {schoolName}. A row error rolls back the whole identity batch.
          </DialogDescription>
        </DialogHeader>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>No users were imported</AlertTitle>
            <AlertDescription>
              {getTenantUsersErrorMessage(mutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}
        <BulkImportTenantUsersForm
          allowedKinds={allowedKinds}
          onImport={importUsers}
          isSubmitting={mutation.isPending}
        />
      </DialogContent>
    </Dialog>
  );
};

export default BulkImportTenantUsersDialog;
