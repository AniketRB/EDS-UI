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

const TenantStudentSelector = ({
  classSectionId,
  selectedIds,
  onChange,
  disabled,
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

  useEffect(() => {
    setSearchInput("");
    setFilters({ page: 1, limit: 20, search: "" });
  }, [classSectionId]);

  const submitSearch = (event) => {
    event.preventDefault();
    setFilters((current) => ({
      ...current,
      page: 1,
      search: searchInput.trim(),
    }));
  };

  if (!classSectionId) {
    return (
      <div className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
        Select a mapped class before choosing individual students.
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium">Active enrolled students</p>
          <p className="text-xs text-muted-foreground">
            Selections remain checked while you search or move between pages.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{selectedIds.length}/250 selected</Badge>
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
      <form className="flex gap-2" onSubmit={submitSearch}>
        <Input
          value={searchInput}
          maxLength={120}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search name, roll, or admission number"
          aria-label="Search mapped class students"
          disabled={disabled}
        />
        <Button
          type="submit"
          variant="outline"
          className="gap-2"
          disabled={disabled}
        >
          <Search className="h-4 w-4" />
          <span className="hidden sm:inline">Search</span>
        </Button>
      </form>

      {query.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-12 animate-pulse rounded-md bg-muted"
            />
          ))}
        </div>
      ) : null}
      {query.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Student selector unavailable</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{getTenantTeachingErrorMessage(query.error)}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => query.refetch()}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {!query.isLoading && !query.isError && !students.length ? (
        <div className="rounded-md border border-dashed p-5 text-center text-sm text-muted-foreground">
          {filters.search
            ? "No active students match this search."
            : "This class has no active enrolled students."}
        </div>
      ) : null}
      {!query.isLoading && !query.isError && students.length ? (
        <div className="grid gap-2 md:grid-cols-2">
          {students.map((student) => {
            const checked = selected.has(student.userId);
            const atLimit = selectedIds.length >= 250 && !checked;
            return (
              <label
                key={student.userId}
                htmlFor={`resource-student-${student.userId}`}
                className={`flex items-start gap-3 rounded-md border p-3 ${
                  disabled || atLimit
                    ? "opacity-60"
                    : "cursor-pointer hover:bg-muted/40"
                }`}
              >
                <Checkbox
                  id={`resource-student-${student.userId}`}
                  checked={checked}
                  disabled={disabled || atLimit}
                  onCheckedChange={(nextChecked) =>
                    onChange(
                      nextChecked === true
                        ? [...new Set([...selectedIds, student.userId])]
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

      <div className="flex flex-col gap-2 border-t pt-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <span className="text-muted-foreground">
          {pagination.total} matching student{pagination.total === 1 ? "" : "s"}
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || query.isFetching || !pagination.hasPrevious}
            onClick={() =>
              setFilters((current) => ({
                ...current,
                page: Math.max(1, current.page - 1),
              }))
            }
          >
            <ChevronLeft className="mr-1 h-4 w-4" /> Previous
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || query.isFetching || !pagination.hasNext}
            onClick={() =>
              setFilters((current) => ({ ...current, page: current.page + 1 }))
            }
          >
            Next <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TenantStudentSelector;
