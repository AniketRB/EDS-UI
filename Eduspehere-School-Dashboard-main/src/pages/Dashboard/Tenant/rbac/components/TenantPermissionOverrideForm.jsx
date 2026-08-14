/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Loader2, Save } from "lucide-react";
import { useState } from "react";
import { useSetTenantUserPermissionOverride } from "../hooks/useTenantRbac";
import {
  buildTenantPermissionOverridePayload,
  getTenantRbacErrorMessage,
  isTenantPermissionGrantable,
} from "../utils/tenantRbac.utils";

const initialValues = { permissionId: "", allowed: true, reason: "" };

const TenantPermissionOverrideForm = ({
  targetUser,
  permissions,
  actorPermissions,
  disabledReason,
}) => {
  const [values, setValues] = useState(initialValues);
  const [validationError, setValidationError] = useState("");
  const mutation = useSetTenantUserPermissionOverride();
  const selectedPermission = permissions.find(
    (permission) => permission.id === values.permissionId,
  );
  const unauthorizedGrant =
    values.allowed &&
    selectedPermission &&
    !isTenantPermissionGrantable(selectedPermission, actorPermissions);

  const submit = async (event) => {
    event.preventDefault();
    setValidationError("");
    if (unauthorizedGrant) {
      setValidationError(
        "You cannot grant a permission you do not currently hold.",
      );
      return;
    }
    try {
      const payload = buildTenantPermissionOverridePayload(values);
      await mutation.mutateAsync({
        userId: targetUser.id,
        permissionId: values.permissionId,
        payload,
      });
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
          <AlertTitle>Override was not saved</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="rbac-override-permission">Permission</Label>
          <Select
            value={values.permissionId}
            onValueChange={(permissionId) =>
              setValues((current) => ({ ...current, permissionId }))
            }
            disabled={Boolean(disabledReason) || mutation.isPending}
          >
            <SelectTrigger id="rbac-override-permission">
              <SelectValue placeholder="Select a permission" />
            </SelectTrigger>
            <SelectContent>
              {permissions.map((permission) => (
                <SelectItem key={permission.id} value={permission.id}>
                  {permission.name} · {permission.slug}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rbac-override-effect">Override effect</Label>
          <Select
            value={values.allowed ? "ALLOW" : "DENY"}
            onValueChange={(value) =>
              setValues((current) => ({
                ...current,
                allowed: value === "ALLOW",
              }))
            }
            disabled={Boolean(disabledReason) || mutation.isPending}
          >
            <SelectTrigger id="rbac-override-effect">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALLOW">Explicitly allow</SelectItem>
              <SelectItem value="DENY">Explicitly deny</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {unauthorizedGrant ? (
        <p className="text-sm text-destructive">
          You may deny this permission, but you cannot grant it because it is
          not in your canonical effective set.
        </p>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="rbac-override-reason">Reason</Label>
        <Textarea
          id="rbac-override-reason"
          value={values.reason}
          maxLength={500}
          disabled={Boolean(disabledReason) || mutation.isPending}
          onChange={(event) =>
            setValues((current) => ({ ...current, reason: event.target.value }))
          }
          placeholder="Explain why this individual override is necessary."
        />
      </div>
      <Button
        type="submit"
        className="gap-2"
        disabled={
          Boolean(disabledReason) ||
          mutation.isPending ||
          !values.permissionId ||
          unauthorizedGrant
        }
      >
        {mutation.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        Save permission override
      </Button>
      {mutation.isSuccess ? (
        <p className="text-sm text-emerald-700">
          Permission override saved and audited.
        </p>
      ) : null}
    </form>
  );
};

export default TenantPermissionOverrideForm;
