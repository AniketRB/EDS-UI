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
import { Eye, GraduationCap } from "lucide-react";
import { Link } from "react-router-dom";
import DirectoryPerson from "./DirectoryPerson";
import { formatDirectoryDate } from "../utils/schoolDirectory.utils";

const StudentDirectoryTable = ({ students, filtered }) => {
  if (!students.length) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center">
        <GraduationCap className="mx-auto size-9 text-muted-foreground" />
        <p className="mt-3 font-medium">
          {filtered ? "No matching students" : "No students in your scope"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {filtered
            ? "Adjust the filters and try again."
            : "Students appear after an active enrolment is associated with your classes."}
        </p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Student</TableHead>
            <TableHead>Current class</TableHead>
            <TableHead>School identifiers</TableHead>
            <TableHead>Growth</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Last active</TableHead>
            <TableHead className="text-right">Profile</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {students.map((student) => (
            <TableRow key={student.id}>
              <TableCell>
                <Link
                  to={routes.TENANT.routes.studentProfile.getPath(student.id)}
                  className="block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <DirectoryPerson
                    person={student}
                    subtitle={student.email || student.studentCode || "Student"}
                  />
                </Link>
              </TableCell>
              <TableCell className="min-w-40">
                <p className="font-medium">
                  {student.enrollment?.classSection?.displayName ||
                    "Not assigned"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {student.enrollment?.rollNo
                    ? `Roll ${student.enrollment.rollNo}`
                    : "Roll number not set"}
                </p>
              </TableCell>
              <TableCell className="min-w-44 text-sm">
                <p>{student.admissionNo || "No admission number"}</p>
                <p className="text-xs text-muted-foreground">
                  {student.studentCode || "Student code pending"}
                </p>
              </TableCell>
              <TableCell>
                {student.currentGrowthScore === null ? (
                  <span className="text-sm text-muted-foreground">
                    Not available
                  </span>
                ) : (
                  <div>
                    <p className="font-semibold">
                      {student.currentGrowthScore.toFixed(2)}/5
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {student.currentGrowthState || "Current cycle"}
                    </p>
                  </div>
                )}
              </TableCell>
              <TableCell>
                <Badge
                  variant={student.status === "ACTIVE" ? "success" : "outline"}
                >
                  {student.status}
                </Badge>
              </TableCell>
              <TableCell className="min-w-32 text-sm text-muted-foreground">
                {formatDirectoryDate(student.lastLoginAt)}
              </TableCell>
              <TableCell className="text-right">
                <Button asChild size="sm" variant="outline">
                  <Link
                    to={routes.TENANT.routes.studentProfile.getPath(student.id)}
                    aria-label={`View ${student.fullName}'s profile`}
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

export default StudentDirectoryTable;
