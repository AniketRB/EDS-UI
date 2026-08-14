/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { CalendarClock, School, UsersRound } from "lucide-react";
import {
  formatTenantPlannerDate,
  tenantPlannerEventTypeLabels,
} from "../utils/tenantPlanner.utils";

const TenantPlannerList = ({ items, hasFilters }) => {
  if (!items.length) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center">
        <CalendarClock className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
        <p className="font-medium">
          {hasFilters
            ? "No events match this range"
            : "No planner events in this range"}
        </p>
        <p className="text-sm text-muted-foreground">
          Adjust the filters or use the Schedule event tab to add one.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((event) => (
        <article key={event.id} className="rounded-lg border p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="break-words font-semibold">{event.title}</h3>
                <Badge variant="secondary">
                  {tenantPlannerEventTypeLabels[event.eventType] ||
                    event.eventType}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatTenantPlannerDate(event.startsAt)}
                {event.endsAt
                  ? ` – ${formatTenantPlannerDate(event.endsAt)}`
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {event.classSection ? (
                <Badge variant="outline" className="gap-1">
                  <School className="h-3 w-3" />{" "}
                  {event.classSection.displayName}
                </Badge>
              ) : null}
              {event.notifiesStudents ? (
                <Badge variant="outline" className="gap-1">
                  <UsersRound className="h-3 w-3" /> Students notified
                </Badge>
              ) : null}
            </div>
          </div>
          {event.description ? (
            <p className="mt-3 whitespace-pre-wrap rounded-md bg-muted/30 p-3 text-sm">
              {event.description}
            </p>
          ) : null}
        </article>
      ))}
    </div>
  );
};

export default TenantPlannerList;
