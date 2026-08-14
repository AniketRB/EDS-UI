-- Echo has passed backend and both SPA launch gates. Existing tenants receive
-- the same safe default as newly provisioned schools.
UPDATE "feature_flags"
SET
  "enabled" = TRUE,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'echo.enabled';

ALTER TABLE "spark_prompts"
ADD COLUMN "idempotencyKey" VARCHAR(160),
ADD COLUMN "requestHash" VARCHAR(64);

ALTER TABLE "spark_responses"
ADD COLUMN "requestHash" VARCHAR(64),
ADD COLUMN "nominatedByUserId" UUID,
ADD COLUMN "nominatedAt" TIMESTAMPTZ(6),
ADD COLUMN "moderatedByUserId" UUID;

ALTER TABLE "spark_wall_selections"
ADD COLUMN "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "spark_responses"
ADD CONSTRAINT "spark_responses_nominatedByUserId_fkey"
FOREIGN KEY ("nominatedByUserId") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "spark_responses"
ADD CONSTRAINT "spark_responses_moderatedByUserId_fkey"
FOREIGN KEY ("moderatedByUserId") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "spark_wall_selections"
ADD CONSTRAINT "spark_wall_selections_classSectionId_fkey"
FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "spark_wall_selections"
ADD CONSTRAINT "spark_wall_selections_selectedByUserId_fkey"
FOREIGN KEY ("selectedByUserId") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX "spark_prompts_createdByUserId_idempotencyKey_key"
ON "spark_prompts" ("createdByUserId", "idempotencyKey");

-- PostgreSQL treats NULL values as distinct in a normal unique constraint, so
-- the school-wide fallback needs its own boundary.
CREATE UNIQUE INDEX "spark_prompts_one_school_fallback_per_day_idx"
ON "spark_prompts" ("schoolId", "promptDate")
WHERE "classSectionId" IS NULL;

CREATE INDEX "spark_responses_promptId_status_submittedAt_idx"
ON "spark_responses" ("promptId", "status", "submittedAt");

ALTER TABLE "spark_prompts"
ADD CONSTRAINT "spark_prompts_window_check"
CHECK ("launchAt" < "deadlineAt");

ALTER TABLE "spark_prompts"
ADD CONSTRAINT "spark_prompts_retry_hash_check"
CHECK (
  ("idempotencyKey" IS NULL AND "requestHash" IS NULL)
  OR
  ("idempotencyKey" IS NOT NULL AND "requestHash" IS NOT NULL)
);

ALTER TABLE "spark_responses"
ADD CONSTRAINT "spark_responses_nomination_check"
CHECK (
  ("nominatedByUserId" IS NULL AND "nominatedAt" IS NULL)
  OR
  ("nominatedByUserId" IS NOT NULL AND "nominatedAt" IS NOT NULL)
);

UPDATE "spark_wall_selections"
SET "namesRevealed" = TRUE
WHERE "lockedAt" IS NOT NULL;

ALTER TABLE "spark_wall_selections"
ADD CONSTRAINT "spark_wall_selections_lock_check"
CHECK (
  ("lockedAt" IS NULL AND "namesRevealed" = FALSE)
  OR
  ("lockedAt" IS NOT NULL AND "namesRevealed" = TRUE)
);

CREATE UNIQUE INDEX "activity_events_spark_response_source_once_idx"
ON "activity_events" ("schoolId", "studentId", "type", "sourceType", "sourceId")
WHERE "sourceType" = 'SPARK_RESPONSE' AND "sourceId" IS NOT NULL;

CREATE UNIQUE INDEX "badge_awards_spark_gold_once_idx"
ON "badge_awards" ("studentId", "type")
WHERE "type" = 'SPARK_GOLD_STREAK';
