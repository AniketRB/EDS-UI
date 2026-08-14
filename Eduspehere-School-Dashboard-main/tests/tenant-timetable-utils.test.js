import assert from "node:assert/strict";
import test from "node:test";
import { tenantTimetablePeriodFormSchema } from "../src/pages/Dashboard/Tenant/academic/timetable/schemas/tenantTimetable.schemas.js";
import {
  buildTenantTimetablePeriodPayload,
  buildTenantTimetableSearchParams,
  getCurrentTimetableClasses,
  getTimetableSubjectOptions,
  getTimetableTeacherOptions,
} from "../src/pages/Dashboard/Tenant/academic/timetable/utils/tenantTimetable.utils.js";
import {
  buildTenantPlannerWeekSchedule,
  getTenantPlannerMonthWeekStart,
  getTenantPlannerWeekQueryFilters,
  getTenantPlannerWeekStart,
} from "../src/pages/Dashboard/Tenant/planner/utils/tenantPlannerWeek.utils.js";
import { API_ENDPOINTS, QUERY_KEYS } from "../src/utils/api.constants.js";

const classSectionId = "49323bc0-b9d8-463a-8044-9cad75369c6a";
const classSubjectId = "a39c0d24-48fe-4f7c-ab8d-6ea43fc90f8f";
const teacherUserId = "32876f6c-089a-4cf5-a5bb-41d98a71fd4d";

const formValues = {
  classSectionId,
  classSubjectId,
  teacherUserId,
  weekday: "MONDAY",
  startTime: "09:00",
  endTime: "09:45",
};

test("regular timetable form is strict, Monday-Saturday, and time ordered", () => {
  assert.deepEqual(
    tenantTimetablePeriodFormSchema.parse(formValues),
    formValues,
  );
  for (const values of [
    { ...formValues, weekday: "SUNDAY" },
    { ...formValues, startTime: "9:00" },
    { ...formValues, endTime: "09:00" },
    { ...formValues, startTime: "10:00", endTime: "09:45" },
    { ...formValues, schoolId: classSectionId },
    { ...formValues, academicYearId: classSectionId },
  ]) {
    assert.equal(
      tenantTimetablePeriodFormSchema.safeParse(values).success,
      false,
    );
  }
  assert.deepEqual(buildTenantTimetablePeriodPayload(formValues), {
    period: formValues,
  });
});

test("admin timetable options retain only current classes and live mapped teachers", () => {
  const now = new Date("2026-07-12T12:00:00.000Z");
  const setup = {
    classSections: [
      {
        id: classSectionId,
        isActive: true,
        academicYear: { isCurrent: true },
      },
      {
        id: "f83d4fc9-c46e-498f-b10c-b539a8aeec15",
        isActive: true,
        academicYear: { isCurrent: false },
      },
      {
        id: "483e8b2c-40de-4933-8a99-e9f282569f6f",
        isActive: false,
        academicYear: { isCurrent: true },
      },
    ],
  };
  assert.deepEqual(
    getCurrentTimetableClasses(setup).map(({ id }) => id),
    [classSectionId],
  );

  const activeTeacher = {
    userId: teacherUserId,
    fullName: "A Teacher",
    status: "ACTIVE",
  };
  const subjectOptions = getTimetableSubjectOptions(
    {
      classSubjects: [
        {
          id: classSubjectId,
          subject: { name: "Science" },
          teacherMappings: [
            { teacher: activeTeacher, startsOn: "2026-04-01", endsOn: null },
            {
              teacher: {
                userId: "f3d0379f-83c4-4775-97ac-524ba0c24125",
                fullName: "Ended Teacher",
                status: "ACTIVE",
              },
              endsOn: "2026-07-01",
            },
            {
              teacher: {
                userId: "e0e9c783-32e1-4eed-ab2f-10e43a74ad76",
                fullName: "Invited Teacher",
                status: "INVITED",
              },
            },
          ],
        },
        {
          id: "cf863580-46b3-4df5-a56c-8508885a70d3",
          subject: { name: "No current teacher" },
          teacherMappings: [],
        },
      ],
    },
    now,
  );
  assert.deepEqual(
    subjectOptions.map(({ id }) => id),
    [classSubjectId],
  );
  assert.deepEqual(
    getTimetableTeacherOptions(subjectOptions, classSubjectId).map(
      ({ userId }) => userId,
    ),
    [teacherUserId],
  );
});

test("weekly schedule merges recurring and extra rows chronologically with today highlighted", () => {
  const weekStart = "2026-07-06";
  const regularPeriod = (id, startTime, endTime) => ({
    id,
    startTime,
    endTime,
    classSection: {
      id: classSectionId,
      displayName: "Grade 8 A",
      roomNo: "R-8",
    },
    classSubject: {
      id: classSubjectId,
      subject: { id: classSubjectId, name: "Science" },
    },
  });
  const days = buildTenantPlannerWeekSchedule({
    weekStart,
    timezone: "UTC",
    now: new Date("2026-07-08T12:00:00.000Z"),
    regularDays: [
      {
        weekday: "MONDAY",
        periods: [
          regularPeriod(
            "10000000-0000-4000-8000-000000000002",
            "10:00",
            "10:45",
          ),
          regularPeriod(
            "10000000-0000-4000-8000-000000000001",
            "09:00",
            "09:45",
          ),
        ],
      },
    ],
    extraEvents: [
      {
        id: "20000000-0000-4000-8000-000000000001",
        eventType: "EXTRA_CLASS",
        title: "Revision",
        startsAt: "2026-07-06T09:30:00.000Z",
        endsAt: "2026-07-06T09:50:00.000Z",
        classSection: { id: classSectionId, displayName: "Grade 8 A" },
      },
      {
        id: "20000000-0000-4000-8000-000000000002",
        eventType: "OTHER",
        title: "Sunday event",
        startsAt: "2026-07-12T09:30:00.000Z",
        classSection: null,
      },
    ],
  });
  assert.deepEqual(
    days.map(({ weekday }) => weekday),
    ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
  );
  assert.deepEqual(
    days[0].items.map(({ kind }) => kind),
    ["REGULAR", "EXTRA", "REGULAR"],
  );
  assert.equal(days[2].isToday, true);
  assert.equal(days.flatMap(({ items }) => items).length, 3);
});

test("week and API reachability helpers stay bounded to existing planner and academic pages", () => {
  assert.equal(
    getTenantPlannerWeekStart(new Date("2026-07-08T12:00:00.000Z"), "UTC"),
    "2026-07-06",
  );
  assert.equal(getTenantPlannerMonthWeekStart("2026-08"), "2026-07-27");
  assert.deepEqual(getTenantPlannerWeekQueryFilters("2026-07-06"), {
    page: 1,
    limit: 100,
    from: "2026-07-05",
    to: "2026-07-12",
    eventType: "ALL",
    classSectionId: "",
  });
  assert.equal(
    buildTenantTimetableSearchParams({
      page: 2,
      limit: 100,
      state: "ARCHIVED",
    }),
    "page=2&limit=100&state=ARCHIVED",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.TIMETABLE_PERIODS,
    "/school/academic-setup/timetable-periods",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.TIMETABLE_PERIOD_ARCHIVE("period/id"),
    "/school/academic-setup/timetable-periods/period%2Fid/archive",
  );
  assert.equal(
    API_ENDPOINTS.SCHOOL.PLANNER_TIMETABLE,
    "/school/planner/timetable",
  );
  assert.deepEqual(QUERY_KEYS.TENANT.TIMETABLE_PERIODS, [
    "tenant-teacher-timetable-periods",
  ]);
  assert.deepEqual(QUERY_KEYS.TENANT.PLANNER_TIMETABLE, [
    "tenant-planner-timetable",
  ]);
});
