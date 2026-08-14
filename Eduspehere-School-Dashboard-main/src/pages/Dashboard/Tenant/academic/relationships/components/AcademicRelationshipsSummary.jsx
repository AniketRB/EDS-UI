/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BookOpenCheck, GraduationCap, UsersRound } from "lucide-react";
import ActorIdentityLink from "../../../components/ActorIdentityLink";
import {
  formatRelationshipDate,
  formatTeacherRole,
} from "../utils/academicRelationships.utils";

const Empty = ({ children }) => (
  <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
    {children}
  </p>
);

const AcademicRelationshipsSummary = ({ relationships }) => (
  <div className="grid gap-4 xl:grid-cols-3">
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2"><UsersRound className="h-4 w-4 text-primary" /><CardTitle>Class teachers</CardTitle></div>
        <CardDescription>{relationships.teacherAssignments.length} assignments</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {relationships.teacherAssignments.length ? relationships.teacherAssignments.map((assignment) => (
          <div key={assignment.id} className="rounded-md border p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><p className="font-medium"><ActorIdentityLink actor={{ ...assignment.teacher, kind: "TEACHER" }} tenantScoped /></p>{assignment.isPrimary ? <Badge>Primary</Badge> : null}</div>
            <p className="text-xs text-muted-foreground">{formatTeacherRole(assignment.role)} · {assignment.teacher.employeeNo || "No employee number"}</p>
            <p className="mt-1 text-xs text-muted-foreground">{formatRelationshipDate(assignment.startsOn)} – {formatRelationshipDate(assignment.endsOn)}</p>
          </div>
        )) : <Empty>No class-level teacher assignments.</Empty>}
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <div className="flex items-center gap-2"><BookOpenCheck className="h-4 w-4 text-primary" /><CardTitle>Subject teachers</CardTitle></div>
        <CardDescription>{relationships.classSubjects.length} class subjects</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {relationships.classSubjects.length ? relationships.classSubjects.map((classSubject) => (
          <div key={classSubject.id} className="rounded-md border p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><p className="font-medium">{classSubject.subject.name}</p>{classSubject.isCore ? <Badge variant="secondary">Core</Badge> : null}</div>
            <div className="mt-2 space-y-1">
              {classSubject.teacherMappings.length ? classSubject.teacherMappings.map((mapping) => (
                <p key={mapping.id} className="text-xs text-muted-foreground"><ActorIdentityLink actor={{ ...mapping.teacher, kind: "TEACHER" }} tenantScoped />{mapping.isPrimary ? " · Primary" : ""}</p>
              )) : <p className="text-xs text-muted-foreground">No teacher mapped</p>}
            </div>
          </div>
        )) : <Empty>No subjects are assigned to this class.</Empty>}
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <div className="flex items-center gap-2"><GraduationCap className="h-4 w-4 text-primary" /><CardTitle>Roster</CardTitle></div>
        <CardDescription>{relationships.enrollments.filter((item) => item.isCurrent).length} current students{relationships.capacity ? ` · capacity ${relationships.capacity}` : ""}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {relationships.enrollments.length ? relationships.enrollments.map((enrollment) => (
          <div key={enrollment.id} className="rounded-md border p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><p className="font-medium"><ActorIdentityLink actor={{ ...enrollment.student, kind: "STUDENT" }} tenantScoped /></p><Badge variant={enrollment.isCurrent ? "default" : "outline"}>{enrollment.isCurrent ? "Current" : "History"}</Badge></div>
            <p className="text-xs text-muted-foreground">Roll {enrollment.rollNo || enrollment.student.rollNo || "not set"} · {enrollment.academicYear.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">Joined {formatRelationshipDate(enrollment.joinedOn)}{enrollment.leftOn ? ` · Left ${formatRelationshipDate(enrollment.leftOn)}` : ""}</p>
          </div>
        )) : <Empty>No enrollment records for this class.</Empty>}
      </CardContent>
    </Card>
  </div>
);

export default AcademicRelationshipsSummary;
