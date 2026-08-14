/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Eye, KeyRound, RotateCcw, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { routes } from "@/utils/app.constants";
import {
  formatTenantUserDate,
  getTenantUserProfileSummary,
  tenantUserKindLabels,
} from "../utils/tenantUsers.utils";
import TenantUserStatusBadge from "./TenantUserStatusBadge";

const TenantUsersTable = ({
  users,
  hasFilters,
  selectedStudentIds,
  onToggleStudent,
  onRotateStudent,
}) => {
  if (!users.length) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <UsersRound className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium">
          {hasFilters ? "No matching school users" : "No school users yet"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? "Adjust the search or filters and try again."
            : "Invite an allowed school user when the tenant is ready."}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              <span className="sr-only">Select for credential generation</span>
            </TableHead>
            <TableHead>User</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Profile</TableHead>
            <TableHead>Roles</TableHead>
            <TableHead>Invited</TableHead>
            <TableHead>Last login</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                {user.kind === "STUDENT" &&
                user.credentialStatus === "NOT_ISSUED" ? (
                  <Checkbox
                    checked={selectedStudentIds.includes(user.id)}
                    onCheckedChange={(checked) =>
                      onToggleStudent(user.id, Boolean(checked))
                    }
                    aria-label={`Select ${user.fullName} for credential generation`}
                  />
                ) : null}
              </TableCell>
              <TableCell>
                <p className="font-medium">
                  <ActorIdentityLink
                    actor={{ userId: user.id, kind: user.kind, fullName: user.fullName }}
                    tenantScoped
                  />
                </p>
                <p className="text-xs text-muted-foreground">
                  {user.username || user.email || "No credentials issued"}
                </p>
              </TableCell>
              <TableCell>
                <Badge variant="outline">
                  {tenantUserKindLabels[user.kind] || user.kind}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="space-y-1.5">
                  <TenantUserStatusBadge status={user.status} />
                  {user.mustChangePassword ? (
                    <p className="max-w-44 text-xs text-muted-foreground">
                      Password change required at first sign-in
                    </p>
                  ) : null}
                </div>
              </TableCell>
              <TableCell className="min-w-44">
                <p className="text-sm">{getTenantUserProfileSummary(user)}</p>
                {user.kind === "STUDENT" && user.profile?.enrollments?.[0] ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {user.profile.enrollments[0].classSection.displayName}
                    {user.profile.enrollments[0].rollNo
                      ? ` · Roll ${user.profile.enrollments[0].rollNo}`
                      : ""}
                  </p>
                ) : null}
                {user.kind === "STUDENT" &&
                (user.profile?.guardianName || user.profile?.guardianPhone) ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Guardian:{" "}
                    {[user.profile?.guardianName, user.profile?.guardianPhone]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
              </TableCell>
              <TableCell>
                <div className="flex max-w-56 flex-wrap gap-1">
                  {user.roles?.length ? (
                    user.roles.map((role) => (
                      <Badge key={role.id || role.slug} variant="secondary">
                        {role.name || role.slug}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      No roles
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell className="min-w-40">
                {formatTenantUserDate(user.invitedAt || user.createdAt)}
              </TableCell>
              <TableCell className="min-w-40">
                {formatTenantUserDate(user.lastLoginAt)}
              </TableCell>
              <TableCell>
                {user.kind === "STUDENT" ? (
                  <div className="flex flex-wrap gap-1.5">
                    <Button asChild size="xs" variant="outline">
                      <Link
                        to={routes.TENANT.routes.studentProfile.getPath(
                          user.id,
                        )}
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </Link>
                    </Button>
                    {user.credentialStatus === "NOT_ISSUED" ? (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => onToggleStudent(user.id, true)}
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Select
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => onRotateStudent(user)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Rotate
                      </Button>
                    )}
                  </div>
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default TenantUsersTable;
