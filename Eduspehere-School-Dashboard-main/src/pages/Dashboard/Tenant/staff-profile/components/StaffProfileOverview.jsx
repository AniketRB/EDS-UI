/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Building2, Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import { formatStaffProfileDate } from "../utils/staffProfile.utils";

const Detail = ({ label, children }) => (
  <div>
    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {label}
    </dt>
    <dd className="mt-1 break-words text-sm">{children || "Not provided"}</dd>
  </div>
);

export const StaffIdentityCard = ({ data }) => {
  const initials = data.user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-primary/10 font-semibold text-primary">
            {data.user.avatarUrl ? (
              <img
                src={data.user.avatarUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              initials || <UserRound className="h-6 w-6" />
            )}
          </div>
          <div className="min-w-0">
            <CardTitle className="break-words text-xl">
              {data.user.fullName}
            </CardTitle>
            <CardDescription className="mt-1">
              {data.profile.title ||
                (data.user.kind === "TEACHER" ? "Teacher" : "School staff")}
            </CardDescription>
            <div className="mt-2 flex flex-wrap gap-2">
              {data.roles.map((role) => (
                <Badge key={role.id} variant="secondary">
                  {role.name}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Employee ID">{data.profile.employeeNo}</Detail>
          <Detail label="School">
            <span className="inline-flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />{" "}
              {data.school.name}
            </span>
          </Detail>
          <Detail label="Email">
            <span className="inline-flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />{" "}
              {data.user.email}
            </span>
          </Detail>
          <Detail label="Phone">
            <span className="inline-flex items-center gap-2">
              <Phone className="h-4 w-4 text-muted-foreground" />{" "}
              {data.user.phone}
            </span>
          </Detail>
          {data.user.kind === "TEACHER" ? (
            <>
              <Detail label="Experience">{data.profile.experience}</Detail>
              <Detail label="Joined">
                {formatStaffProfileDate(data.profile.joinedOn)}
              </Detail>
              <div className="sm:col-span-2">
                <Detail label="Education">{data.profile.education}</Detail>
              </div>
            </>
          ) : (
            <Detail label="Years in education">{data.profile.years}</Detail>
          )}
          <div className="sm:col-span-2">
            <Detail label="Biography">{data.profile.bio}</Detail>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
};

export const StaffAccessCard = ({ data }) => (
  <Card>
    <CardHeader>
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-primary" />
        <CardTitle>Role & permissions</CardTitle>
      </div>
      <CardDescription>
        Read-only effective access, including administrator-managed overrides.
      </CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {data.roles.length ? (
          data.roles.map((role) => <Badge key={role.id}>{role.name}</Badge>)
        ) : (
          <p className="text-sm text-muted-foreground">
            No active role is assigned.
          </p>
        )}
      </div>
      <div
        className="max-h-48 overflow-y-auto rounded-lg border p-3"
        tabIndex={0}
      >
        <div className="flex flex-wrap gap-2">
          {data.permissions.length ? (
            data.permissions.map((permission) => (
              <Badge key={permission} variant="outline">
                {permission}
              </Badge>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              No effective permissions.
            </p>
          )}
        </div>
      </div>
    </CardContent>
  </Card>
);
