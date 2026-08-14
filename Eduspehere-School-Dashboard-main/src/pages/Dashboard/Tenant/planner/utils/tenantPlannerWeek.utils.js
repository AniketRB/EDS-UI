export const tenantPlannerWeekdays = Object.freeze([
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
]);

const utcDate = (dateKey) => new Date(`${dateKey}T00:00:00.000Z`);

export const shiftTenantPlannerDate = (dateKey, days) => {
  const date = utcDate(dateKey);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const dateParts = (value, timezone) => {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return Object.fromEntries(
    formatter
      .formatToParts(value)
      .filter(({ type }) => ["year", "month", "day"].includes(type))
      .map(({ type, value: part }) => [type, part]),
  );
};

export const getTenantPlannerDateKey = (
  value = new Date(),
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) => {
  const parts = dateParts(value, timezone);
  return `${parts.year}-${parts.month}-${parts.day}`;
};

export const getTenantPlannerWeekStart = (
  now = new Date(),
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) => {
  const today = getTenantPlannerDateKey(now, timezone);
  const day = utcDate(today).getUTCDay();
  return shiftTenantPlannerDate(today, -((day + 6) % 7));
};

export const getTenantPlannerWeekQueryFilters = (weekStart) => ({
  page: 1,
  limit: 100,
  from: shiftTenantPlannerDate(weekStart, -1),
  to: shiftTenantPlannerDate(weekStart, 6),
  eventType: "ALL",
  classSectionId: "",
});

export const getTenantPlannerMonthWeekStart = (monthValue) => {
  if (!/^\d{4}-\d{2}$/.test(monthValue)) return null;
  const first = `${monthValue}-01`;
  const date = utcDate(first);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 7) !== monthValue
  ) {
    return null;
  }
  const day = date.getUTCDay();
  return shiftTenantPlannerDate(first, -((day + 6) % 7));
};

export const getTenantPlannerWeekLabel = (weekStart) => {
  const end = shiftTenantPlannerDate(weekStart, 5);
  const format = (dateKey, options) =>
    new Intl.DateTimeFormat(undefined, { timeZone: "UTC", ...options }).format(
      utcDate(dateKey),
    );
  const sameMonth = weekStart.slice(0, 7) === end.slice(0, 7);
  return sameMonth
    ? `${format(weekStart, { month: "long", day: "numeric" })}–${format(end, {
        day: "numeric",
        year: "numeric",
      })}`
    : `${format(weekStart, { month: "short", day: "numeric" })}–${format(end, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}`;
};

const timeToMinutes = (value) => {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
};

const eventTimeParts = (value, timezone) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(value))
      .filter(({ type }) => ["hour", "minute"].includes(type))
      .map(({ type, value: part }) => [type, part]),
  );

const eventTime = (value, timezone) => {
  const parts = eventTimeParts(value, timezone);
  return `${parts.hour}:${parts.minute}`;
};

const eventMinutes = (value, timezone) => {
  const parts = eventTimeParts(value, timezone);
  return Number(parts.hour) * 60 + Number(parts.minute);
};

const dayLabel = (dateKey) =>
  new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  }).format(utcDate(dateKey));

export const buildTenantPlannerWeekSchedule = ({
  weekStart,
  regularDays,
  extraEvents,
  timezone,
  now = new Date(),
}) => {
  const today = getTenantPlannerDateKey(now, timezone);
  const days = tenantPlannerWeekdays.map((weekday, index) => ({
    weekday,
    dateKey: shiftTenantPlannerDate(weekStart, index),
    dateLabel: dayLabel(shiftTenantPlannerDate(weekStart, index)),
    isToday: shiftTenantPlannerDate(weekStart, index) === today,
    items: [],
  }));
  const byWeekday = new Map(days.map((day) => [day.weekday, day]));
  const byDate = new Map(days.map((day) => [day.dateKey, day]));

  (Array.isArray(regularDays) ? regularDays : []).forEach((regularDay) => {
    const day = byWeekday.get(regularDay.weekday);
    if (!day) return;
    (regularDay.periods ?? []).forEach((period) => {
      day.items.push({
        id: `regular:${period.id}`,
        sourceId: period.id,
        kind: "REGULAR",
        sortMinute: timeToMinutes(period.startTime),
        startTime: period.startTime,
        endTime: period.endTime,
        title: period.classSubject.subject.name,
        classSection: period.classSection,
        subject: period.classSubject.subject,
      });
    });
  });

  (Array.isArray(extraEvents) ? extraEvents : []).forEach((event) => {
    const day = byDate.get(
      getTenantPlannerDateKey(new Date(event.startsAt), timezone),
    );
    if (!day) return;
    const localTime = eventTime(event.startsAt, timezone);
    day.items.push({
      id: `extra:${event.id}`,
      sourceId: event.id,
      kind: "EXTRA",
      sortMinute: eventMinutes(event.startsAt, timezone),
      startTime: localTime,
      endTime: event.endsAt ? eventTime(event.endsAt, timezone) : null,
      title: event.title,
      eventType: event.eventType,
      classSection: event.classSection,
    });
  });

  days.forEach((day) => {
    day.items.sort((left, right) =>
      left.sortMinute === right.sortMinute
        ? left.id.localeCompare(right.id)
        : left.sortMinute - right.sortMinute,
    );
  });
  return days;
};
