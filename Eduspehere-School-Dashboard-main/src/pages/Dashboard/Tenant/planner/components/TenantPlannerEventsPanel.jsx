/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChevronLeft, ChevronRight } from "lucide-react";
import TenantErrorState from "../../components/TenantErrorState";
import TenantPlannerFilters from "./TenantPlannerFilters";
import TenantPlannerList from "./TenantPlannerList";

const TenantPlannerEventsPanel = ({
  classes,
  filters,
  hasFilters,
  items,
  pagination,
  query,
  onApplyFilters,
  onClearFilters,
  onPageChange,
}) => (
  <Card>
    <CardHeader className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle>Scheduled events</CardTitle>
          <CardDescription>
            Find and review the events you have added to your planner.
          </CardDescription>
        </div>
        <Badge variant="outline">
          {pagination.total} event{pagination.total === 1 ? "" : "s"}
        </Badge>
      </div>
      <TenantPlannerFilters
        filters={filters}
        classes={classes}
        disabled={query.isFetching}
        onApply={onApplyFilters}
        onClear={onClearFilters}
      />
    </CardHeader>
    <CardContent className="space-y-4">
      {query.isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-lg bg-muted"
            />
          ))}
        </div>
      ) : null}
      {query.isError ? (
        <TenantErrorState
          error={query.error}
          onRetry={query.refetch}
          title="Planner events could not be loaded"
        />
      ) : null}
      {!query.isLoading && !query.isError ? (
        <TenantPlannerList items={items} hasFilters={hasFilters} />
      ) : null}
      <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm text-muted-foreground">
          Page {pagination.page} of {pagination.totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={query.isFetching || !pagination.hasPrevious}
            onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
          >
            <ChevronLeft className="mr-1 h-4 w-4" /> Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={query.isFetching || !pagination.hasNext}
            onClick={() => onPageChange(pagination.page + 1)}
          >
            Next <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </div>
    </CardContent>
  </Card>
);

export default TenantPlannerEventsPanel;
