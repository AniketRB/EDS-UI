CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE "teacher_timetable_periods" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "teacherUserId" UUID NOT NULL,
  "classSectionId" UUID NOT NULL,
  "classSubjectId" UUID NOT NULL,
  "weekday" INTEGER NOT NULL,
  "startMinute" INTEGER NOT NULL,
  "endMinute" INTEGER NOT NULL,
  "archivedAt" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "teacher_timetable_periods_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_timetable_periods_weekday_check"
    CHECK ("weekday" BETWEEN 1 AND 6),
  CONSTRAINT "teacher_timetable_periods_time_check"
    CHECK (
      "startMinute" BETWEEN 0 AND 1439
      AND "endMinute" BETWEEN 1 AND 1440
      AND "startMinute" < "endMinute"
    )
);

CREATE INDEX "tt_period_school_day_start_idx"
ON "teacher_timetable_periods"("schoolId", "weekday", "startMinute");

CREATE INDEX "tt_period_teacher_day_start_idx"
ON "teacher_timetable_periods"("teacherUserId", "weekday", "startMinute");

CREATE INDEX "tt_period_class_day_start_idx"
ON "teacher_timetable_periods"("classSectionId", "weekday", "startMinute");

CREATE INDEX "tt_period_class_subject_idx"
ON "teacher_timetable_periods"("classSubjectId");

ALTER TABLE "teacher_timetable_periods"
ADD CONSTRAINT "teacher_timetable_periods_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "teacher_timetable_periods"
ADD CONSTRAINT "teacher_timetable_periods_teacherUserId_fkey"
FOREIGN KEY ("teacherUserId") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "teacher_timetable_periods"
ADD CONSTRAINT "teacher_timetable_periods_classSectionId_fkey"
FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "teacher_timetable_periods"
ADD CONSTRAINT "teacher_timetable_periods_classSubjectId_fkey"
FOREIGN KEY ("classSubjectId") REFERENCES "class_subjects"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "teacher_timetable_periods"
ADD CONSTRAINT "teacher_timetable_periods_teacher_no_overlap"
EXCLUDE USING gist (
  "schoolId" WITH =,
  "teacherUserId" WITH =,
  "weekday" WITH =,
  int4range("startMinute", "endMinute", '[)') WITH &&
)
WHERE ("archivedAt" IS NULL);

ALTER TABLE "teacher_timetable_periods"
ADD CONSTRAINT "teacher_timetable_periods_class_no_overlap"
EXCLUDE USING gist (
  "schoolId" WITH =,
  "classSectionId" WITH =,
  "weekday" WITH =,
  int4range("startMinute", "endMinute", '[)') WITH &&
)
WHERE ("archivedAt" IS NULL);
