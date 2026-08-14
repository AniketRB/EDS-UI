/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertCircle, Loader2, PlusCircle } from "lucide-react";
import { useState } from "react";
import { useAssignTenantUserRole } from "../hooks/useTenantRbac";
import {
  buildTenantRoleAssignmentPayload,
  getAssignableTenantRoles,
  getTenantRbacErrorMessage,
} from "../utils/tenantRbac.utils";

const initialValues = { roleId: "", startsAt: "", endsAt: "" };

const TenantRoleAssignmentForm = ({
  targetUser,
  roles,
  actorPermissions,
  disabledReason,
}) => {
  const [values, setValues] = useState(initialValues);
  const [validationError, setValidationError] = useState("");
  const mutation = useAssignTenantUserRole();
  const assignableRoles = getAssignableTenantRoles(
    roles,
    targetUser,
    actorPermissions,
  );
  const selectedRoleIsAssignable = assignableRoles.some(
    (role) => role.id === values.roleId,
  );

  const submit = async (event) => {
    event.preventDefault();
    setValidationError("");
    try {
      const payload = buildTenantRoleAssignmentPayload(values);
      await mutation.mutateAsync({ userId: targetUser.id, payload });
      setValues(initialValues);
    } catch (error) {
      if (!error?.response) {
        setValidationError(error?.issues?.[0]?.message || error.message);
      }
    }
  };

  const errorMessage =
    validationError ||
    (mutation.isError ? getTenantRbacErrorMessage(mutation.error) : "");

  return (
    <form className="space-y-4" onSubmit={submit}>
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Role was not assigned</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="rbac-role-assignment">Role</Label>
        <Select
          value={values.roleId}
          onValueChange={(roleId) =>
            setValues((current) => ({ ...current, roleId }))
          }
          disabled={Boolean(disabledReason) || mutation.isPending}
        >
          <SelectTrigger id="rbac-role-assignment">
            <SelectValue placeholder="Select a compatible role" />
          </SelectTrigger>
          <SelectContent>
            {assignableRoles.map((role) => (
              <SelectItem key={role.id} value={role.id}>
                {role.name} {role.isSystem ? "(system)" : "(custom)"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Principal is never assignable here. System roles appear only for their
          matching user type, and every role permission must already be part of
          your effective access.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="rbac-role-start">Starts at (optional)</Label>
          <Input
            id="rbac-role-start"
            type="datetime-local"
            value={values.startsAt}
            disabled={Boolean(disabledReason) || mutation.isPending}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                startsAt: event.target.value,
              }))
            }
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rbac-role-end">Ends at (optional)</Label>
          <Input
            id="rbac-role-end"
            type="datetime-local"
            value={values.endsAt}
            disabled={Boolean(disabledReason) || mutation.isPending}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                endsAt: event.target.value,
              }))
            }
          />
        </div>
      </div>
      <Button
        type="submit"
        className="gap-2"
        disabled={
          Boolean(disabledReason) ||
          mutation.isPending ||
          !selectedRoleIsAssignable
        }
      >
        {mutation.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <PlusCircle className="h-4 w-4" />
        )}
        Append role assignment
      </Button>
      {mutation.isSuccess ? (
        <p className="text-sm text-emerald-700">
          Role assignment added without replacing prior history.
        </p>
      ) : null}
    </form>
  );
};

export default TenantRoleAssignmentForm;
