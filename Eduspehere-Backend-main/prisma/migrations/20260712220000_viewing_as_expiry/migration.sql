ALTER TABLE "viewing_as_sessions"
ADD COLUMN "expiresAt" TIMESTAMPTZ(6);

UPDATE "viewing_as_sessions"
SET "expiresAt" = "startedAt" + INTERVAL '30 minutes'
WHERE "expiresAt" IS NULL;

ALTER TABLE "viewing_as_sessions"
ALTER COLUMN "expiresAt" SET NOT NULL;

ALTER TABLE "viewing_as_sessions"
ADD CONSTRAINT "viewing_as_sessions_window_check"
CHECK (
  "expiresAt" > "startedAt"
  AND ("endedAt" IS NULL OR "endedAt" >= "startedAt")
);

CREATE INDEX "viewing_as_sessions_adminUserId_endedAt_expiresAt_idx"
ON "viewing_as_sessions" ("adminUserId", "endedAt", "expiresAt");
