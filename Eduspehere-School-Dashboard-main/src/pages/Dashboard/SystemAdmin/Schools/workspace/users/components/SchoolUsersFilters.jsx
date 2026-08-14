/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Search, X } from "lucide-react";
import { schoolUserStatuses } from "../utils/schoolUsers.utils";

const SchoolUsersFilters = ({
  search,
  status,
  audienceLabel,
  onSearchChange,
  onStatusChange,
  onSubmit,
  onClear,
  canClear,
  isFetching,
}) => (
  <form
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }}
    className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_200px_auto] md:items-end"
  >
    <div className="space-y-2">
      <Label htmlFor="school-user-search">Search users</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="school-user-search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={`Search ${audienceLabel.toLowerCase()} by name or email`}
          className="pl-9"
        />
      </div>
    </div>

    <div className="space-y-2">
      <Label htmlFor="school-user-status">Status</Label>
      <Select value={status} onValueChange={onStatusChange}>
        <SelectTrigger id="school-user-status">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All statuses</SelectItem>
          {schoolUserStatuses.map((value) => (
            <SelectItem key={value} value={value}>
              {value.replaceAll("_", " ")}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>

    <div className="flex flex-wrap gap-2">
      <Button
        type="submit"
        variant="outline"
        className="gap-2"
        disabled={isFetching}
      >
        {isFetching ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Search className="h-4 w-4" />
        )}
        Search
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="gap-1"
        onClick={onClear}
        disabled={!canClear}
      >
        <X className="h-4 w-4" />
        Clear
      </Button>
    </div>
  </form>
);

export default SchoolUsersFilters;
