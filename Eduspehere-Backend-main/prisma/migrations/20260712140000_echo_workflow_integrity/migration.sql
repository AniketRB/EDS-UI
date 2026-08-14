ALTER TABLE "echoes"
ADD COLUMN "idempotencyKey" VARCHAR(160),
ADD COLUMN "requestHash" VARCHAR(64);

CREATE UNIQUE INDEX "echoes_studentId_idempotencyKey_key"
ON "echoes" ("studentId", "idempotencyKey");

CREATE UNIQUE INDEX "echo_remarks_echoId_key"
ON "echo_remarks" ("echoId");

ALTER TABLE "echo_remarks"
ALTER COLUMN "points" SET DEFAULT 10;

ALTER TABLE "echoes"
ADD CONSTRAINT "echoes_conduct_bonus_fixed_check"
CHECK ("conductBonus" IN (0, 10));

ALTER TABLE "echoes"
ADD CONSTRAINT "echoes_school_visibility_state_check"
CHECK (
  ("status" IN ('APPROVED', 'FEATURED') AND "schoolWideVisible" = TRUE)
  OR
  ("status" IN ('PENDING', 'ARCHIVED') AND "schoolWideVisible" = FALSE)
);

ALTER TABLE "echoes"
ADD CONSTRAINT "echoes_wall_feature_state_check"
CHECK ("featuredOnWall" = FALSE OR "status" = 'FEATURED');

ALTER TABLE "echo_remarks"
ADD CONSTRAINT "echo_remarks_fixed_points_check"
CHECK ("points" = 10);

CREATE UNIQUE INDEX "activity_events_echo_source_once_idx"
ON "activity_events" ("schoolId", "studentId", "type", "sourceType", "sourceId")
WHERE "sourceType" = 'ECHO' AND "sourceId" IS NOT NULL;

CREATE UNIQUE INDEX "notifications_echo_moderation_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'ECHO_MODERATION' AND "sourceId" IS NOT NULL;

CREATE UNIQUE INDEX "notifications_echo_overdue_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'ECHO_OVERDUE' AND "sourceId" IS NOT NULL;
