/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { AlertCircle, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTenantTeachingClassStudents } from "../../teacher/hooks/useTenantTeachingContext";
import {
  getTenantTeachingErrorMessage,
  getTenantTeachingStudentLabel,
  normalizeTenantTeachingPagination,
} from "../../teacher/utils/tenantTeachingContext.utils";
import { useTenantUsers } from "../../users/hooks/useTenantUsers";
import {
  getTenantUsersErrorMessage,
  normalizeTenantPagination,
} from "../../users/utils/tenantUsers.utils";

const SelectionHeader = ({ selectedIds, onChange, disabled, maxStudents }) => (
  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <p className="text-sm font-medium">Featured students</p>
      <p className="text-xs text-muted-foreground">
        Selections remain checked across search and pagination.
      </p>
    </div>
    <div className="flex items-center gap-2">
      <Badge variant="secondary">
        {selectedIds.length}/{maxStudents} selected
      </Badge>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={disabled || !selectedIds.length}
        onClick={() => onChange([])}
      >
        Clear
      </Button>
    </div>
  </div>
);

const PaginationControls = ({ pagination, disabled, onPageChange }) => (
  <div className="flex gap-2">
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={disabled || !pagination.hasPrevious}
      onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
    >
      <ChevronLeft className="mr-1 h-4 w-4" /> Previous
    </Button>
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={disabled || !pagination.hasNext}
      onClick={() => onPageChange(pagination.page + 1)}
    >
      Next <ChevronRight className="ml-1 h-4 w-4" />
    </Button>
  </div>
);

const TenantWallTeacherStudentPicker = ({
  classSectionId,
  selectedIds,
  onChange,
  disabled,
  maxStudents,
}) => {
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({ page: 1, limit: 20, search: "" });
  const query = useTenantTeachingClassStudents(
    classSectionId,
    filters,
    Boolean(classSectionId),
  );
  const students = useMemo(
    () => (Array.isArray(query.data?.items) ? query.data.items : []),
    [query.data?.items],
  );
  const pagination = normalizeTenantTeachingPagination(
    query.data?.pagination,
    filters,
  );
  const selected = new Set(selectedIds);
  const loading = query.isLoading || query.isPlaceholderData;

  useEffect(() => {
    setSearchInput("");
    setFilters({ page: 1, limit: 20, search: "" });
  }, [classSectionId]);

  if (!classSectionId) {
    return (
      <div className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
        Select one current teaching class before choosing students.
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <SelectionHeader
        selectedIds={selectedIds}
        onChange={onChange}
        disabled={disabled}
        maxStudents={maxStudents}
      />
      <div
        role="search"
        className="flex gap-2"
      >
        <Input
          value={searchInput}
          maxLength={120}
          disabled={disabled}
          onChange={(event) => setSearchInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
          setFilters((current) => ({
            ...current,
            page: 1,
            search: searchInput.trim(),
          }));
          }}
          placeholder="Search active enrolled students"
        />
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() =>
            setFilters((current) => ({
              ...current,
              page: 1,
              search: searchInput.trim(),
            }))
          }
        >
          <Search className="h-4 w-4" />
        </Button>
      </div>
      {loading ? (
        <div className="h-28 animate-pulse rounded-md bg-muted" />
      ) : null}
      {query.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Student selector unavailable</AlertTitle>
          <AlertDescription>
            {getTenantTeachingErrorMessage(query.error)}
          </AlertDescription>
        </Alert>
      ) : null}
      {!loading && !query.isError ? (
        <div className="grid gap-2 md:grid-cols-2">
          {students.map((student) => {
            const checked = selected.has(student.userId);
            const atLimit =
              maxStudents > 1 && selectedIds.length >= maxStudents && !checked;
            return (
              <label
                key={student.userId}
                className="flex cursor-pointer gap-3 rounded-md border p-3"
              >
                <Checkbox
                  checked={checked}
                  disabled={disabled || query.isFetching || atLimit}
                  onCheckedChange={(value) =>
                    onChange(
                      value === true
                        ? maxStudents === 1
                          ? [student.userId]
                          : [...new Set([...selectedIds, student.userId])]
                        : selectedIds.filter((id) => id !== student.userId),
                    )
                  }
                />
                <span className="text-sm">
                  {getTenantTeachingStudentLabel(student)}
                </span>
              </label>
            );
          })}
        </div>
      ) : null}
      {!loading && !query.isError && !students.length ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          No active enrolled students match this search.
        </p>
      ) : null}
      <div className="flex items-center justify-between gap-3 border-t pt-3 text-sm">
        <span className="text-muted-foreground">
          {pagination.total} matching
        </span>
        <PaginationControls
          pagination={pagination}
          disabled={disabled || query.isFetching}
          onPageChange={(page) =>
            setFilters((current) => ({ ...current, page }))
          }
        />
      </div>
    </div>
  );
};

const TenantWallAdminStudentPicker = ({
  selectedIds,
  onChange,
  disabled,
  maxStudents,
}) => {
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    page: 1,
    limit: 20,
    search: "",
    kind: "STUDENT",
    status: "ACTIVE",
  });
  const query = useTenantUsers(filters);
  const students = useMemo(
    () => (Array.isArray(query.data?.items) ? query.data.items : []),
    [query.data?.items],
  );
  const pagination = normalizeTenantPagination(query.data?.pagination, filters);
  const selected = new Set(selectedIds);
  const loading = query.isLoading || query.isPlaceholderData;

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <SelectionHeader
        selectedIds={selectedIds}
        onChange={onChange}
        disabled={disabled}
        maxStudents={maxStudents}
      />
      <div
        role="search"
        className="flex gap-2"
      >
        <Input
          value={searchInput}
          maxLength={120}
          disabled={disabled}
          onChange={(event) => setSearchInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
          setFilters((current) => ({
            ...current,
            page: 1,
            search: searchInput.trim(),
          }));
          }}
          placeholder="Search active school students"
        />
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() =>
            setFilters((current) => ({
              ...current,
              page: 1,
              search: searchInput.trim(),
            }))
          }
        >
          <Search className="h-4 w-4" />
        </Button>
      </div>
      {loading ? (
        <div className="h-28 animate-pulse rounded-md bg-muted" />
      ) : null}
      {query.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Student directory unavailable</AlertTitle>
          <AlertDescription>
            {getTenantUsersErrorMessage(query.error)}
          </AlertDescription>
        </Alert>
      ) : null}
      {!loading && !query.isError ? (
        <div className="grid gap-2 md:grid-cols-2">
          {students.map((student) => {
            const checked = selected.has(student.id);
            const atLimit =
              maxStudents > 1 && selectedIds.length >= maxStudents && !checked;
            return (
              <label
                key={student.id}
                className="flex cursor-pointer gap-3 rounded-md border p-3"
              >
                <Checkbox
                  checked={checked}
                  disabled={disabled || query.isFetching || atLimit}
                  onCheckedChange={(value) =>
                    onChange(
                      value === true
                        ? maxStudents === 1
                          ? [student.id]
                          : [...new Set([...selectedIds, student.id])]
                        : selectedIds.filter((id) => id !== student.id),
                    )
                  }
                />
                <span className="text-sm">
                  {student.fullName}
                  {student.profile?.admissionNo
                    ? ` · ${student.profile.admissionNo}`
                    : ""}
                </span>
              </label>
            );
          })}
        </div>
      ) : null}
      {!loading && !query.isError && !students.length ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          No active school students match this search.
        </p>
      ) : null}
      <div className="flex items-center justify-between gap-3 border-t pt-3 text-sm">
        <span className="text-muted-foreground">
          {pagination.total} matching
        </span>
        <PaginationControls
          pagination={pagination}
          disabled={disabled || query.isFetching}
          onPageChange={(page) =>
            setFilters((current) => ({ ...current, page }))
          }
        />
      </div>
    </div>
  );
};

const TenantWallStudentPicker = ({ admin, maxStudents = 20, ...props }) =>
  admin ? (
    <TenantWallAdminStudentPicker {...props} maxStudents={maxStudents} />
  ) : (
    <TenantWallTeacherStudentPicker {...props} maxStudents={maxStudents} />
  );

export default TenantWallStudentPicker;
