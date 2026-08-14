/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RefreshCw, Search, X } from "lucide-react";

const statuses = ["ACTIVE", "INVITED", "INACTIVE", "LOCKED", "ARCHIVED"];
const genders = ["FEMALE", "MALE", "OTHER", "NOT_DISCLOSED"];

const DirectoryFilters = ({
  audience,
  filters,
  searchInput,
  classes,
  isFetching,
  onSearchInput,
  onApplySearch,
  onFilter,
  onClear,
}) => {
  const faculty = audience === "faculty";
  const sortOptions = faculty
    ? [
        ["NAME", "Name"],
        ["EMPLOYEE_NO", "Employee ID"],
        ["JOINED_ON", "Joining date"],
        ["LAST_LOGIN", "Last active"],
      ]
    : [
        ["NAME", "Name"],
        ["ADMISSION_NO", "Admission number"],
        ["ROLL_NO", "Roll number"],
        ["GROWTH", "Growth score"],
        ["LAST_LOGIN", "Last active"],
      ];
  return (
    <form
      className="grid gap-3 xl:grid-cols-[minmax(15rem,1fr)_minmax(11rem,0.7fr)_10rem_10rem_minmax(11rem,0.65fr)_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        onApplySearch();
      }}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
        <Input
          value={searchInput}
          onChange={(event) => onSearchInput(event.target.value)}
          placeholder={
            faculty
              ? "Search name, email or employee ID"
              : "Search name, admission or roll number"
          }
          className="pl-9"
          aria-label={`Search ${faculty ? "faculty" : "students"}`}
        />
      </div>
      <Select
        value={filters.classSectionId}
        onValueChange={(value) => onFilter("classSectionId", value)}
      >
        <SelectTrigger aria-label="Filter by class">
          <SelectValue placeholder="All classes" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All available classes</SelectItem>
          {classes.map((classSection) => (
            <SelectItem key={classSection.id} value={classSection.id}>
              {classSection.displayName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={filters.status}
        onValueChange={(value) => onFilter("status", value)}
      >
        <SelectTrigger aria-label="Filter by account status">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All statuses</SelectItem>
          {statuses.map((status) => (
            <SelectItem key={status} value={status}>
              {status.replaceAll("_", " ")}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!faculty ? (
        <Select
          value={filters.gender}
          onValueChange={(value) => onFilter("gender", value)}
        >
          <SelectTrigger aria-label="Filter by gender">
            <SelectValue placeholder="Gender" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All genders</SelectItem>
            {genders.map((gender) => (
              <SelectItem key={gender} value={gender}>
                {gender.replaceAll("_", " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <div className="hidden xl:block" aria-hidden="true" />
      )}
      <Select
        value={`${filters.sortBy}:${filters.sortDirection}`}
        onValueChange={(value) => {
          const [sortBy, sortDirection] = value.split(":");
          onFilter("sort", { sortBy, sortDirection });
        }}
      >
        <SelectTrigger aria-label="Sort directory">
          <SelectValue placeholder="Sort by" />
        </SelectTrigger>
        <SelectContent>
          {sortOptions.flatMap(([value, label]) => [
            <SelectItem key={`${value}:asc`} value={`${value}:asc`}>
              {label} · ascending
            </SelectItem>,
            <SelectItem key={`${value}:desc`} value={`${value}:desc`}>
              {label} · descending
            </SelectItem>,
          ])}
        </SelectContent>
      </Select>
      <div className="flex gap-2">
        <Button type="submit" variant="outline" disabled={isFetching}>
          {isFetching ? (
            <RefreshCw className="size-4 animate-spin" />
          ) : (
            <Search className="size-4" />
          )}
          Apply
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClear}
          disabled={isFetching}
          aria-label="Clear directory filters"
        >
          <X className="size-4" />
        </Button>
      </div>
    </form>
  );
};

export default DirectoryFilters;
