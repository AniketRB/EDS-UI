ALTER TABLE "echoes"
DROP CONSTRAINT "echoes_school_visibility_state_check";

ALTER TABLE "echoes"
ADD CONSTRAINT "echoes_school_visibility_state_check"
CHECK (
  ("status" = 'APPROVED')
  OR
  ("status" = 'FEATURED' AND "schoolWideVisible" = TRUE)
  OR
  ("status" IN ('PENDING', 'ARCHIVED') AND "schoolWideVisible" = FALSE)
);

CREATE UNIQUE INDEX "notifications_echo_school_publish_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'ECHO_SCHOOL_PUBLISH' AND "sourceId" IS NOT NULL;
