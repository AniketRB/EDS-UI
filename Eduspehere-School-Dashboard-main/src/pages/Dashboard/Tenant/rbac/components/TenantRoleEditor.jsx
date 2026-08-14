/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LockKeyhole,
  Save,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useReplaceTenantRolePermissions } from "../hooks/useTenantRbac";
import {
  buildTenantRolePermissionPayload,
  getTenantRbacErrorMessage,
  getTenantRoleMutationBlock,
} from "../utils/tenantRbac.utils";
import PermissionChecklist from "./PermissionChecklist";

const sorted = (ids) => [...ids].sort();

const TenantRoleEditor = ({
  role,
  permissions,
  actorKind,
  actorPermissions,
  canManage,
}) => {
  const originalIds = useMemo(
    () => sorted(role?.permissions?.map((permission) => permission.id) ?? []),
    [role],
  );
  const [selectedIds, setSelectedIds] = useState(originalIds);
  const [validationError, setValidationError] = useState("");
  const mutation = useReplaceTenantRolePermissions();
  const resetMutation = mutation.reset;
  const blockReason = getTenantRoleMutationBlock({
    actorKind,
    canManage,
    role,
  });

  useEffect(() => {
    setSelectedIds(originalIds);
    setValidationError("");
    resetMutation();
  }, [originalIds, resetMutation, role?.id]);

  if (!role) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          Select a role to review its canonical permissions.
        </CardContent>
      </Card>
    );
  }

  const togglePermission = (permissionId, checked) => {
    setSelectedIds((current) =>
      checked
        ? [...new Set([...current, permissionId])]
        : current.filter((id) => id !== permissionId),
    );
    setValidationError("");
  };

  const dirty =
    JSON.stringify(sorted(selectedIds)) !== JSON.stringify(originalIds);

  const save = async () => {
    setValidationError("");
    try {
      const payload = buildTenantRolePermissionPayload(
        selectedIds,
        permissions,
        actorPermissions,
      );
      await mutation.mutateAsync({ roleId: role.id, payload });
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
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{role.name}</CardTitle>
              <Badge variant={role.isSystem ? "secondary" : "outline"}>
                {role.isSystem ? "System role" : "Custom role"}
              </Badge>
            </div>
            <CardDescription className="mt-1">
              {role.description || role.slug}
            </CardDescription>
          </div>
          <Badge variant="outline">{selectedIds.length} permissions</Badge>
        </div>
        {blockReason ? (
          <Alert>
            <LockKeyhole className="h-4 w-4" />
            <AlertTitle>Read-only role</AlertTitle>
            <AlertDescription>{blockReason}</AlertDescription>
          </Alert>
        ) : null}
        {errorMessage ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Permission set was not saved</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}
        {mutation.isSuccess && !dirty ? (
          <Alert>
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>Permission set saved</AlertTitle>
            <AlertDescription>
              The role and its access settings have been updated.
            </AlertDescription>
          </Alert>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        <PermissionChecklist
          permissions={permissions}
          selectedIds={selectedIds}
          actorPermissions={actorPermissions}
          onToggle={togglePermission}
          readOnly={Boolean(blockReason)}
        />
        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Permission changes are replaced atomically. There is no role
            deletion control.
          </p>
          <Button
            type="button"
            className="gap-2"
            disabled={Boolean(blockReason) || !dirty || mutation.isPending}
            onClick={save}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save permission set
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default TenantRoleEditor;
