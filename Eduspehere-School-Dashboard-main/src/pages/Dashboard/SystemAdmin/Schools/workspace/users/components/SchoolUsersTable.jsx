/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Clock3, Mail, ShieldCheck, UsersRound } from "lucide-react";
import {
  formatSchoolUserDate,
  getSchoolUserInitials,
} from "../utils/schoolUsers.utils";
import SchoolUserStatusBadge from "./SchoolUserStatusBadge";

const RoleList = ({ roles }) => (
  <div className="flex flex-wrap gap-1.5">
    {roles?.length ? (
      roles.map((role) => (
        <Badge
          key={role.id || role.slug}
          variant="secondary"
          className="font-normal"
        >
          {role.name || role.slug}
        </Badge>
      ))
    ) : (
      <span className="text-sm text-muted-foreground">No roles assigned</span>
    )}
  </div>
);

const PersonIdentity = ({ user }) => (
  <div className="flex min-w-0 items-center gap-3">
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
    >
      {getSchoolUserInitials(user.fullName)}
    </span>
    <div className="min-w-0">
      <p className="truncate font-medium text-foreground">{user.fullName}</p>
      <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <Mail className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{user.email}</span>
      </p>
    </div>
  </div>
);

const SchoolUsersTable = ({ users, hasFilters, workspace }) => {
  if (!users.length) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <UsersRound className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium">
          {hasFilters
            ? `No matching ${workspace.tab.toLowerCase()}`
            : workspace.empty}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? "Adjust the search or filters and try again."
            : "This workspace will update when matching accounts are added."}
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Person</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Access</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Last active</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id} className="hover:bg-muted/25">
                <TableCell className="min-w-64">
                  <PersonIdentity user={user} />
                </TableCell>
                <TableCell>
                  <div className="space-y-1.5">
                    <SchoolUserStatusBadge status={user.status} />
                    {user.mustChangePassword ? (
                      <p className="text-xs text-muted-foreground">
                        Password change required at first sign-in
                      </p>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <RoleList roles={user.roles} />
                </TableCell>
                <TableCell className="min-w-40">
                  {formatSchoolUserDate(user.invitedAt || user.createdAt)}
                </TableCell>
                <TableCell className="min-w-40">
                  {formatSchoolUserDate(user.lastLoginAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="space-y-3 md:hidden">
        {users.map((user) => (
          <article
            key={user.id}
            className="space-y-4 rounded-xl border bg-card p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <PersonIdentity user={user} />
              <SchoolUserStatusBadge status={user.status} />
            </div>
            {user.mustChangePassword ? (
              <p className="rounded-lg bg-muted/45 px-3 py-2 text-xs text-muted-foreground">
                Password change required at first sign-in
              </p>
            ) : null}
            <div className="space-y-2 border-t pt-3">
              <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5" /> Access
              </p>
              <RoleList roles={user.roles} />
            </div>
            <dl className="grid grid-cols-2 gap-3 border-t pt-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Joined</dt>
                <dd className="mt-1">
                  {formatSchoolUserDate(user.invitedAt || user.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock3 className="h-3.5 w-3.5" /> Last active
                </dt>
                <dd className="mt-1">
                  {formatSchoolUserDate(user.lastLoginAt)}
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </>
  );
};

export default SchoolUsersTable;
