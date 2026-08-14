/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import SchoolErrorState from "@/pages/Dashboard/SystemAdmin/Schools/components/SchoolErrorState";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { CheckCircle2, Link2, Loader2, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { hasTenantPermission } from "../../utils/tenantContext.utils";
import AcademicRelationshipsSummary from "./components/AcademicRelationshipsSummary";
import EnrollmentMovementForm from "./forms/EnrollmentMovementForm";
import StudentEnrollmentForm from "./forms/StudentEnrollmentForm";
import SubjectTeacherMappingForm from "./forms/SubjectTeacherMappingForm";
import TeacherAssignmentForm from "./forms/TeacherAssignmentForm";
import {
  useTenantClassRelationships,
  useTenantRelationshipUsers,
} from "./hooks/useAcademicRelationships";

const TenantAcademicRelationships = ({ tenantContext, setup }) => {
  const [classSectionId, setClassSectionId] = useState("");
  const [notice, setNotice] = useState(null);
  const canResolveUsers = hasTenantPermission(
    tenantContext,
    PERMISSIONS.MANAGE_TENANT_USERS,
  );
  const relationshipsQuery = useTenantClassRelationships(classSectionId);
  const teachersQuery = useTenantRelationshipUsers(
    "TEACHER",
    canResolveUsers && Boolean(classSectionId),
  );
  const studentsQuery = useTenantRelationshipUsers(
    "STUDENT",
    canResolveUsers && Boolean(classSectionId),
  );
  const relationships = relationshipsQuery.data;
  const teachers = Array.isArray(teachersQuery.data?.items)
    ? teachersQuery.data.items.filter((user) =>
        ["ACTIVE", "INVITED"].includes(user.status),
      )
    : [];
  const students = Array.isArray(studentsQuery.data?.items)
    ? studentsQuery.data.items.filter((user) =>
        ["ACTIVE", "INVITED"].includes(user.status),
      )
    : [];
  const manualUsers =
    !canResolveUsers || teachersQuery.isError || studentsQuery.isError;
  const usersLoading = teachersQuery.isLoading || studentsQuery.isLoading;
  const classes = (setup.classSections ?? []).filter(
    (item) => item.isActive !== false && item.academicYear?.isLocked !== true,
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>5. Class relationships and roster</CardTitle>
            <CardDescription>
              Manage class teachers, subject mappings, enrollments, and
              historical movements inside one server-owned tenant boundary.
            </CardDescription>
          </div>
          {relationshipsQuery.isFetching ? (
            <Badge variant="secondary" className="gap-1">
              <Loader2 className="h-3 w-3 animate-spin" /> Refreshing
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {!classes.length ? (
          <Alert>
            <Link2 className="h-4 w-4" />
            <AlertTitle>Create an unlocked class section first</AlertTitle>
            <AlertDescription>
              Relationships require a class section in an unlocked academic
              year.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="max-w-xl space-y-2">
            <label
              htmlFor="tenant-relationship-class"
              className="text-sm font-medium"
            >
              Class section
            </label>
            <Select
              value={classSectionId}
              onValueChange={(value) => {
                setClassSectionId(value);
                setNotice(null);
              }}
            >
              <SelectTrigger id="tenant-relationship-class">
                <SelectValue placeholder="Select a class to manage" />
              </SelectTrigger>
              <SelectContent>
                {classes.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.displayName} · {item.academicYear.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {notice ? (
          <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>Academic relationship saved</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        ) : null}
        {manualUsers && classSectionId ? (
          <Alert>
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle>People search is unavailable</AlertTitle>
            <AlertDescription>
              Enter the person’s EduSphere user ID instead. Only people from
              this school can be added.
            </AlertDescription>
          </Alert>
        ) : null}

        {relationshipsQuery.isLoading ? (
          <div className="flex items-center gap-2 rounded-lg border p-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading class
            relationships...
          </div>
        ) : null}
        {relationshipsQuery.isError ? (
          <SchoolErrorState
            error={relationshipsQuery.error}
            onRetry={relationshipsQuery.refetch}
            title="Class relationships could not be loaded"
          />
        ) : null}
        {relationships ? (
          <Tabs defaultValue="overview" className="space-y-4">
            <WorkspaceTabsList>
              <WorkspaceTabsTrigger value="overview">
                Overview
              </WorkspaceTabsTrigger>
              <WorkspaceTabsTrigger value="teacher">
                Class teacher
              </WorkspaceTabsTrigger>
              <WorkspaceTabsTrigger value="subject">
                Subject teacher
              </WorkspaceTabsTrigger>
              <WorkspaceTabsTrigger value="enroll">Enroll</WorkspaceTabsTrigger>
              <WorkspaceTabsTrigger value="move">
                Move student
              </WorkspaceTabsTrigger>
            </WorkspaceTabsList>
            <TabsContent value="overview">
              <AcademicRelationshipsSummary relationships={relationships} />
            </TabsContent>
            <TabsContent value="teacher" className="rounded-lg border p-4">
              <TeacherAssignmentForm
                classSectionId={classSectionId}
                teachers={teachers}
                manualUsers={manualUsers}
                usersLoading={usersLoading}
                onSaved={setNotice}
              />
            </TabsContent>
            <TabsContent value="subject" className="rounded-lg border p-4">
              <SubjectTeacherMappingForm
                classSectionId={classSectionId}
                classSubjects={relationships.classSubjects}
                teachers={teachers}
                manualUsers={manualUsers}
                usersLoading={usersLoading}
                onSaved={setNotice}
              />
            </TabsContent>
            <TabsContent value="enroll" className="rounded-lg border p-4">
              <StudentEnrollmentForm
                classSectionId={classSectionId}
                students={students}
                manualUsers={manualUsers}
                usersLoading={usersLoading}
                onSaved={setNotice}
              />
            </TabsContent>
            <TabsContent value="move" className="rounded-lg border p-4">
              <EnrollmentMovementForm
                classSectionId={classSectionId}
                students={students}
                manualUsers={manualUsers}
                usersLoading={usersLoading}
                onSaved={setNotice}
              />
            </TabsContent>
          </Tabs>
        ) : null}
      </CardContent>
    </Card>
  );
};

export default TenantAcademicRelationships;
