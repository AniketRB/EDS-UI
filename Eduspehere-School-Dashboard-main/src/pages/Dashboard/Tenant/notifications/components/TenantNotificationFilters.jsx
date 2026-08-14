/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Filter, RefreshCw, X } from "lucide-react";
import {
  tenantNotificationCategories,
  tenantNotificationCategoryLabels,
  tenantNotificationReadStates,
} from "../utils/tenantNotifications.utils";

const TenantNotificationFilters = ({
  draft,
  onChange,
  onApply,
  onClear,
  canClear,
  isFetching,
}) => (
  <form
    className="grid gap-3 lg:grid-cols-[1fr_1fr_1fr_auto]"
    onSubmit={(event) => {
      event.preventDefault();
      onApply();
    }}
  >
    <Select value={draft.category} onValueChange={(category) => onChange({ ...draft, category })}>
      <SelectTrigger aria-label="Filter notifications by category">
        <SelectValue placeholder="All categories" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">All categories</SelectItem>
        {tenantNotificationCategories.map((category) => (
          <SelectItem key={category} value={category}>
            {tenantNotificationCategoryLabels[category]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
    <Select value={draft.readState} onValueChange={(readState) => onChange({ ...draft, readState })}>
      <SelectTrigger aria-label="Filter notifications by read state">
        <SelectValue placeholder="All read states" />
      </SelectTrigger>
      <SelectContent>
        {tenantNotificationReadStates.map((state) => (
          <SelectItem key={state} value={state}>
            {state === "ALL" ? "All read states" : state === "READ" ? "Read" : "Unread"}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
    <Select value={draft.urgent} onValueChange={(urgent) => onChange({ ...draft, urgent })}>
      <SelectTrigger aria-label="Filter notifications by urgency">
        <SelectValue placeholder="All urgency" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">All urgency</SelectItem>
        <SelectItem value="true">Urgent only</SelectItem>
        <SelectItem value="false">Non-urgent only</SelectItem>
      </SelectContent>
    </Select>
    <div className="flex gap-2">
      <Button type="submit" variant="outline" className="gap-2" disabled={isFetching}>
        {isFetching ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Filter className="h-4 w-4" />}
        Apply
      </Button>
      <Button type="button" variant="ghost" size="icon" onClick={onClear} disabled={!canClear || isFetching} aria-label="Clear notification filters">
        <X className="h-4 w-4" />
      </Button>
    </div>
  </form>
);

export default TenantNotificationFilters;
