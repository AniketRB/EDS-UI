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
import { Filter, RefreshCw, X } from "lucide-react";
import {
  tenantDropStatusLabels,
  tenantDropStatuses,
} from "../utils/tenantDrop.utils";

const TenantDropFilters = ({
  categorySlug,
  status,
  knownCategories,
  onCategoryChange,
  onStatusChange,
  onSubmit,
  onClear,
  canClear,
  isFetching,
}) => (
  <form
    className="grid gap-3 lg:grid-cols-[minmax(14rem,1fr)_14rem_auto]"
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }}
  >
    <div>
      <Input
        value={categorySlug}
        onChange={(event) => onCategoryChange(event.target.value)}
        placeholder="Category slug, e.g. bullying-safety"
        aria-label="Filter Drop submissions by category slug"
        list="tenant-drop-categories"
        maxLength={80}
      />
      <datalist id="tenant-drop-categories">
        {knownCategories.map((category) => (
          <option key={category.slug} value={category.slug}>
            {category.label}
          </option>
        ))}
      </datalist>
    </div>
    <Select value={status} onValueChange={onStatusChange}>
      <SelectTrigger aria-label="Filter Drop submissions by status">
        <SelectValue placeholder="All statuses" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">All statuses</SelectItem>
        {tenantDropStatuses.map((value) => (
          <SelectItem key={value} value={value}>
            {tenantDropStatusLabels[value]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
    <div className="flex gap-2">
      <Button
        type="submit"
        variant="outline"
        className="gap-2"
        disabled={isFetching}
      >
        {isFetching ? (
          <RefreshCw className="h-4 w-4 animate-spin" />
        ) : (
          <Filter className="h-4 w-4" />
        )}
        Apply
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onClear}
        disabled={!canClear || isFetching}
        aria-label="Clear Drop filters"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  </form>
);

export default TenantDropFilters;
