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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import SchoolErrorState from "@/pages/Dashboard/SystemAdmin/Schools/components/SchoolErrorState";
import AcademicSetupGate from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/components/AcademicSetupGate";
import AcademicSetupSkeleton from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/components/AcademicSetupSkeleton";
import AcademicYearEditDialog from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/components/AcademicYearEditDialog";
import {
  AcademicYearSummary,
  ClassSectionsSummary,
  MasterDataSummary,
} from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/components/AcademicStructureSummary";
import AcademicYearForm from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/forms/AcademicYearForm";
import ClassSectionForm from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/forms/ClassSectionForm";
import ClassSubjectForm from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/forms/ClassSubjectForm";
import GradeLevelForm from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/forms/GradeLevelForm";
import SectionForm from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/forms/SectionForm";
import SubjectForm from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/forms/SubjectForm";
import { useSchoolAcademicSetup } from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/hooks/useSchoolAcademicSetup";
import {
  getAcademicSetupPrerequisites,
  getAcademicStructureCounts,
} from "@/pages/Dashboard/SystemAdmin/Schools/workspace/academic/utils/academicSetup.utils";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import {
  Archive,
  BookOpenCheck,
  CalendarDays,
  Eye,
  GraduationCap,
  Plus,
  RefreshCw,
  UsersRound,
} from "lucide-react";
import { Navigate, useOutletContext } from "react-router-dom";
import { hasTenantPermission } from "../utils/tenantContext.utils";
import TenantAcademicRelationships from "./relationships/TenantAcademicRelationships";
import TenantTimetableManager from "./timetable/TenantTimetableManager";

const ActionDialog = ({ title, description, label, disabled, children }) => (
  <Dialog>
    <DialogTrigger asChild>
      <Button
        type="button"
        size="sm"
        disabled={disabled}
        className="gap-2 rounded-full"
      >
        <Plus className="size-4" />
        {label}
      </Button>
    </DialogTrigger>
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="mt-2 rounded-2xl bg-muted/30 p-4">{children}</div>
    </DialogContent>
  </Dialog>
);

const EmptyGuidance = ({ children }) => (
  <div className="rounded-2xl border border-dashed bg-muted/20 p-8 text-center text-sm text-muted-foreground">
    {children}
  </div>
);

const TenantAcademicSetupContent = ({ tenantContext, viewingAsReadOnly }) => {
  const query = useSchoolAcademicSetup(undefined, { tenantMode: true });
  const canManage = hasTenantPermission(
    tenantContext,
    PERMISSIONS.MANAGE_TENANT_ACADEMICS,
  );
  if (query.isLoading) return <AcademicSetupSkeleton />;
  if (query.isError)
    return (
      <SchoolErrorState
        error={query.error}
        onRetry={query.refetch}
        title="Academic setup could not be loaded"
      />
    );
  const setup = query.data;
  if (!setup)
    return (
      <SchoolErrorState
        error={new Error("The academic setup response was empty.")}
        onRetry={query.refetch}
        title="Academic setup is unavailable"
      />
    );

  const prerequisites = getAcademicSetupPrerequisites(setup);
  const counts = getAcademicStructureCounts(setup);
  const archived = setup.status === "ARCHIVED";
  const readOnly = archived || !canManage || viewingAsReadOnly;
  const classSectionDisabled = readOnly || !prerequisites.classSections.ready;
  const classSubjectDisabled = readOnly || !prerequisites.classSubjects.ready;
  const canManageTimetable =
    canManage &&
    ["PRINCIPAL", "SCHOOL_ADMIN"].includes(tenantContext.user.kind);

  return (
    <div className="space-y-6">
      <header className="tenant-page-intro">
        <div>
          <p className="tenant-eyebrow">The school’s learning architecture</p>
          <h1>Academic structure</h1>
          <p>
            Build the year in a natural order: time, curriculum, classes,
            people, then the weekly rhythm.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{counts.academicYears} years</Badge>
          <Badge variant="outline">{counts.gradeLevels} grades</Badge>
          <Badge variant="outline">{counts.classSections} classes</Badge>
          {query.isFetching ? (
            <Badge variant="secondary" className="gap-1">
              <RefreshCw className="size-3 animate-spin" />
              Refreshing
            </Badge>
          ) : null}
        </div>
      </header>

      {!canManage ? (
        <Alert>
          <Eye className="size-4" />
          <AlertTitle>Read-only view</AlertTitle>
          <AlertDescription>
            You can understand the structure, while creation remains with
            academic administrators.
          </AlertDescription>
        </Alert>
      ) : null}
      {archived ? (
        <Alert>
          <Archive className="size-4" />
          <AlertTitle>Archived school</AlertTitle>
          <AlertDescription>
            The story remains visible, but no new structure can be added.
          </AlertDescription>
        </Alert>
      ) : null}

      <Tabs defaultValue="calendar" className="space-y-5">
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="calendar" className="gap-2">
            <CalendarDays className="size-4" />
            Calendar
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="curriculum" className="gap-2">
            <BookOpenCheck className="size-4" />
            Curriculum
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="classes" className="gap-2">
            <GraduationCap className="size-4" />
            Classes
          </WorkspaceTabsTrigger>
          {canManage && !archived ? (
            <WorkspaceTabsTrigger value="people" className="gap-2">
              <UsersRound className="size-4" />
              People & mappings
            </WorkspaceTabsTrigger>
          ) : null}
          {canManageTimetable ? (
            <WorkspaceTabsTrigger value="timetable">
              Weekly timetable
            </WorkspaceTabsTrigger>
          ) : null}
        </WorkspaceTabsList>

        <TabsContent value="calendar" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">
                First, define the school year
              </h2>
              <p className="text-sm text-muted-foreground">
                Classes belong to an unlocked year; terms give the year its
                rhythm.
              </p>
            </div>
            <ActionDialog
              title="Add an academic year"
              description="Create a non-overlapping year and its optional terms."
              label="Add academic year"
              disabled={readOnly}
            >
              <AcademicYearForm tenantMode disabled={readOnly} />
            </ActionDialog>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Academic calendar</CardTitle>
              <CardDescription>
                The current and historical years of {tenantContext.school.name}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {setup.academicYears?.length ? (
                <AcademicYearSummary
                  academicYears={setup.academicYears}
                  renderActions={(year) => (
                    <AcademicYearEditDialog
                      academicYear={year}
                      tenantMode
                      disabled={readOnly}
                    />
                  )}
                />
              ) : (
                <EmptyGuidance>
                  Begin by adding the current academic year.
                </EmptyGuidance>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="curriculum" className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold">
                Name the building blocks
              </h2>
              <p className="text-sm text-muted-foreground">
                Grades, sections, and subjects are reusable vocabulary for the
                whole school.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionDialog
                title="Add grade level"
                description="Create the next grade in the school sequence."
                label="Grade"
                disabled={readOnly}
              >
                <GradeLevelForm tenantMode disabled={readOnly} />
              </ActionDialog>
              <ActionDialog
                title="Add section"
                description="Create a reusable section label such as A or Lotus."
                label="Section"
                disabled={readOnly}
              >
                <SectionForm tenantMode disabled={readOnly} />
              </ActionDialog>
              <ActionDialog
                title="Add subject"
                description="Add a subject to the curriculum library."
                label="Subject"
                disabled={readOnly}
              >
                <SubjectForm tenantMode disabled={readOnly} />
              </ActionDialog>
            </div>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Curriculum library</CardTitle>
              <CardDescription>
                A quiet inventory of the vocabulary already in use.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MasterDataSummary setup={setup} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="classes" className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold">
                Compose the teaching spaces
              </h2>
              <p className="text-sm text-muted-foreground">
                Bring year, grade, section, and subjects together only after
                their foundations exist.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionDialog
                title="Create a class section"
                description="Combine an unlocked year, grade, and section."
                label="Create class"
                disabled={classSectionDisabled}
              >
                {!prerequisites.classSections.ready ? (
                  <AcademicSetupGate
                    missing={prerequisites.classSections.missing}
                    action="create a class section"
                  />
                ) : null}
                <ClassSectionForm
                  tenantMode
                  setup={setup}
                  unlockedYears={prerequisites.unlockedYears}
                  disabled={classSectionDisabled}
                />
              </ActionDialog>
              <ActionDialog
                title="Assign a subject"
                description="Attach a curriculum subject to an existing class."
                label="Assign subject"
                disabled={classSubjectDisabled}
              >
                {!prerequisites.classSubjects.ready ? (
                  <AcademicSetupGate
                    missing={prerequisites.classSubjects.missing}
                    action="assign subjects"
                  />
                ) : null}
                <ClassSubjectForm
                  tenantMode
                  classSections={prerequisites.editableClassSections}
                  subjects={setup.subjects ?? []}
                  disabled={classSubjectDisabled}
                />
              </ActionDialog>
            </div>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Current class structure</CardTitle>
              <CardDescription>
                Each class and its subject story, without creation forms
                competing for attention.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {setup.classSections?.length ? (
                <ClassSectionsSummary classSections={setup.classSections} />
              ) : (
                <EmptyGuidance>
                  Classes appear here after the calendar, grades, and sections
                  are ready.
                </EmptyGuidance>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {canManage && !archived ? (
          <TabsContent value="people">
            <TenantAcademicRelationships
              tenantContext={tenantContext}
              setup={setup}
            />
          </TabsContent>
        ) : null}
        {canManageTimetable ? (
          <TabsContent value="timetable">
            <TenantTimetableManager
              setup={setup}
              disabled={archived || viewingAsReadOnly}
            />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
};

export default function TenantAcademicSetup() {
  const { tenantContext, viewingAsReadOnly } = useOutletContext();
  if (!hasTenantPermission(tenantContext, PERMISSIONS.VIEW_TENANT_ACADEMICS))
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  return (
    <TenantAcademicSetupContent
      tenantContext={tenantContext}
      viewingAsReadOnly={viewingAsReadOnly}
    />
  );
}
