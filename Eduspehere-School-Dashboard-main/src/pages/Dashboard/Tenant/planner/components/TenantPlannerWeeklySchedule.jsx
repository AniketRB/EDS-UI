/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  AlertCircle,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  RotateCcw,
  School,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  useTenantPlannerEvents,
  useTenantTeacherTimetable,
} from "../hooks/useTenantPlanner";
import { tenantPlannerEventTypeLabels } from "../utils/tenantPlanner.utils";
import {
  buildTenantPlannerWeekSchedule,
  getTenantPlannerMonthWeekStart,
  getTenantPlannerWeekLabel,
  getTenantPlannerWeekQueryFilters,
  getTenantPlannerWeekStart,
  shiftTenantPlannerDate,
} from "../utils/tenantPlannerWeek.utils";

const Period = ({ item }) => (
  <article
    className={`rounded-md border border-l-4 p-3 ${
      item.kind === "REGULAR"
        ? "border-l-violet-400 bg-violet-50/40"
        : "border-l-teal-500 bg-teal-50/40"
    }`}
  >
    <div className="flex flex-wrap items-center gap-2">
      <p className="font-medium">{item.title}</p>
      <Badge variant="outline" className="text-[10px] uppercase">
        {item.kind === "REGULAR"
          ? "Regular class"
          : tenantPlannerEventTypeLabels[item.eventType] || "Extra event"}
      </Badge>
    </div>
    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
      <Clock3 className="h-3 w-3" /> {item.startTime}
      {item.endTime ? `–${item.endTime}` : ""}
    </p>
    {item.classSection ? (
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <School className="h-3 w-3" /> {item.classSection.displayName}
      </p>
    ) : null}
    {item.kind === "REGULAR" && item.classSection?.roomNo ? (
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <MapPin className="h-3 w-3" /> {item.classSection.roomNo}
      </p>
    ) : null}
  </article>
);

const TenantPlannerWeeklySchedule = () => {
  const initialWeekStart = getTenantPlannerWeekStart();
  const [weekStart, setWeekStart] = useState(initialWeekStart);
  const [monthValue, setMonthValue] = useState(initialWeekStart.slice(0, 7));
  const timetableQuery = useTenantTeacherTimetable();
  const timezone =
    timetableQuery.data?.timezone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone;
  const weekFilters = useMemo(
    () => getTenantPlannerWeekQueryFilters(weekStart),
    [weekStart],
  );
  const eventsQuery = useTenantPlannerEvents(weekFilters);
  const days = useMemo(
    () =>
      buildTenantPlannerWeekSchedule({
        weekStart,
        regularDays: timetableQuery.data?.days,
        extraEvents: eventsQuery.data?.items,
        timezone,
      }),
    [eventsQuery.data?.items, timetableQuery.data?.days, timezone, weekStart],
  );
  const loading = timetableQuery.isLoading || eventsQuery.isLoading;
  const error = timetableQuery.error || eventsQuery.error;
  const moveWeek = (daysToMove) => {
    const next = shiftTenantPlannerDate(weekStart, daysToMove);
    setWeekStart(next);
    setMonthValue(shiftTenantPlannerDate(next, 2).slice(0, 7));
  };
  const returnToToday = () => {
    const next = getTenantPlannerWeekStart(new Date(), timezone);
    setWeekStart(next);
    setMonthValue(next.slice(0, 7));
  };

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarRange className="h-5 w-5 text-primary" /> Weekly
              timetable
            </CardTitle>
            <CardDescription>
              Monday–Saturday in chronological order. Regular classes and
              date-specific extra events stay visually distinct.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <label
                htmlFor="planner-month-jump"
                className="text-xs font-medium"
              >
                Jump to month
              </label>
              <Input
                id="planner-month-jump"
                type="month"
                className="w-40"
                value={monthValue}
                onChange={(event) => {
                  const next = getTenantPlannerMonthWeekStart(
                    event.target.value,
                  );
                  if (next) {
                    setMonthValue(event.target.value);
                    setWeekStart(next);
                  }
                }}
              />
            </div>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label="Previous timetable week"
              onClick={() => moveWeek(-7)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={returnToToday}
            >
              <RotateCcw className="h-4 w-4" /> Today
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label="Next timetable week"
              onClick={() => moveWeek(7)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-medium">{getTenantPlannerWeekLabel(weekStart)}</p>
          <div
            className="flex flex-wrap gap-2"
            aria-label="Planner item legend"
          >
            <Badge variant="outline" className="border-violet-300 bg-violet-50">
              Purple · Regular class
            </Badge>
            <Badge variant="outline" className="border-teal-300 bg-teal-50">
              Teal · Extra event
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Weekly timetable could not be loaded</AlertTitle>
            <AlertDescription className="space-y-3">
              <p>
                {error?.response?.data?.message ||
                  error?.message ||
                  "The timetable request failed."}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  timetableQuery.refetch();
                  eventsQuery.refetch();
                }}
              >
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        {loading ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="h-52 animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        ) : null}
        {!loading && !error ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {days.map((day) => (
              <section
                key={day.weekday}
                aria-current={day.isToday ? "date" : undefined}
                aria-labelledby={`planner-day-${day.weekday.toLowerCase()}`}
                className={`min-h-52 rounded-lg border p-3 ${
                  day.isToday
                    ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                    : "bg-background"
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h3
                      id={`planner-day-${day.weekday.toLowerCase()}`}
                      className="font-semibold capitalize"
                    >
                      {day.weekday.toLowerCase()}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {day.dateLabel}
                    </p>
                  </div>
                  {day.isToday ? <Badge>Today</Badge> : null}
                </div>
                {day.items.length ? (
                  <div className="space-y-2">
                    {day.items.map((item) => (
                      <Period key={item.id} item={item} />
                    ))}
                  </div>
                ) : (
                  <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                    No regular classes or extra events.
                  </p>
                )}
              </section>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
};

export default TenantPlannerWeeklySchedule;
