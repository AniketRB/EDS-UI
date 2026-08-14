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
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import {
  Eye,
  LockKeyhole,
  RefreshCw,
  Search,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import { hasTenantPermission } from "../utils/tenantContext.utils";
import CreateCustomRoleDialog from "./components/CreateCustomRoleDialog";
import TenantRoleEditor from "./components/TenantRoleEditor";
import TenantUserAccessManager from "./components/TenantUserAccessManager";
import {
  useTenantRbacPermissions,
  useTenantRbacRoles,
} from "./hooks/useTenantRbac";
import { normalizeTenantRbacPagination } from "./utils/tenantRbac.utils";

const TenantRbacContent = ({ tenantContext }) => {
  const [roleSearch, setRoleSearch] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const rolesQuery = useTenantRbacRoles();
  const permissionsQuery = useTenantRbacPermissions();
  const roleItems = rolesQuery.data?.items;
  const permissionItems = permissionsQuery.data?.items;
  const roles = useMemo(
    () => (Array.isArray(roleItems) ? roleItems : []),
    [roleItems],
  );
  const permissions = useMemo(
    () => (Array.isArray(permissionItems) ? permissionItems : []),
    [permissionItems],
  );
  const pagination = normalizeTenantRbacPagination(rolesQuery.data?.pagination);
  const canManage = hasTenantPermission(
    tenantContext,
    PERMISSIONS.MANAGE_TENANT_RBAC,
  );
  const canBrowseUsers = hasTenantPermission(
    tenantContext,
    PERMISSIONS.MANAGE_TENANT_USERS,
  );
  const filteredRoles = useMemo(() => {
    const normalized = roleSearch.trim().toLowerCase();
    if (!normalized) return roles;
    return roles.filter((role) =>
      [role.name, role.slug, role.description]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(normalized)),
    );
  }, [roleSearch, roles]);
  const selectedRole = roles.find((role) => role.id === selectedRoleId) || null;

  useEffect(() => {
    if (!roles.length) {
      setSelectedRoleId("");
      return;
    }
    if (!roles.some((role) => role.id === selectedRoleId)) {
      setSelectedRoleId(roles[0].id);
    }
  }, [roles, selectedRoleId]);

  const loading = rolesQuery.isLoading || permissionsQuery.isLoading;
  const errorQuery = rolesQuery.isError
    ? rolesQuery
    : permissionsQuery.isError
      ? permissionsQuery
      : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">
            Canonical access control
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Roles and permissions
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Review {tenantContext.school.name}&apos;s permission catalogue,
            manage allowed role sets, and append user access without deleting
            history.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{pagination.total} roles</Badge>
          <Badge variant="outline">{permissions.length} permissions</Badge>
          {rolesQuery.isFetching || permissionsQuery.isFetching ? (
            <Badge variant="secondary" className="gap-1">
              <RefreshCw className="h-3 w-3 animate-spin" /> Refreshing
            </Badge>
          ) : null}
          {canManage ? (
            <CreateCustomRoleDialog
              permissions={permissions}
              actorPermissions={tenantContext.permissions}
              onCreated={(role) => setSelectedRoleId(role?.id || "")}
            />
          ) : null}
        </div>
      </div>

      <Alert className="bg-muted/30">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Access is protected</AlertTitle>
        <AlertDescription>
          You can only give access that you already manage. You cannot change
          your own access, change Principal access, or manage people from
          another school. Access is changed here, not deleted.
        </AlertDescription>
      </Alert>
      {!canManage ? (
        <Alert>
          <Eye className="h-4 w-4" />
          <AlertTitle>Read-only access</AlertTitle>
          <AlertDescription>
            You can view roles and access settings, but you cannot change them.
            Ask a school administrator if an update is needed.
          </AlertDescription>
        </Alert>
      ) : null}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="h-96 animate-pulse rounded-lg border bg-muted/40" />
          <div className="h-96 animate-pulse rounded-lg border bg-muted/40" />
        </div>
      ) : null}
      {errorQuery ? (
        <TenantErrorState
          error={errorQuery.error}
          onRetry={() => {
            rolesQuery.refetch();
            permissionsQuery.refetch();
          }}
          title="Roles and permissions could not be loaded"
        />
      ) : null}

      {!loading && !errorQuery ? (
        <Tabs defaultValue="roles" className="space-y-4">
          <WorkspaceTabsList>
            <WorkspaceTabsTrigger value="roles" className="gap-2">
              <ShieldCheck className="h-4 w-4" /> Roles
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="users" className="gap-2">
              <UsersRound className="h-4 w-4" /> User access
            </WorkspaceTabsTrigger>
          </WorkspaceTabsList>

          <TabsContent value="roles" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
              <Card className="h-fit">
                <CardHeader>
                  <CardTitle>School roles</CardTitle>
                  <CardDescription>
                    System roles are labelled and never deletable.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={roleSearch}
                      onChange={(event) => setRoleSearch(event.target.value)}
                      className="pl-9"
                      placeholder="Filter roles"
                      aria-label="Filter roles"
                    />
                  </div>
                  <div className="space-y-2">
                    {filteredRoles.length ? (
                      filteredRoles.map((role) => (
                        <Button
                          key={role.id}
                          type="button"
                          variant={
                            role.id === selectedRoleId ? "secondary" : "ghost"
                          }
                          className="h-auto w-full justify-start px-3 py-2 text-left"
                          onClick={() => setSelectedRoleId(role.id)}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">
                              {role.name}
                            </span>
                            <span className="block truncate text-xs font-normal text-muted-foreground">
                              {role.slug} · {role.permissions.length}{" "}
                              permissions
                            </span>
                          </span>
                          {role.isSystem ? (
                            <LockKeyhole className="ml-2 h-3.5 w-3.5 shrink-0" />
                          ) : null}
                        </Button>
                      ))
                    ) : (
                      <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
                        No matching roles.
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
              <TenantRoleEditor
                role={selectedRole}
                permissions={permissions}
                actorKind={tenantContext.user.kind}
                actorPermissions={tenantContext.permissions}
                canManage={canManage}
              />
            </div>
          </TabsContent>

          <TabsContent value="users">
            {canBrowseUsers ? (
              <TenantUserAccessManager
                tenantContext={tenantContext}
                roles={roles}
                permissions={permissions}
                canManage={canManage}
              />
            ) : (
              <Alert>
                <LockKeyhole className="h-4 w-4" />
                <AlertTitle>You cannot search the school directory</AlertTitle>
                <AlertDescription>
                  You can still view roles and access settings above. Ask a
                  school administrator if you need to change access for a person.
                </AlertDescription>
              </Alert>
            )}
          </TabsContent>
        </Tabs>
      ) : null}
    </div>
  );
};

const TenantRbac = () => {
  const { tenantContext } = useOutletContext();
  if (!hasTenantPermission(tenantContext, PERMISSIONS.VIEW_TENANT_RBAC)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantRbacContent tenantContext={tenantContext} />;
};

export default TenantRbac;
