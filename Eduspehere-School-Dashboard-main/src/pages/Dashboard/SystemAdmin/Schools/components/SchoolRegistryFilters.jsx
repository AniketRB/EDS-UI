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

const SchoolRegistryFilters = ({
  search,
  status,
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
    className="flex flex-col gap-3 md:flex-row md:items-end"
  >
    <div className="min-w-0 flex-1 space-y-2">
      <Label htmlFor="school-search">Search schools</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="school-search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by school name, code, or slug"
          className="pl-9"
        />
      </div>
    </div>

    <div className="space-y-2 md:w-52">
      <Label htmlFor="school-status-filter">Status</Label>
      <Select value={status} onValueChange={onStatusChange}>
        <SelectTrigger id="school-status-filter">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All statuses</SelectItem>
          <SelectItem value="TRIAL">Trial</SelectItem>
          <SelectItem value="ACTIVE">Active</SelectItem>
          <SelectItem value="SUSPENDED">Suspended</SelectItem>
        </SelectContent>
      </Select>
    </div>

    <div className="flex gap-2">
      <Button type="submit" variant="outline" disabled={isFetching}>
        {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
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

export default SchoolRegistryFilters;
