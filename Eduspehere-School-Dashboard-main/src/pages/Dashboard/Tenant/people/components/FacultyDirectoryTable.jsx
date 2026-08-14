/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { routes } from "@/utils/app.constants";
import { Eye, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import DirectoryPerson from "./DirectoryPerson";
import { formatDirectoryDate } from "../utils/schoolDirectory.utils";

const FacultyDirectoryTable = ({ faculty, filtered }) => {
  if (!faculty.length) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center">
        <UsersRound className="mx-auto size-9 text-muted-foreground" />
        <p className="mt-3 font-medium">
          {filtered ? "No matching faculty" : "No faculty profiles yet"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {filtered
            ? "Adjust the filters and try again."
            : "Faculty appear after teacher profiles are created."}
        </p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Faculty member</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Class responsibilities</TableHead>
            <TableHead>Subjects</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Last active</TableHead>
            <TableHead className="text-right">Profile</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {faculty.map((person) => (
            <TableRow key={person.id}>
              <TableCell>
                <Link
                  to={routes.TENANT.routes.facultyProfile.getPath(person.id)}
                  className="block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <DirectoryPerson
                    person={person}
                    subtitle={person.email || person.employeeNo || "Teacher"}
                  />
                </Link>
              </TableCell>
              <TableCell className="min-w-40">
                <p className="font-medium">{person.title || "Teacher"}</p>
                <p className="text-xs text-muted-foreground">
                  {person.employeeNo || "Employee ID not set"}
                </p>
              </TableCell>
              <TableCell className="min-w-56">
                <div className="flex flex-wrap gap-1">
                  {person.assignments.length ? (
                    person.assignments.slice(0, 3).map((assignment) => (
                      <Badge
                        key={`${assignment.classSection.id}-${assignment.role}`}
                        variant="secondary"
                      >
                        {assignment.classSection.displayName} ·{" "}
                        {assignment.role.replaceAll("_", " ")}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      No class responsibility
                    </span>
                  )}
                  {person.assignments.length > 3 ? (
                    <Badge variant="outline">
                      +{person.assignments.length - 3} more
                    </Badge>
                  ) : null}
                </div>
              </TableCell>
              <TableCell className="min-w-48">
                <div className="flex flex-wrap gap-1">
                  {person.subjects.length ? (
                    person.subjects.slice(0, 3).map((mapping) => (
                      <Badge
                        key={`${mapping.classSubject.classSection.id}-${mapping.classSubject.subject.id}`}
                        variant="outline"
                      >
                        {mapping.classSubject.subject.name} ·{" "}
                        {mapping.classSubject.classSection.displayName}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      No subject mapping
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Badge
                  variant={person.status === "ACTIVE" ? "success" : "outline"}
                >
                  {person.status}
                </Badge>
              </TableCell>
              <TableCell className="min-w-32 text-sm text-muted-foreground">
                {formatDirectoryDate(person.lastLoginAt)}
              </TableCell>
              <TableCell className="text-right">
                <Button asChild size="sm" variant="outline">
                  <Link
                    to={routes.TENANT.routes.facultyProfile.getPath(person.id)}
                    aria-label={`View ${person.fullName}'s profile`}
                  >
                    <Eye className="size-4" /> View
                  </Link>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default FacultyDirectoryTable;
