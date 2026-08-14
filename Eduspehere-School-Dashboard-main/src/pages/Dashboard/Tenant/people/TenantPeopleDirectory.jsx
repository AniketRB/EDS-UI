/* eslint-disable react/prop-types */
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { ShieldCheck, SlidersHorizontal, UsersRound } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useOutletContext } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import {
  hasAnyTenantPermission,
  hasTenantPermission,
} from "../utils/tenantContext.utils";
import FacultyDirectoryTable from "./components/FacultyDirectoryTable";
import DirectoryFilters from "./components/DirectoryFilters";
import StudentDirectoryTable from "./components/StudentDirectoryTable";
import {
  useFacultyDirectory,
  useStudentDirectory,
} from "./hooks/useSchoolDirectory";
import {
  facultyDirectoryDefaults,
  getDirectoryErrorMessage,
  normalizeDirectoryPagination,
  studentDirectoryDefaults,
} from "./utils/schoolDirectory.utils";
import TenantUsersPagination from "../users/components/TenantUsersPagination";
import TenantUsersSkeleton from "../users/components/TenantUsersSkeleton";

const isFiltered = (filters, defaults) =>
  Object.entries(filters).some(
    ([key, value]) =>
      !["page", "limit"].includes(key) && value !== defaults[key],
  );

const DirectoryCard = ({
  audience,
  filters,
  setFilters,
  searchInput,
  setSearchInput,
  query,
}) => {
  const faculty = audience === "faculty";
  const defaults = faculty
    ? facultyDirectoryDefaults
    : studentDirectoryDefaults;
  const items = Array.isArray(query.data?.items) ? query.data.items : [];
  const classes = Array.isArray(query.data?.filters?.classes)
    ? query.data.filters.classes
    : [];
  const pagination = normalizeDirectoryPagination(
    query.data?.pagination,
    filters,
  );
  const updateFilter = (key, value) => {
    setFilters((current) => ({
      ...current,
      page: 1,
      ...(key === "sort"
        ? {
            sortBy: value.sortBy,
            sortDirection: value.sortDirection,
          }
        : { [key]: value }),
    }));
  };
  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>
              {faculty ? "Faculty directory" : "Student directory"}
            </CardTitle>
            <CardDescription className="mt-1">
              {pagination.total}{" "}
              {pagination.total === 1
                ? faculty
                  ? "faculty member"
                  : "student"
                : faculty
                  ? "faculty members"
                  : "students"}{" "}
              in this view.
            </CardDescription>
          </div>
          {query.isFetching && !query.isLoading ? (
            <span className="text-xs text-muted-foreground">Refreshing…</span>
          ) : null}
        </div>
        <div className="rounded-xl border bg-muted/15 p-3">
          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <SlidersHorizontal className="size-4" /> Find the right person
          </p>
          <DirectoryFilters
            audience={audience}
            filters={filters}
            searchInput={searchInput}
            classes={classes}
            isFetching={query.isFetching}
            onSearchInput={setSearchInput}
            onApplySearch={() => updateFilter("search", searchInput.trim())}
            onFilter={updateFilter}
            onClear={() => {
              setSearchInput("");
              setFilters(defaults);
            }}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isLoading ? <TenantUsersSkeleton /> : null}
        {query.isError ? (
          <TenantErrorState
            error={{
              message: getDirectoryErrorMessage(
                query.error,
                faculty ? "Faculty" : "Student",
              ),
            }}
            onRetry={query.refetch}
            title={`${faculty ? "Faculty" : "Student"} directory could not be loaded`}
          />
        ) : null}
        {!query.isLoading && !query.isError ? (
          <>
            {faculty ? (
              <FacultyDirectoryTable
                faculty={items}
                filtered={isFiltered(filters, defaults)}
              />
            ) : (
              <StudentDirectoryTable
                students={items}
                filtered={isFiltered(filters, defaults)}
              />
            )}
            <TenantUsersPagination
              pagination={pagination}
              onPageChange={(page) =>
                setFilters((current) => ({ ...current, page }))
              }
              disabled={query.isFetching}
            />
          </>
        ) : null}
      </CardContent>
    </Card>
  );
};

const TenantPeopleDirectory = () => {
  const { tenantContext } = useOutletContext();
  const administrator = ["PRINCIPAL", "SCHOOL_ADMIN"].includes(
    tenantContext.user.kind,
  );
  const canViewStudents = hasAnyTenantPermission(tenantContext, [
    PERMISSIONS.VIEW_TENANT_ACADEMICS,
    PERMISSIONS.VIEW_ASSIGNED_GROWTH,
  ]);
  const canManageUsers = hasTenantPermission(
    tenantContext,
    PERMISSIONS.MANAGE_TENANT_USERS,
  );
  const canViewFaculty = administrator && canManageUsers;
  const [audience, setAudience] = useState("students");
  const [studentFilters, setStudentFilters] = useState(
    studentDirectoryDefaults,
  );
  const [facultyFilters, setFacultyFilters] = useState(
    facultyDirectoryDefaults,
  );
  const [studentSearch, setStudentSearch] = useState("");
  const [facultySearch, setFacultySearch] = useState("");
  const studentQuery = useStudentDirectory(studentFilters);
  const facultyQuery = useFacultyDirectory(
    facultyFilters,
    canViewFaculty && audience === "faculty",
  );

  if (!canViewStudents) {
    return <Navigate to={routes.TENANT.routes.overview.path} replace />;
  }

  const teacherScope = tenantContext.user.kind === "TEACHER";
  return (
    <div className="space-y-6">
      <header className="tenant-page-intro">
        <div>
          <p className="tenant-eyebrow">People directory</p>
          <h1>{teacherScope ? "My students" : "Students & faculty"}</h1>
          <p>
            Find a person quickly, understand their current school context, and
            open the complete profile when you need more detail.
          </p>
        </div>
        {canManageUsers ? (
          <Button asChild variant="outline">
            <Link to={routes.TENANT.routes.users.path}>
              <ShieldCheck className="size-4" /> Manage access & invitations
            </Link>
          </Button>
        ) : null}
      </header>

      <Alert>
        <UsersRound className="size-4" />
        <AlertDescription>
          {teacherScope
            ? "This directory contains only students in classes or subjects currently associated with you."
            : "You can see every student in the school. Staff profiles are shown only to administrators who manage them."}
        </AlertDescription>
      </Alert>

      {canViewFaculty ? (
        <Tabs value={audience} onValueChange={setAudience}>
          <WorkspaceTabsList>
            <WorkspaceTabsTrigger value="students">
              Students
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="faculty">Faculty</WorkspaceTabsTrigger>
          </WorkspaceTabsList>
        </Tabs>
      ) : null}

      {audience === "faculty" && canViewFaculty ? (
        <DirectoryCard
          audience="faculty"
          filters={facultyFilters}
          setFilters={setFacultyFilters}
          searchInput={facultySearch}
          setSearchInput={setFacultySearch}
          query={facultyQuery}
        />
      ) : (
        <DirectoryCard
          audience="students"
          filters={studentFilters}
          setFilters={setStudentFilters}
          searchInput={studentSearch}
          setSearchInput={setStudentSearch}
          query={studentQuery}
        />
      )}
    </div>
  );
};

export default TenantPeopleDirectory;
