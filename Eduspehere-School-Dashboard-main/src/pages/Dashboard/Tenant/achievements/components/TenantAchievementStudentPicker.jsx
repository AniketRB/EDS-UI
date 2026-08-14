/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTenantTeachingClassStudents } from "../../teacher/hooks/useTenantTeachingContext";
import {
  getTenantTeachingErrorMessage,
  getTenantTeachingStudentLabel,
  normalizeTenantTeachingPagination,
} from "../../teacher/utils/tenantTeachingContext.utils";

const TenantAchievementStudentPicker = ({
  classSectionId,
  value,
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
  const loadingStudents = query.isLoading || query.isPlaceholderData;

  useEffect(() => {
    setSearchInput("");
    setFilters({ page: 1, limit: 20, search: "" });
  }, [classSectionId]);

  if (!classSectionId) {
    return (
      <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        Select one current Class Teacher class first.
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex gap-2">
        <Input
          value={searchInput}
          maxLength={120}
          disabled={disabled}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search active students"
          aria-label="Search active students for achievement submission"
        />
        <Button
          type="button"
          variant="outline"
          className="gap-2"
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
          <span className="hidden sm:inline">Search</span>
        </Button>
      </div>
      {loadingStudents ? (
        <div className="flex items-center gap-2 rounded-md bg-muted/40 p-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading active
          students...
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
              size="sm"
              variant="outline"
              onClick={() => query.refetch()}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {!loadingStudents && !query.isError ? (
        <Select
          value={value}
          onValueChange={onChange}
          disabled={disabled || query.isFetching || !students.length}
        >
          <SelectTrigger aria-label="Select achievement student">
            <SelectValue
              placeholder={
                students.length
                  ? "Select one active student"
                  : "No matching active students"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {students.map((student) => (
              <SelectItem key={student.userId} value={student.userId}>
                {getTenantTeachingStudentLabel(student)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs text-muted-foreground">
          {pagination.total} matching active student
          {pagination.total === 1 ? "" : "s"}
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

export default TenantAchievementStudentPicker;
