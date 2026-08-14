-- Snapshot the student's class at submission time so moderation remains
-- relationship-scoped even after a later enrollment movement.
ALTER TABLE "spark_responses"
ADD COLUMN "classSectionId" UUID;

UPDATE "spark_responses" AS response
SET "classSectionId" = enrollment."classSectionId"
FROM "student_enrollments" AS enrollment
WHERE enrollment."studentId" = response."studentId"
  AND enrollment."isCurrent" = TRUE
  AND response."classSectionId" IS NULL;

ALTER TABLE "spark_responses"
ADD CONSTRAINT "spark_responses_classSectionId_fkey"
FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "spark_responses_classSectionId_status_submittedAt_idx"
ON "spark_responses" ("classSectionId", "status", "submittedAt");

CREATE UNIQUE INDEX "activity_events_spark_streak_source_once_idx"
ON "activity_events" ("schoolId", "studentId", "type", "sourceType", "sourceId")
WHERE "sourceType" = 'SPARK_STREAK' AND "sourceId" IS NOT NULL;

CREATE UNIQUE INDEX "notifications_spark_gold_badge_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'SPARK_GOLD_BADGE' AND "sourceId" IS NOT NULL;
