ALTER TABLE "echoes"
DROP CONSTRAINT "echoes_school_visibility_state_check";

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
