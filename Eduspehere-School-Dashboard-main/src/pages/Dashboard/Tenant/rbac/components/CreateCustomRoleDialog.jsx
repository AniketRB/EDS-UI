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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Loader2, Plus } from "lucide-react";
import { useState } from "react";
import { useCreateTenantCustomRole } from "../hooks/useTenantRbac";
import {
  buildTenantCustomRolePayload,
  getTenantRbacErrorMessage,
} from "../utils/tenantRbac.utils";
import PermissionChecklist from "./PermissionChecklist";

const initialValues = { name: "", description: "", permissionIds: [] };

const CreateCustomRoleDialog = ({
  permissions,
  actorPermissions,
  onCreated,
}) => {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(initialValues);
  const [validationError, setValidationError] = useState("");
  const mutation = useCreateTenantCustomRole();

  const handleOpenChange = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      setValues(initialValues);
      setValidationError("");
      mutation.reset();
    }
  };

  const togglePermission = (permissionId, checked) => {
    setValues((current) => ({
      ...current,
      permissionIds: checked
        ? [...current.permissionIds, permissionId]
        : current.permissionIds.filter((id) => id !== permissionId),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setValidationError("");
    try {
      const payload = buildTenantCustomRolePayload(
        values,
        permissions,
        actorPermissions,
      );
      const response = await mutation.mutateAsync(payload);
      onCreated?.(response?.data ?? response);
      setOpen(false);
      setValues(initialValues);
    } catch (error) {
      if (!error?.response && !mutation.isError) {
        setValidationError(error?.issues?.[0]?.message || error.message);
      }
    }
  };

  const errorMessage =
    validationError ||
    (mutation.isError ? getTenantRbacErrorMessage(mutation.error) : "");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          New custom role
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Create a custom role</DialogTitle>
          <DialogDescription>
            The backend owns the role slug and tenant scope. You can select only
            permissions you currently hold.
          </DialogDescription>
        </DialogHeader>
        {errorMessage ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Role could not be created</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}
        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="custom-role-name">Role name</Label>
              <Input
                id="custom-role-name"
                value={values.name}
                maxLength={120}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="Class Mentor"
                autoComplete="off"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="custom-role-description">Description</Label>
              <Textarea
                id="custom-role-description"
                value={values.description}
                maxLength={1000}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder="Explain when this role should be used."
              />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <Label>Initial permissions</Label>
              <span className="text-xs text-muted-foreground">
                {values.permissionIds.length} selected
              </span>
            </div>
            <PermissionChecklist
              permissions={permissions}
              selectedIds={values.permissionIds}
              actorPermissions={actorPermissions}
              onToggle={togglePermission}
            />
          </div>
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
              type="submit"
              disabled={mutation.isPending}
              className="gap-2"
            >
              {mutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Create role
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CreateCustomRoleDialog;
