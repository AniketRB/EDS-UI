import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Archive, RefreshCw } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import SchoolErrorState from "../../components/SchoolErrorState";
import AcademicSetupGate from "./components/AcademicSetupGate";
import AcademicSetupSkeleton from "./components/AcademicSetupSkeleton";
import AcademicYearEditDialog from "./components/AcademicYearEditDialog";
import {
  AcademicYearSummary,
  ClassSectionsSummary,
  MasterDataSummary,
} from "./components/AcademicStructureSummary";
import AcademicYearForm from "./forms/AcademicYearForm";
import ClassSectionForm from "./forms/ClassSectionForm";
import ClassSubjectForm from "./forms/ClassSubjectForm";
import GradeLevelForm from "./forms/GradeLevelForm";
import SectionForm from "./forms/SectionForm";
import SubjectForm from "./forms/SubjectForm";
import { useSchoolAcademicSetup } from "./hooks/useSchoolAcademicSetup";
import {
  getAcademicSetupPrerequisites,
  getAcademicStructureCounts,
} from "./utils/academicSetup.utils";

const SchoolAcademicSetup = () => {
  const { school, schoolId } = useOutletContext();
  const query = useSchoolAcademicSetup(schoolId);

  if (query.isLoading) return <AcademicSetupSkeleton />;

  if (query.isError) {
    return (
      <SchoolErrorState
        error={query.error}
        onRetry={query.refetch}
        title="Academic setup could not be loaded"
      />
    );
  }

  const setup = query.data;
  if (!setup) {
    return (
      <SchoolErrorState
        error={new Error("The academic setup response was empty.")}
        onRetry={query.refetch}
        title="Academic setup is unavailable"
      />
    );
  }

  const prerequisites = getAcademicSetupPrerequisites(setup);
  const counts = getAcademicStructureCounts(setup);
  const isArchived = setup.status === "ARCHIVED" || school.status === "ARCHIVED";
  const classSectionDisabled = isArchived || !prerequisites.classSections.ready;
  const classSubjectDisabled = isArchived || !prerequisites.classSubjects.ready;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Academic setup</h2>
          <p className="text-sm text-muted-foreground">
            Build {school.name}&apos;s calendar, master data, classes, and subject
            assignments in dependency order.
          </p>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Academic structure totals">
          <Badge variant="outline">{counts.academicYears} years</Badge>
          <Badge variant="outline">{counts.gradeLevels} grades</Badge>
          <Badge variant="outline">{counts.classSections} classes</Badge>
          <Badge variant="outline">{counts.classSubjects} assignments</Badge>
          {query.isFetching ? (
            <Badge variant="secondary" className="gap-1">
              <RefreshCw className="h-3 w-3 animate-spin" /> Refreshing
            </Badge>
          ) : null}
        </div>
      </div>

      {isArchived ? (
        <Alert>
          <Archive className="h-4 w-4" />
          <AlertTitle>Archived school is read-only</AlertTitle>
          <AlertDescription>
            You can still view the academic setup, but nothing new can be added
            while the school is archived.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>1. Academic calendar</CardTitle>
          <CardDescription>
            Create non-overlapping academic years and optional terms. Locked years
            remain visible but cannot receive new classes.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(24rem,0.8fr)]">
          <section aria-labelledby="existing-academic-years-heading" className="space-y-3">
            <h3 id="existing-academic-years-heading" className="text-sm font-semibold">
              Current calendar
            </h3>
            <AcademicYearSummary
              academicYears={setup.academicYears ?? []}
              renderActions={(year) => (
                <AcademicYearEditDialog
                  academicYear={year}
                  schoolId={schoolId}
                  disabled={isArchived}
                />
              )}
            />
          </section>
          <section aria-labelledby="add-academic-year-heading" className="space-y-3 rounded-lg bg-muted/20 p-4">
            <h3 id="add-academic-year-heading" className="text-sm font-semibold">
              Add academic year
            </h3>
            <AcademicYearForm schoolId={schoolId} disabled={isArchived} />
          </section>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. School master data</CardTitle>
          <CardDescription>
            Add reusable grade levels, section labels, and subjects before composing
            classes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <MasterDataSummary setup={setup} />
          <div className="grid gap-4 xl:grid-cols-3">
            <section className="space-y-3 rounded-lg border p-4" aria-labelledby="grade-form-heading">
              <h3 id="grade-form-heading" className="font-semibold">Add grade level</h3>
              <GradeLevelForm schoolId={schoolId} disabled={isArchived} />
            </section>
            <section className="space-y-3 rounded-lg border p-4" aria-labelledby="section-form-heading">
              <h3 id="section-form-heading" className="font-semibold">Add section</h3>
              <SectionForm schoolId={schoolId} disabled={isArchived} />
            </section>
            <section className="space-y-3 rounded-lg border p-4" aria-labelledby="subject-form-heading">
              <h3 id="subject-form-heading" className="font-semibold">Add subject</h3>
              <SubjectForm schoolId={schoolId} disabled={isArchived} />
            </section>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Class sections</CardTitle>
          <CardDescription>
            Combine an unlocked academic year, grade, and section into a teaching
            class.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!prerequisites.classSections.ready ? (
            <AcademicSetupGate
              missing={prerequisites.classSections.missing}
              action="create a class section"
            />
          ) : null}
          <ClassSectionForm
            schoolId={schoolId}
            setup={setup}
            unlockedYears={prerequisites.unlockedYears}
            disabled={classSectionDisabled}
          />
          <section aria-labelledby="class-section-summary-heading" className="space-y-3 border-t pt-5">
            <h3 id="class-section-summary-heading" className="text-sm font-semibold">
              Current class structure
            </h3>
            <ClassSectionsSummary classSections={setup.classSections ?? []} />
          </section>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>4. Subject assignments</CardTitle>
          <CardDescription>
            Assign subjects to a class section and identify the core curriculum.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!prerequisites.classSubjects.ready ? (
            <AcademicSetupGate
              missing={prerequisites.classSubjects.missing}
              action="assign subjects"
            />
          ) : null}
          <ClassSubjectForm
            schoolId={schoolId}
            classSections={prerequisites.editableClassSections}
            subjects={setup.subjects ?? []}
            disabled={classSubjectDisabled}
          />
          <section aria-labelledby="subject-assignment-summary-heading" className="space-y-3 border-t pt-5">
            <h3 id="subject-assignment-summary-heading" className="text-sm font-semibold">
              Assignment summary
            </h3>
            <ClassSectionsSummary classSections={setup.classSections ?? []} />
          </section>
        </CardContent>
      </Card>
    </div>
  );
};

export default SchoolAcademicSetup;
