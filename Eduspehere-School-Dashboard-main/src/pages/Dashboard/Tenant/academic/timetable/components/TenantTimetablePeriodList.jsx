/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Archive, CalendarClock, MapPin } from "lucide-react";
import { tenantTimetableWeekdayLabels } from "../utils/tenantTimetable.utils";

const TenantTimetablePeriodList = ({ items, disabled, onArchive }) => {
  if (!items.length) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <CalendarClock className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
        <p className="font-medium">No timetable periods in this view</p>
        <p className="text-sm text-muted-foreground">
          Add a current mapped period or switch between active and archived
          history.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {items.map((period) => (
        <article
          key={period.id}
          className={`rounded-lg border border-l-4 border-l-violet-400 p-4 ${
            period.state === "ARCHIVED"
              ? "bg-muted/30 opacity-75"
              : "bg-violet-50/30"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {tenantTimetableWeekdayLabels[period.weekday]}
              </p>
              <h3 className="mt-1 font-semibold">
                {period.classSubject.subject.name}
              </h3>
            </div>
            <Badge variant={period.state === "ACTIVE" ? "default" : "outline"}>
              {period.state === "ACTIVE" ? "Active" : "Archived"}
            </Badge>
          </div>
          <p className="mt-2 text-sm font-medium">
            {period.startTime}–{period.endTime}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {period.classSection.displayName} · {period.teacher.fullName}
          </p>
          {period.classSection.roomNo ? (
            <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3" /> {period.classSection.roomNo}
            </p>
          ) : null}
          {period.state === "ACTIVE" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-4 gap-2"
              disabled={disabled}
              onClick={() => onArchive(period)}
            >
              <Archive className="h-4 w-4" /> Archive
            </Button>
          ) : null}
        </article>
      ))}
    </div>
  );
};

export default TenantTimetablePeriodList;
