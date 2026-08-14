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
import {
  tenantUserKindLabels,
  tenantUserStatuses,
} from "../utils/tenantUsers.utils";

const TenantUsersFilters = ({
  search,
  kind,
  status,
  onSearchChange,
  onKindChange,
  onStatusChange,
  onSubmit,
  onClear,
  canClear,
  isFetching,
}) => (
  <form
    className="grid gap-3 lg:grid-cols-[minmax(15rem,1fr)_12rem_12rem_auto]"
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }}
  >
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
      <Input
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder="Search name or email"
        className="pl-9"
        aria-label="Search school users"
      />
    </div>
    <Select value={kind} onValueChange={onKindChange}>
      <SelectTrigger aria-label="Filter by user type">
        <SelectValue placeholder="All user types" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">All user types</SelectItem>
        {Object.entries(tenantUserKindLabels).map(([value, label]) => (
          <SelectItem key={value} value={value}>{label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
    <Select value={status} onValueChange={onStatusChange}>
      <SelectTrigger aria-label="Filter by status">
        <SelectValue placeholder="All statuses" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">All statuses</SelectItem>
        {tenantUserStatuses.map((value) => (
          <SelectItem key={value} value={value}>{value}</SelectItem>
        ))}
      </SelectContent>
    </Select>
    <div className="flex gap-2">
      <Button type="submit" variant="outline" className="gap-2" disabled={isFetching}>
        {isFetching ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        Apply
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onClear}
        disabled={!canClear || isFetching}
        aria-label="Clear user filters"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  </form>
);

export default TenantUsersFilters;
