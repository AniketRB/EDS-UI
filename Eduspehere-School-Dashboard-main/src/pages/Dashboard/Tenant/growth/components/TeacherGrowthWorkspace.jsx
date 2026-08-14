/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { routes } from "@/utils/app.constants";
import { ChevronLeft, ChevronRight, Search, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import {
  useTenantTeacherGrowthClasses,
  useTenantTeacherGrowthStudents,
} from "../hooks/useTenantGrowth";
import { tenantGrowthStudentFilterSchema } from "../schemas/tenantGrowth.schemas";
import {
  formatTenantGrowthDate,
  formatTenantGrowthScore,
  tenantGrowthDirectionLabels,
  tenantGrowthFilters,
  tenantGrowthPriorityContent,
  tenantGrowthScoreBands,
} from "../utils/tenantGrowth.utils";
import TeacherGrowthInsightsOverview from "./TeacherGrowthInsightsOverview";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import TenantGrowthError from "./TenantGrowthError";
import TenantGrowthSkeleton from "./TenantGrowthSkeleton";

const defaultFilterValues = { search: "", filter: "ALL" };

const TeacherGrowthWorkspace = ({ schoolName }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const classesQuery = useTenantTeacherGrowthClasses(true);
  const [filters, setFilters] = useState({
    page: 1,
    limit: 25,
    ...defaultFilterValues,
  });
  const form = useForm({
    resolver: zodResolver(tenantGrowthStudentFilterSchema),
    defaultValues: defaultFilterValues,
  });
  const requestedClassId = searchParams.get("class");
  const classes = classesQuery.data ?? [];
  const selectedClass =
    classes.find(({ id }) => id === requestedClassId) ?? classes[0] ?? null;
  const studentsQuery = useTenantTeacherGrowthStudents(
    selectedClass?.id,
    filters,
    classesQuery.isSuccess && Boolean(selectedClass),
  );

  useEffect(() => {
    if (!selectedClass || requestedClassId === selectedClass.id) return;
    setSearchParams({ class: selectedClass.id }, { replace: true });
  }, [requestedClassId, selectedClass, setSearchParams]);

  if (classesQuery.isPending) return <TenantGrowthSkeleton />;
  if (classesQuery.isError) {
    return (
      <TenantGrowthError
        error={classesQuery.error}
        onRetry={() => classesQuery.refetch()}
      />
    );
  }

  const applyFilters = (values) =>
    setFilters((current) => ({ ...current, ...values, page: 1 }));
  const applyInsightFilter = (filter) => {
    form.setValue("search", "");
    form.setValue("filter", filter);
    setFilters((current) => ({ ...current, search: "", filter, page: 1 }));
  };

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-medium text-primary">
          Understand, prioritise, act
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Teacher Growth insights
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          See how your students are progressing, identify who may need support,
          and record classroom observations at {schoolName}. Growth scores are
          calculated automatically and cannot be edited manually.
        </p>
      </header>

      {classes.length ? (
        <section className="rounded-xl border bg-background p-4 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:max-w-md">
              <label
                htmlFor="teacher-growth-class"
                className="text-sm font-semibold"
              >
                Viewing class
              </label>
              <p className="mb-2 mt-0.5 text-xs text-muted-foreground">
                Choose from {classes.length} mapped {classes.length === 1 ? "class" : "classes"}.
              </p>
              <Select
                value={selectedClass?.id}
                onValueChange={(classSectionId) => {
                  setSearchParams({ class: classSectionId });
                  setFilters((current) => ({ ...current, page: 1 }));
                }}
              >
                <SelectTrigger
                  id="teacher-growth-class"
                  aria-label="Select mapped class"
                  className="h-11"
                >
                  <SelectValue>{selectedClass?.displayName}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {classes.map((classSection) => (
                    <SelectItem key={classSection.id} value={classSection.id}>
                      {classSection.displayName} · {classSection.studentCount}{" "}
                      {classSection.studentCount === 1 ? "student" : "students"} ·{" "}
                      {classSection.atRiskCount} at risk
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div
              className="flex flex-wrap items-center gap-2"
              aria-label="Selected class summary"
            >
              <Badge variant="secondary" className="px-3 py-1.5">
                <UsersRound className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                {selectedClass.studentCount}{" "}
                {selectedClass.studentCount === 1 ? "student" : "students"}
              </Badge>
              <Badge
                variant={selectedClass.atRiskCount ? "destructive" : "outline"}
                className="px-3 py-1.5"
              >
                {selectedClass.atRiskCount} at risk
              </Badge>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-dashed bg-background p-8 text-center">
          <UsersRound className="mx-auto h-8 w-8 text-muted-foreground" />
          <h2 className="mt-3 font-semibold">No current teaching mapping</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Growth students become available after an administrator creates a
            current class or subject mapping.
          </p>
        </section>
      )}

      {selectedClass ? (
        <>
          {studentsQuery.isSuccess ? (
            <TeacherGrowthInsightsOverview
              classSection={selectedClass}
              insights={studentsQuery.data.insights}
              onFilter={applyInsightFilter}
            />
          ) : null}

          <section className="rounded-xl border bg-background">
            <div className="border-b p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h2 className="font-semibold">{selectedClass.displayName}</h2>
                  <p className="text-sm text-muted-foreground">
                    {formatTenantGrowthScore(selectedClass.averageGrowthScore)}{" "}
                    class average ·{" "}
                    {tenantGrowthDirectionLabels[selectedClass.direction]}
                  </p>
                </div>
                <Form {...form}>
                  <form
                    onSubmit={form.handleSubmit(applyFilters)}
                    className="grid gap-2 sm:grid-cols-[minmax(180px,1fr)_180px_auto]"
                    noValidate
                  >
                    <FormField
                      control={form.control}
                      name="search"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="sr-only">
                            Search students
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="Name, roll, or admission"
                              maxLength={120}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="filter"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="sr-only">
                            Growth filter
                          </FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {Object.entries(tenantGrowthFilters).map(
                                ([value, label]) => (
                                  <SelectItem key={value} value={value}>
                                    {label}
                                  </SelectItem>
                                ),
                              )}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="submit" variant="outline">
                      <Search className="mr-2 h-4 w-4" /> Apply
                    </Button>
                  </form>
                </Form>
              </div>
            </div>

            {studentsQuery.isPending ? (
              <div className="p-6">
                <TenantGrowthSkeleton />
              </div>
            ) : null}
            {studentsQuery.isError ? (
              <div className="p-4">
                <TenantGrowthError
                  error={studentsQuery.error}
                  onRetry={() => studentsQuery.refetch()}
                  title="Mapped students are unavailable"
                />
              </div>
            ) : null}
            {studentsQuery.isSuccess && studentsQuery.data.items.length ? (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Growth score</TableHead>
                        <TableHead>Direction</TableHead>
                        <TableHead>Last observation</TableHead>
                        <TableHead>Suggested focus</TableHead>
                        <TableHead className="text-right">Detail</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {studentsQuery.data.items.map((student) => {
                        const band = tenantGrowthScoreBands[student.scoreBand];
                        return (
                          <TableRow key={student.studentId}>
                            <TableCell>
                              <p className="font-medium">
                                <ActorIdentityLink
                                  actor={{ userId: student.studentUserId, kind: "STUDENT", fullName: student.fullName }}
                                  tenantScoped
                                  relationshipScoped
                                />
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Admission {student.admissionNo || "not set"}
                              </p>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`h-2.5 w-2.5 rounded-full ${band.className}`}
                                />
                                {formatTenantGrowthScore(student.score)}
                              </div>
                            </TableCell>
                            <TableCell>
                              {tenantGrowthDirectionLabels[student.direction]}
                            </TableCell>
                            <TableCell>
                              {student.lastObservationAt ? (
                                <>
                                  <p className="text-sm">
                                    {formatTenantGrowthDate(
                                      student.lastObservationAt,
                                    )}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {student.observationCount} in the last 30
                                    days
                                  </p>
                                </>
                              ) : (
                                <span className="text-sm text-muted-foreground">
                                  Not observed in the last 30 days
                                </span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  student.priorityReason === "AT_RISK"
                                    ? "destructive"
                                    : "outline"
                                }
                              >
                                {
                                  tenantGrowthPriorityContent[
                                    student.priorityReason
                                  ].label
                                }
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button asChild size="sm" variant="ghost">
                                <Link
                                  to={routes.TENANT.routes.growthStudent.getPath(
                                    student.studentId,
                                  )}
                                >
                                  Review
                                </Link>
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
                <div className="flex flex-col gap-3 border-t p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-muted-foreground">
                    {studentsQuery.data.pagination.total} mapped{" "}
                    {studentsQuery.data.pagination.total === 1
                      ? "student"
                      : "students"}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!studentsQuery.data.pagination.hasPrevious}
                      onClick={() =>
                        setFilters((current) => ({
                          ...current,
                          page: current.page - 1,
                        }))
                      }
                    >
                      <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!studentsQuery.data.pagination.hasNext}
                      onClick={() =>
                        setFilters((current) => ({
                          ...current,
                          page: current.page + 1,
                        }))
                      }
                    >
                      Next <ChevronRight className="ml-1 h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </>
            ) : null}
            {studentsQuery.isSuccess && !studentsQuery.data.items.length ? (
              <div className="p-8 text-center">
                <UsersRound className="mx-auto h-8 w-8 text-muted-foreground" />
                <h3 className="mt-3 font-semibold">
                  No student matches this view
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Clear the search or change the Growth filter. No peer data is
                  shown outside your current mapping.
                </p>
              </div>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
};

export default TeacherGrowthWorkspace;
