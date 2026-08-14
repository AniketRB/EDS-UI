ALTER TYPE "ActivityEventType" ADD VALUE IF NOT EXISTS 'ECHO_ACKNOWLEDGED';

ALTER TABLE "echoes"
ADD COLUMN IF NOT EXISTS "moderationRemark" VARCHAR(500);

ALTER TABLE "echoes"
DROP CONSTRAINT IF EXISTS "echoes_school_visibility_state_check";

ALTER TABLE "echoes"
ADD CONSTRAINT "echoes_school_visibility_state_check"
CHECK (
  ("status" = 'APPROVED')
  OR
  ("status" = 'ACKNOWLEDGED' AND "schoolWideVisible" = FALSE)
  OR
  ("status" = 'FEATURED' AND "schoolWideVisible" = TRUE)
  OR
  ("status" IN ('PENDING', 'ARCHIVED') AND "schoolWideVisible" = FALSE)
);
