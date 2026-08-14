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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import TenantErrorState from "../../components/TenantErrorState";
import { useTenantUsers } from "../../users/hooks/useTenantUsers";
import { tenantUserKindLabels } from "../../users/utils/tenantUsers.utils";
import {
  History,
  KeyRound,
  LockKeyhole,
  Search,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useTenantRbacUserAccess } from "../hooks/useTenantRbac";
import {
  formatTenantRbacDate,
  getTenantUserMutationBlock,
  isTenantRoleAssignmentActive,
} from "../utils/tenantRbac.utils";
import TenantPermissionOverrideForm from "./TenantPermissionOverrideForm";
import TenantRoleAssignmentForm from "./TenantRoleAssignmentForm";

const TenantUserAccessManager = ({
  tenantContext,
  roles,
  permissions,
  canManage,
}) => {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const filters = useMemo(
    () => ({ page: 1, limit: 100, search, kind: "ALL", status: "ALL" }),
    [search],
  );
  const usersQuery = useTenantUsers(filters);
  const users = Array.isArray(usersQuery.data?.items)
    ? usersQuery.data.items
    : [];
  const accessQuery = useTenantRbacUserAccess(selectedUserId);
  const targetUser =
    accessQuery.data?.user || users.find((user) => user.id === selectedUserId);
  const blockReason = getTenantUserMutationBlock({
    actorUserId: tenantContext.user.id,
    canManage,
    targetUser,
  });

  const submitSearch = (event) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setSelectedUserId("");
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Choose a school user</CardTitle>
          <CardDescription>
            Review canonical effective access before appending a role window or
            saving an individual override. Up to 100 directory matches are
            shown.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={submitSearch}
          >
            <Input
              value={searchInput}
              maxLength={160}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by name or email"
              aria-label="Search school users"
            />
            <Button type="submit" variant="outline" className="gap-2">
              <Search className="h-4 w-4" /> Search
            </Button>
          </form>
          {usersQuery.isError ? (
            <TenantErrorState
              error={usersQuery.error}
              onRetry={usersQuery.refetch}
              title="School directory could not be loaded"
            />
          ) : (
            <Select
              value={selectedUserId}
              onValueChange={setSelectedUserId}
              disabled={usersQuery.isLoading || !users.length}
            >
              <SelectTrigger aria-label="Select a school user">
                <SelectValue
                  placeholder={
                    usersQuery.isLoading
                      ? "Loading school users…"
                      : "Select a school user"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.fullName} ·{" "}
                    {tenantUserKindLabels[user.kind] || user.kind}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </CardContent>
      </Card>

      {!selectedUserId ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <UserRoundCheck className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
          <p className="font-medium">Select a user to inspect access</p>
          <p className="text-sm text-muted-foreground">
            No role or override mutation is available until a canonical user
            record is loaded.
          </p>
        </div>
      ) : null}

      {selectedUserId && accessQuery.isLoading ? (
        <div className="h-48 animate-pulse rounded-lg border bg-muted/40" />
      ) : null}
      {selectedUserId && accessQuery.isError ? (
        <TenantErrorState
          error={accessQuery.error}
          onRetry={accessQuery.refetch}
          title="User access could not be loaded"
        />
      ) : null}

      {accessQuery.data?.user ? (
        <div className="space-y-5">
          <Card>
            <CardHeader className="gap-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle>{accessQuery.data.user.fullName}</CardTitle>
                  <CardDescription>
                    {accessQuery.data.user.email}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline">
                    {tenantUserKindLabels[accessQuery.data.user.kind] ||
                      accessQuery.data.user.kind}
                  </Badge>
                  <Badge variant="secondary">
                    {accessQuery.data.user.status}
                  </Badge>
                </div>
              </div>
              {blockReason ? (
                <Alert>
                  <LockKeyhole className="h-4 w-4" />
                  <AlertTitle>Access changes are blocked</AlertTitle>
                  <AlertDescription>{blockReason}</AlertDescription>
                </Alert>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">
                  Current effective permissions
                </h3>
                <Badge variant="outline">
                  {accessQuery.data.effectivePermissions?.length ?? 0}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {accessQuery.data.effectivePermissions?.length ? (
                  accessQuery.data.effectivePermissions.map((permission) => (
                    <Badge key={permission} variant="secondary">
                      {permission}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No effective permissions.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <History className="h-4 w-4" /> Append role window
                </CardTitle>
                <CardDescription>
                  Existing and expired assignments remain immutable history.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TenantRoleAssignmentForm
                  key={`assignment-${accessQuery.data.user.id}`}
                  targetUser={accessQuery.data.user}
                  roles={roles}
                  actorPermissions={tenantContext.permissions}
                  disabledReason={blockReason}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <KeyRound className="h-4 w-4" /> Permission override
                </CardTitle>
                <CardDescription>
                  Allowed grants are limited to your current effective
                  permissions.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TenantPermissionOverrideForm
                  key={`override-${accessQuery.data.user.id}`}
                  targetUser={accessQuery.data.user}
                  permissions={permissions}
                  actorPermissions={tenantContext.permissions}
                  disabledReason={blockReason}
                />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Role assignment history</CardTitle>
              <CardDescription>
                This table is read-only. The UI intentionally exposes no delete
                action.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Role</TableHead>
                      <TableHead>State</TableHead>
                      <TableHead>Starts</TableHead>
                      <TableHead>Ends</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {accessQuery.data.roleAssignments?.length ? (
                      accessQuery.data.roleAssignments.map((assignment) => (
                        <TableRow key={assignment.id}>
                          <TableCell className="font-medium">
                            {assignment.role.name}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                isTenantRoleAssignmentActive(assignment)
                                  ? "default"
                                  : "outline"
                              }
                            >
                              {isTenantRoleAssignmentActive(assignment)
                                ? "Active"
                                : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {formatTenantRbacDate(assignment.startsAt)}
                          </TableCell>
                          <TableCell>
                            {formatTenantRbacDate(assignment.endsAt)}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="text-center text-muted-foreground"
                        >
                          No role assignments.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Individual overrides</CardTitle>
              <CardDescription>
                Overrides remain visible with their audit reason; saving the
                same permission updates it in place and records the change.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {accessQuery.data.permissionOverrides?.length ? (
                accessQuery.data.permissionOverrides.map((override) => (
                  <div
                    key={override.id}
                    className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div>
                      <p className="font-medium">{override.permission.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {override.permission.slug} ·{" "}
                        {override.reason || "No reason recorded"}
                      </p>
                    </div>
                    <Badge
                      variant={override.allowed ? "default" : "destructive"}
                    >
                      {override.allowed ? "Allowed" : "Denied"}
                    </Badge>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No individual overrides.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
};

export default TenantUserAccessManager;
